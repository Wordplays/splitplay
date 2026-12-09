/** Minimal shape of a decoded event log we care about. */
interface DecodedLog {
  eventName: string;
  transactionHash?: string;
  args: Record<string, bigint | string | unknown>;
}

import { SPLIT_VAULT_ADDRESS, aevumTestnet, txUrl } from "@splitpay/shared";
import { publicClient } from "./client";
import { SPLIT_VAULT_ABI } from "./abi";

/**
 * SplitPay Indexer — polls SplitVault events, maintains split status store.
 *
 * Modes:
 * - Local dev: long-running bun process (this module, `bun run dev`)
 * - Production: Cloudflare scheduled worker (wrangler.toml cron) — same pollOnce()
 *
 * Idempotent: tracks lastProcessedBlock; re-polling the same block is a no-op.
 */

/** Env-overridable vault address (e2e/local testing against anvil). */
export const VAULT_ADDR = process.env.SPLIT_VAULT_ADDRESS ?? SPLIT_VAULT_ADDRESS;

export interface SplitRecord {
  id: string;
  creator: string;
  token: string;
  totalAmount: string;
  deposited: string;
  expiresAt: number;
  participantCount: number;
  status: "waiting" | "settled" | "refunded" | "expired";
  /** Payer addresses read from SplitVault.getParticipants (may be empty for old records). */
  participants?: string[];
  /** Payee addresses read from SplitVault.getPayees (may be empty for old records). */
  payees?: string[];
  deposits: Array<{ payer: string; amount: string; txHash: string; txUrl: string }>;
  distributions: Array<{ recipient: string; amount: string; txHash: string }>;
  refunds: Array<{ payer: string; amount: string; txHash: string }>;
}

const store = new Map<string, SplitRecord>();
let lastProcessedBlock = 0n;
/** Polls since the last KV checkpoint — used to pace the hourly keepalive write. */
let pollCount = 0;

/**
 * Durable state (Cloudflare Workers KV).
 *
 * The in-memory store dies with the isolate: cold starts wiped it (backfill
 * from scratch), and the HTTP isolate never saw what the cron isolate
 * indexed. KV is the source of truth; memory is a write-through cache.
 * `hydrate()` runs before handling any request / cron tick, `persist()`
 * after every poll that advanced the watermark.
 */
interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

let kv: KVLike | null = null;

/** Inject the KV binding (called from the Workers entrypoint with env.STATE). */
export function setKvNamespace(ns: KVLike | null): void {
  kv = ns;
}

const KV_KEY = "state:v2";

interface PersistedState {
  splits: Record<string, SplitRecord>;
  lastProcessedBlock: number;
}

/** Load KV state into memory (no-op when KV is absent or not ahead). */
export async function hydrate(): Promise<void> {
  if (!kv) return;
  try {
    const raw = await kv.get(KV_KEY);
    if (!raw) return;
    const state = JSON.parse(raw) as PersistedState;
    if (state.lastProcessedBlock > Number(lastProcessedBlock)) {
      store.clear();
      for (const [id, rec] of Object.entries(state.splits ?? {})) {
        store.set(id, rec);
      }
      lastProcessedBlock = BigInt(state.lastProcessedBlock);
    }
  } catch (err) {
    console.error("[indexer] KV hydrate failed:", err instanceof Error ? err.message : err);
  }
}

/** Write current in-memory state to KV (fire-and-forget safe). */
export async function persist(): Promise<void> {
  if (!kv) return;
  try {
    const state: PersistedState = {
      splits: Object.fromEntries(store),
      lastProcessedBlock: Number(lastProcessedBlock),
    };
    await kv.put(KV_KEY, JSON.stringify(state));
  } catch (err) {
    console.error("[indexer] KV persist failed:", err instanceof Error ? err.message : err);
  }
}

export function getStore(): Map<string, SplitRecord> {
  return store;
}

export function getLastProcessedBlock(): number {
  return Number(lastProcessedBlock);
}

