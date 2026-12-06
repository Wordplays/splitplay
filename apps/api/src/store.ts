import type { Participant, Split, SplitStatus } from "@splitpay/shared";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Split store — Phase 3-lite.
 * In-memory Map backed by on-chain reads (source of truth = SplitVault).
 * Production target: Workers KV/D1. Interface stays identical.
 *
 * Public split IDs are UUIDv4, mapped to the on-chain numeric id. The mapping
 * persists to a JSON file so UUIDs survive API restarts (dev/demo stability).
 */

const splits = new Map<string, Split>();
const purposes = new Map<string, string>(); // splitId -> purpose (off-chain metadata)
/** numeric on-chain id -> public UUID (also indexes the reverse direction). */
const idMap = new Map<string, string>();
const reverseMap = new Map<string, string>();

// --- persisted id-mapping (uuid <-> numeric) --------------------------------
const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), ".data");
const MAP_FILE = join(DATA_DIR, "split-ids.json");

function loadIdMap(): void {
  try {
    if (!existsSync(MAP_FILE)) return;
    const raw = JSON.parse(readFileSync(MAP_FILE, "utf8")) as Record<string, string>;
    for (const [num, uuid] of Object.entries(raw)) {
      idMap.set(num, uuid);
      reverseMap.set(uuid, num);
    }
  } catch {
    /* corrupt file — start fresh rather than crash */
  }
}

function persistIdMap(): void {
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(MAP_FILE, JSON.stringify(Object.fromEntries(idMap), null, 2));
  } catch {
    /* non-fatal: mapping still works in-memory this run */
  }
}

loadIdMap();

/** Get or create the public UUID for a numeric on-chain split id. */
export function publicIdFor(numericId: string): string {
  const existing = idMap.get(numericId);
  if (existing) return existing;
  const uuid = randomUUID();
  idMap.set(numericId, uuid);
  reverseMap.set(uuid, numericId);
  persistIdMap();
  return uuid;
}

/** Resolve any id (UUID or numeric) to the numeric on-chain id, or null. */
export function numericIdFor(id: string): string | null {
  // UUID form?
  if (reverseMap.has(id)) return reverseMap.get(id)!;
  // Numeric form — accept directly (back-compat + API consumers).
  if (/^\d+$/.test(id)) return id;
  return null;
}

export function putSplit(split: Split): void {
  splits.set(split.id, split);
}

export function getSplit(id: string): Split | undefined {
  return splits.get(id);
}

export function setPurpose(id: string, purpose: string): void {
  purposes.set(id, purpose);
}

export function getPurpose(id: string): string | undefined {
  return purposes.get(id);
}

/** Test hook: wipe in-memory state. */
export function clear(): void {
  splits.clear();
  purposes.clear();
  idMap.clear();
  reverseMap.clear();
}

export function listSplits(filter?: { creator?: string; participant?: string }): Split[] {
  let out = [...splits.values()];
  if (filter?.creator) {
    const c = filter.creator.toLowerCase();
    out = out.filter((s) => s.creator.toLowerCase() === c);
  }
  if (filter?.participant) {
    const p = filter.participant.toLowerCase();
    out = out.filter((s) => s.participants.some((x) => x.address.toLowerCase() === p));
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export function splitStatusFromChain(statusCode: number, expiresAt: bigint): SplitStatus {
  if (statusCode === 1) return "settled";
  if (statusCode === 2) return "refunded";
  if (expiresAt <= BigInt(Math.floor(Date.now() / 1000))) return "expired";
  return "waiting";
}

export function makeParticipants(
  addresses: string[],
  weightsBps: bigint[],
  paid: bigint[],
  txHashes: (string | undefined)[],
): Participant[] {
  return addresses.map((address, i) => ({
    address: address as `0x${string}`,
    weightBps: Number(weightsBps[i] ?? 0n),
    paid: (paid[i] ?? 0n) > 0n,
    txHash: txHashes[i] as `0x${string}` | undefined,
  }));
}
