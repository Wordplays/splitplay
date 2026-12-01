import { aevumTestnet } from "./chains";

const EXPLORER_BASE = aevumTestnet.blockExplorers?.default.url ?? "https://explorer-test.qday.info";
const FAUCET_URL = "https://faucet.qday.info";

/** Explorer URL for a transaction hash. */
export function txUrl(txHash: string): string {
  return `${EXPLORER_BASE}/tx/${txHash}`;
}

/** Explorer URL for an address (contract or wallet). */
export function addressUrl(address: string): string {
  return `${EXPLORER_BASE}/address/${address}`;
}

/** Faucet URL — 5 tQDAY / 24h per address. */
export function faucetUrl(): string {
  return FAUCET_URL;
}

/** Explorer base URL, useful for building custom links (e.g. token holders page). */
export function explorerBaseUrl(): string {
  return EXPLORER_BASE;
}
