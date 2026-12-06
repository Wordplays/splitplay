import { formatUnits } from "viem";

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
  deposits: Array<{ payer: string; amount: string; txHash: string; txUrl: string }>;
  distributions: Array<{ recipient: string; amount: string; txHash: string }>;
  refunds: Array<{ payer: string; amount: string; txHash: string }>;
}

const store = new Map<string, SplitRecord>();
let lastProcessedBlock = 0n;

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
  const CHUNK = 1000n;
  let cursor = fromBlock;
  let total = 0;
  while (cursor <= head) {
    const to = cursor + CHUNK - 1n > head ? head : cursor + CHUNK - 1n;
    const logs = await publicClient.getLogs({
      address: vaultAddress as `0x${string}`,
      events: SPLIT_VAULT_ABI,
      fromBlock: cursor,
      toBlock: to,
    });
    for (const log of logs) {
      processLog(log as unknown as DecodedLog);
    }
    total += logs.length;
    cursor = to + 1n;
  }
  lastProcessedBlock = head;

  return { fromBlock: Number(fromBlock), toBlock: Number(head), events: total };
}

function processLog(log: DecodedLog): void {
  const txHash = log.transactionHash ?? "0x0";
  const args = log.args as Record<string, unknown>;

  switch (log.eventName) {
    case "SplitCreated": {
      const id = String(args.splitId);
      store.set(id, {
        id,
        creator: String(args.creator),
        token: String(args.token),
        totalAmount: String(args.totalAmount),
        deposited: "0",
        expiresAt: Number(args.expiresAt),
        participantCount: Number(args.participantCount),
        status: "waiting",
        deposits: [],
        distributions: [],
        refunds: [],
      });
      break;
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
    totalDistributed: formatUnits(totalDistributed, 6),
    activeSplits: active,
  };
}

export const chainId = aevumTestnet.id;
