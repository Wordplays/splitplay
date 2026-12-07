/** Status of a split, derived from indexer events (never polled per-component). */
export type SplitStatus =
  | "waiting" // waiting for participant payments
  | "settled" // fully paid & distributed
  | "refunded" // expired, funds returned
  | "expired"; // past expiry, refund pending

/** A participant in a split. */
export interface Participant {
  /** Recipient/payer address. */
  address: `0x${string}`;
  /** Share in basis points (total normalized to 10_000). */
  weightBps: number;
  /** Whether this participant has paid their share. */
  paid: boolean;
  /** Deposit tx hash, if paid. */
  txHash?: `0x${string}`;
}

/** A split — the core domain object shared by api, web, indexer and sdk. */
export interface Split {
  /** On-chain splitId from SplitVault. */
  id: string;
  /** Optional human purpose, e.g. "Team dinner". */
  purpose?: string;
  /** Creator address. */
  creator: `0x${string}`;
  /** Total amount in tUSD8 base units. */
  totalAmount: bigint;
  /** Token address (tUSD8). */
  token: `0x${string}`;
  participants: Participant[];
  status: SplitStatus;
  /** Expiry timestamp (unix seconds). */
  expiresAt: number;
  createdAt: number;
}

/** POST /splits request body (API + SDK). */
export interface CreateSplitRequest {
  purpose?: string;
  totalAmount: string; // decimal string to avoid JS number issues
  token?: `0x${string}`;
  /** Who must DEPOSIT their share (min 2, weights sum to 10_000). */
  participants: Array<{
    address: `0x${string}`;
    weightBps: number;
  }>;
  /** Who RECEIVES the funds on settle. Omit/empty = participants pay
   *  themselves back (classic pool). Custom = e.g. a merchant address. */
  payees?: Array<{
    address: `0x${string}`;
    weightBps: number;
  }>;
  /** Expiry in seconds from creation (3600 / 86400 / 259200). */
  expirySeconds: number;
}

/** POST /splits response. */
export interface CreateSplitResponse {
  splitId: string;
  txHash: `0x${string}`;
  /** Shareable link for participants. */
  splitUrl: string;
}

/** GET /splits/:id response. */
export interface GetSplitResponse {
  split: Split;
}

/** Webhook payload pushed to registered Web2 developer URLs. */
export interface SplitWebhookEvent {
  event: "split.created" | "split.deposit" | "split.distributed" | "split.refunded";
  splitId: string;
  data: Record<string, unknown>;
  /** Unix ms — for HMAC signature verification. */
  timestamp: number;
}
