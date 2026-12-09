import { aevumTestnet, txUrl, addressUrl, faucetUrl } from "@splitpay/shared";

/**
 * API client for the SplitPay API (apps/api).
 * When NEXT_PUBLIC_API_URL is set it hits the real API; otherwise falls back
 * to the local indexer read API for stats/splits (dev convenience).
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
export const INDEXER_URL = process.env.NEXT_PUBLIC_INDEXER_URL ?? "http://localhost:3002";

export interface ApiParticipant {
  address: string;
  weightBps: number;
  paid: boolean;
}

export interface ApiSplit {
  id: string;
  /** Numeric on-chain id (contract counter) — needed for vault ABI calls. */
  numericId?: string;
  purpose: string | null;
  creator: string;
  token: string;
  totalAmount: string;
  deposited: string;
  expiresAt: number;
  status: "waiting" | "settled" | "refunded" | "expired";
  participants: ApiParticipant[];
}

export interface CreateSplitBody {
  purpose?: string;
  totalAmount: string;
  participants: Array<{ address: string; weightBps: number }>;
  /** Optional custom receivers (bps, sum 10_000). Omit = payers receive back. */
  payees?: Array<{ address: string; weightBps: number }>;
  expirySeconds: number;
}

export interface CreateSplitResult {
  txHash: string;
  /** Public UUIDv4 id (used in URLs/QR links). */
  splitId?: string;
  /** Numeric on-chain id (contract counter) — kept for ABI calls. */
  numericId?: string;
  splitUrl?: string;
  error?: string;
  detail?: string;
}

export interface IndexerStats {
  splitsCreated: number;
  totalDistributed: string;
  activeSplits: number;
  lastProcessedBlock?: number;
}

export interface IndexerSplit {
  id: string;
  creator: string;
  token: string;
  totalAmount: string;
  deposited: string;
  expiresAt: number;
  participantCount: number;
  status: string;
  participants?: string[];
  payees?: string[];
  deposits: Array<{ payer: string; amount: string; txHash: string; txUrl: string }>;
  distributions: Array<{ recipient: string; amount: string; txHash: string }>;
  refunds: Array<{ payer: string; amount: string; txHash: string }>;
}

async function getJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function fetchStats(): Promise<IndexerStats | null> {
  // The indexer is the source of truth for aggregate stats (the API store
  // only caches individual splits). `null` signals the indexer is unreachable
  // so the landing page can show an offline note instead of fake zeros.
  return getJson<IndexerStats | null>(`${INDEXER_URL}/stats`, null);
}

export async function fetchSplit(id: string): Promise<ApiSplit | null> {
  const data = await getJson<{ split?: ApiSplit; error?: string }>(`${API_URL}/splits/${id}`, {});
  return data.split ?? null;
}

export async function fetchIndexerSplit(id: string): Promise<IndexerSplit | null> {
  // Indexer keys splits by numeric on-chain id; resolve UUIDs via the API first.
  let numeric = id;
  if (!/^\d+$/.test(id)) {
    const s = await fetchSplit(id);
    if (!s?.numericId) return null;
    numeric = s.numericId;
  }
  const data = await getJson<IndexerSplit | { error: string }>(`${INDEXER_URL}/splits/${numeric}`, { error: "not found" } as never);
  return (data as IndexerSplit).id ? (data as IndexerSplit) : null;
}

export async function fetchRecentSplits(): Promise<IndexerSplit[]> {
  const data = await getJson<IndexerSplit[]>(`${INDEXER_URL}/splits`, []);
  return Array.isArray(data) ? data.slice(-8).reverse() : [];
}

/**
 * Public UUID + purpose per numeric split id (from the API). The indexer keys
 * everything by on-chain numeric id, but public URLs use UUIDs — this merge
 * layer keeps "My splits" / landing links stable across API restarts.
 */
export async function fetchIdIndex(): Promise<{ mappings: Record<string, string>; purposes: Record<string, string> }> {
  return getJson(`${API_URL}/splits-index`, { mappings: {}, purposes: {} });
}

export async function createSplit(body: CreateSplitBody): Promise<CreateSplitResult> {
  try {
    // Goes through the Next.js server route /api/splits, which injects the
    // relayer API key server-side — the browser never sees the key.
    const res = await fetch(`/api/splits`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return data as CreateSplitResult;
  } catch (err) {
    return { txHash: "", error: "API unreachable", detail: err instanceof Error ? err.message : String(err) };
  }
}

export { txUrl, addressUrl, faucetUrl, aevumTestnet };