export async function pollOnce(vaultAddress: string = VAULT_ADDR): Promise<{
  fromBlock: number;
  toBlock: number;
  events: number;
  /** true when the poll budget ran out before reaching chain head (backfill continues next invocation). */
  pending?: boolean;
}> {
  // cacheTime: 0 — bypass viem's block-number cache so we never miss fresh blocks.
  const head = await publicClient.getBlockNumber({ cacheTime: 0 });
  // First run: start from START_BLOCK env (e.g. vault deploy block) if set,
  // otherwise a recent window (head - 500) to avoid huge backfills by default.
  const fromBlock =
    lastProcessedBlock === 0n
      ? process.env.START_BLOCK
        ? BigInt(process.env.START_BLOCK)
        : head > 500n
          ? head - 500n
          : 0n
      : lastProcessedBlock + 1n;

  if (fromBlock > head) return { fromBlock: Number(fromBlock), toBlock: Number(head), events: 0 };

  // Aevum RPC caps eth_getLogs ranges at 1000 blocks — chunk the query.
  // Cloudflare Workers free plan allows ~50 subrequests per invocation, so a
  // full backfill must be spread across cron invocations: process at most
  // MAX_CHUNKS chunks per poll, advancing the watermark after each chunk so
  // progress is never lost (the next cron minute continues where we stopped).
  const CHUNK = 1000n;
  const MAX_CHUNKS = BigInt(process.env.MAX_CHUNKS_PER_POLL ?? "40");
  let cursor = fromBlock;
  let total = 0;
  let chunks = 0n;
  let lastProcessed = lastProcessedBlock;
  while (cursor <= head && chunks < MAX_CHUNKS) {
    const to = cursor + CHUNK - 1n > head ? head : cursor + CHUNK - 1n;
    const logs = await publicClient.getLogs({
      address: vaultAddress as `0x${string}`,
      events: SPLIT_VAULT_ABI,
      fromBlock: cursor,
      toBlock: to,
    });
    const enrichments: Promise<void>[] = [];
    for (const log of logs) {
      const maybeEnrich = processLog(log as unknown as DecodedLog, vaultAddress);
      if (maybeEnrich) enrichments.push(maybeEnrich);
    }
    // Participant/payee reads are async — finish them before persisting so
    // the KV snapshot is complete.
    await Promise.all(enrichments);
    total += logs.length;
    lastProcessed = to;
    cursor = to + 1n;
    chunks += 1n;
  }
  lastProcessedBlock = lastProcessed;
  // Durable write-through — but ONLY when something actually changed.
  // Cloudflare KV free tier caps writes at 1,000/day; persisting on every
  // cron tick (~1,440/day) blew through that. Persist on events (real state
  // change) plus an hourly keepalive checkpoint; a cold start simply re-polls
  // from the last watermark (pollOnce is idempotent, so that is safe).
  if (total > 0 || (++pollCount % 60 === 0)) {
    await persist();
  }
  // Budget exhausted before reaching head? Return the actual processed range;
  // the next invocation (cron fires every minute) resumes from the watermark.
  if (cursor <= head) {
    return { fromBlock: Number(fromBlock), toBlock: Number(lastProcessed), events: total, pending: true };
  }

  return { fromBlock: Number(fromBlock), toBlock: Number(head), events: total };
}

