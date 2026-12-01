/**
 * SplitPay SDK — public client for developers & AI agents.
 * The sellable product: one HTTP call, x402 pay-per-use, no API keys.
 *
 * TODO (Phase 5):
 * - x402 payment handling (402 → pay → retry) via agent wallet
 * - Session key support with spending caps
 * - Webhook signature verification helper
 */

export interface SplitPayClientOptions {
  /** SplitPay API base URL. */
  apiUrl: string;
  /** Agent wallet signer for x402 payments (wired in Phase 5). */
  wallet?: unknown;
}

export interface CreateSplitInput {
  purpose?: string;
  /** Total amount as decimal string, e.g. "100.50". */
  totalAmount: string;
  participants: Array<{ address: `0x${string}`; weightBps: number }>;
  /** Seconds until expiry: 3600 | 86400 | 259200. */
  expirySeconds: number;
}

export class SplitPayClient {
  constructor(private readonly options: SplitPayClientOptions) {}

  async health(): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.options.apiUrl}/health`);
    return res.json() as Promise<Record<string, unknown>>;
  }

  async createSplit(input: CreateSplitInput): Promise<Record<string, unknown>> {
    // TODO (Phase 5): handle 402 → x402 payment → retry with proof header
    const res = await fetch(`${this.options.apiUrl}/splits`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.status === 402) {
      throw new Error("Payment required (x402) — wallet integration lands in Phase 5");
    }
    return res.json() as Promise<Record<string, unknown>>;
  }

  async getSplit(splitId: string): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.options.apiUrl}/splits/${splitId}`);
    return res.json() as Promise<Record<string, unknown>>;
  }
}

export function createSplitPayClient(options: SplitPayClientOptions): SplitPayClient {
  return new SplitPayClient(options);
}
