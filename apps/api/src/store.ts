import type { Participant, Split, SplitStatus } from "@splitpay/shared";

/**
 * Split store — Phase 3-lite.
 * In-memory Map backed by on-chain reads (source of truth = SplitVault).
 * Production target: Workers KV/D1. Interface stays identical.
 */

const splits = new Map<string, Split>();
const purposes = new Map<string, string>(); // splitId -> purpose (off-chain metadata)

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