function processLog(log: DecodedLog, vaultAddress: string = VAULT_ADDR): Promise<void> | null {
  const txHash = log.transactionHash ?? "0x0";
  const args = log.args as Record<string, unknown>;

  switch (log.eventName) {
    case "SplitCreated": {
      const id = String(args.splitId);
      // The SplitCreated event only carries a participant count, but
      // My-splits filtering needs the actual payer/payee addresses.
      // Store the record synchronously now, then enrich it with the
      // on-chain getParticipants/getPayees lists (best-effort — on RPC
      // failure the arrays stay empty and the web falls back to
      // creator/deposits-based filtering).
      store.set(id, {
        id,
        creator: String(args.creator).toLowerCase(),
        token: String(args.token),
        totalAmount: String(args.totalAmount),
        deposited: "0",
        expiresAt: Number(args.expiresAt),
        participantCount: Number(args.participantCount),
        status: "waiting",
        participants: [],
        payees: [],
        deposits: [],
        distributions: [],
        refunds: [],
      });
      return enrichParticipants(id, BigInt(id), vaultAddress);
    }
    case "Deposited": {
      const rec = store.get(String(args.splitId));
      if (!rec) break;
      rec.deposits.push({
        payer: String(args.payer),
        amount: String(args.amount),
        txHash,
        txUrl: txUrl(txHash),
      });
      rec.deposited = String(BigInt(rec.deposited) + BigInt(String(args.amount)));
      break;
    }
    case "Distributed": {
      const rec = store.get(String(args.splitId));
      if (!rec) break;
      rec.distributions.push({ recipient: String(args.recipient), amount: String(args.amount), txHash });
      break;
    }
    case "Refunded": {
      const rec = store.get(String(args.splitId));
      if (!rec) break;
      rec.refunds.push({ payer: String(args.payer), amount: String(args.amount), txHash });
      break;
    }
    case "SplitSettled": {
      const rec = store.get(String(args.splitId));
      if (!rec) break;
      rec.status = "settled";
      break;
    }
  }
  return null;
}

const PARTICIPANT_ABI = [
  {
    type: "function",
    name: "getParticipants",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [{ name: "", type: "address[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getPayees",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [{ name: "", type: "address[]" }],
    stateMutability: "view",
  },
] as const;

/**
 * Fill in participants/payees for a split by reading the vault directly.
 * Resolves silently on failure (arrays stay empty; web falls back to
 * creator + deposits filtering).
 */
async function enrichParticipants(id: string, splitId: bigint, vaultAddress: string): Promise<void> {
  const rec = store.get(id);
  if (!rec) return;
  try {
    const addr = vaultAddress as `0x${string}`;
    const [participants, payees] = await Promise.all([
      publicClient.readContract({ address: addr, functionName: "getParticipants", args: [splitId], abi: PARTICIPANT_ABI }),
      publicClient.readContract({ address: addr, functionName: "getPayees", args: [splitId], abi: PARTICIPANT_ABI }),
    ]);
    rec.participants = (participants as unknown as string[]).map((a) => a.toLowerCase());
    rec.payees = (payees as unknown as string[]).map((a) => a.toLowerCase());
  } catch (err) {
    console.error(`[indexer] participant read failed for split ${id}:`, err instanceof Error ? err.message : err);
  }
}

/** Test hook: process a synthetic log without an RPC connection. */
export function processLogForTest(log: DecodedLog): void {
  processLog(log);
}

/** Derive expired status for splits past their deadline (no on-chain tx needed). */
export function refreshDerivedStatus(): void {
  const now = Math.floor(Date.now() / 1000);
  for (const rec of store.values()) {
    if (rec.status === "waiting" && rec.expiresAt <= now) {
      rec.status = "expired";
    }
  }
}

/** Aggregate stats for landing page. */
export function stats(): { splitsCreated: number; totalDistributed: string; activeSplits: number } {
  let totalDistributed = 0n;
  let active = 0;
  for (const rec of store.values()) {
    if (rec.status === "settled") {
      totalDistributed += BigInt(rec.deposited);
    } else if (rec.status === "waiting" || rec.status === "expired") {
      active++;
    }
  }
  return {
    splitsCreated: store.size,
    // Raw base units (6 decimals) — same convention as SplitRecord fields.
    // Consumers (landing page) apply formatUnits/fmtUsd themselves; returning
    // human units here caused a double-division (10,000 tUSD8 shown as 0.01).
    totalDistributed: totalDistributed.toString(),
    activeSplits: active,
  };
}

export const chainId = aevumTestnet.id;
