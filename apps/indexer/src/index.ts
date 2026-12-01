import { publicClient } from "./client";
import { SPLIT_VAULT_ABI } from "./abi";

/**
 * SplitPay Indexer — listens for SplitVault events and maintains split status.
 *
 * Deployment targets:
 * - Local dev: long-running process (this file)
 * - Production: Cloudflare scheduled worker (cron 1–5 min) — Phase 3
 *
 * TODO (Phase 3):
 * - Persist to Workers KV / D1
 * - Webhook registry with HMAC signatures
 * - Idempotent, batched event processing
 */

export async function pollOnce(): Promise<number> {
  // TODO: track lastProcessedBlock, fetch logs, update store
  const block = await publicClient.getBlockNumber();
  console.log(`[indexer] head block: ${block}`);
  return 0;
}

const isDirectRun = import.meta.main;

if (isDirectRun) {
  console.log(`[indexer] watching SplitVault at ${process.env.SPLIT_VAULT_ADDRESS ?? "unset"}`);
  await pollOnce();
  setInterval(pollOnce, 60_000);
}

export { SPLIT_VAULT_ABI };
