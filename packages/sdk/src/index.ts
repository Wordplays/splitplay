/**
 * SplitPay SDK — public client for developers & AI agents.
 *
 * The "sellable product": split payments over tUSD8 on QDay Aevum testnet,
 * pay-per-use via x402 (HTTP 402 + EIP-3009 signed payments). No API keys.
 *
 * 5-line usage for AI agents:
 * ```ts
 * import { createSplitPayClient, SessionWallet } from "@splitpay/sdk";
 * const session = new SessionWallet({ spendingCap: 500_000n }); // 0.5 tUSD8
 * const splitpay = createSplitPayClient({ apiUrl, signer: session.signer });
 * const { splitId } = await splitpay.createSplit({ totalAmount: "25",
 *   participants: [{ address: agent, weightBps: 5000 }, { address: human, weightBps: 5000 }],
 *   expirySeconds: 3600 });
 * ```
 */
import {
  type CreateSplitRequest,
  type SplitStatus,
} from "@splitpay/shared";
import {
  makePaymentHeader,
  parseChallenge,
  type X402Challenge,
  type X402Signer,
} from "./x402";
import type { SessionWallet } from "./session";

export interface SplitPayClientOptions {
  /** SplitPay API base URL. */
  apiUrl: string;
  /** Signer for x402 payments. Without one, paid calls throw x402 errors with the challenge attached. */
  signer?: X402Signer;
  /** Per-request fetch timeout in ms (default 30_000). */
  timeoutMs?: number;
  /** Called with each x402 payment attempt (for audit logs / approval UI). */
  onPayment?: (info: { to: string; amount: string; resource: string }) => void;
}

export interface CreateSplitInput {
  /** Optional human purpose, e.g. "Team dinner". */
  purpose?: string;
  /** Total amount as decimal string, e.g. "100.50" (tUSD8, 6 decimals). */
  totalAmount: string;
  /** 2–10 participants; weights must sum to 10_000 bps. */
  participants: Array<{ address: `0x${string}`; weightBps: number }>;
  /** Optional custom receivers (bps, sum 10_000) — e.g. a merchant wallet.
   *  Omit and payers receive their own shares back (classic pool). */
  payees?: Array<{ address: `0x${string}`; weightBps: number }>;
  /** Seconds until expiry: 3600 | 86400 | 259200. */
  expirySeconds: 3600 | 86_400 | 259_200;
}

export interface SplitView {
  id: string;
  purpose: string | null;
  creator: `0x${string}`;
  /** Total in tUSD8 base units (string to avoid JS number issues). */
  totalAmount: string;
  /** Deposited so far, base units. */
  deposited: string;
  expiresAt: number;
  status: SplitStatus;
  participants: Array<{ address: `0x${string}`; weightBps: number; paid: boolean }>;
}

export interface CreateSplitResult {
  splitId?: string;
  txHash: `0x${string}`;
  splitUrl: string;
}

/** Error carrying the 402 challenge so callers can pay manually if desired. */
export class PaymentRequiredError extends Error {
  readonly challenge: X402Challenge;
  constructor(challenge: X402Challenge) {
    super(`x402 payment required: ${challenge.accepts[0]?.description ?? "paid resource"}`);
    this.name = "PaymentRequiredError";
    this.challenge = challenge;
  }
}

export class SplitPayClient {
  constructor(private readonly options: SplitPayClientOptions) {}

  private async request<T>(
    path: string,
    init?: RequestInit,
    attempt = 0,
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 30_000);
    try {
      const res = await fetch(`${this.options.apiUrl}${path}`, { ...init, signal: controller.signal });

      // x402 flow: challenge → sign → retry once with X-PAYMENT header.
      if (res.status === 402 && attempt === 0) {
        const challenge = parseChallenge(await res.json());
        if (!this.options.signer) throw new PaymentRequiredError(challenge);
        const accept = challenge.accepts.find((a) => a.scheme === "exact") ?? challenge.accepts[0]!;
        this.options.onPayment?.({
          to: accept.payTo,
          amount: accept.maxAmountRequired ?? "0",
          resource: accept.resource ?? "",
        });
        const header = await makePaymentHeader({ signer: this.options.signer, challenge });
        return this.request<T>(
          path,
          { ...init, headers: { ...init?.headers, "x-payment": header } },
          attempt + 1,
        );
      }

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail =
          (body as { error?: string; detail?: string }).error ??
          (body as { detail?: string }).detail ??
          `HTTP ${res.status}`;
        throw new Error(`SplitPay API ${path} failed: ${detail}`);
      }
      return body as T;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Service + contract status. Free. */
  async health(): Promise<{
    status: string;
    service: string;
    chain: number;
    chainName: string;
    contracts: { splitVault: string; usd8: string };
    feePerRequest: string;
    x402: { enabled: boolean };
  }> {
    return this.request("/health");
  }

  /** Create a split on-chain via the relayer. Costs 0.01 tUSD8 when x402 is enabled. */
  async createSplit(input: CreateSplitInput): Promise<CreateSplitResult> {
    const body: CreateSplitRequest = {
      purpose: input.purpose,
      totalAmount: input.totalAmount,
      participants: input.participants,
      payees: input.payees,
      expirySeconds: input.expirySeconds,
    };
    return this.request("/splits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  /** Read split state (on-chain source of truth, write-through cache). Free. */
  async getSplit(splitId: string | bigint): Promise<SplitView> {
    const res = await this.request<{ split: SplitView }>(`/splits/${splitId.toString()}`);
    return res.split;
  }

  /** Aggregate landing-page stats. Free. */
  async stats(): Promise<{ splitsCreated: number; totalDistributed: string; activeSplits: number }> {
    return this.request("/stats");
  }
}

export function createSplitPayClient(options: SplitPayClientOptions): SplitPayClient {
  return new SplitPayClient(options);
}

/** Convenience: build a client around a SessionWallet (spending-capped agent wallet). */
export function createSessionClient(
  apiUrl: string,
  session: SessionWallet,
  extra?: Partial<SplitPayClientOptions>,
): SplitPayClient {
  return createSplitPayClient({ apiUrl, signer: session.signer, ...extra });
}

export { SessionWallet } from "./session";
export type { SessionWalletState, SessionWalletOptions } from "./session";
export {
  SessionSpendingCapExceededError,
  SessionExpiredError,
  SessionRevokedError,
} from "./session";
export {
  signerFromPrivateKey,
  makePaymentHeader,
  buildAuthorization,
  usd8Domain,
  parseChallenge,
  TRANSFER_WITH_AUTHORIZATION_TYPEHASH,
} from "./x402";
export type {
  X402Signer,
  X402Challenge,
  X402PaymentPayload,
  Eip3009Authorization,
} from "./x402";
export { verifyWebhook, signWebhook } from "./webhook";
export type { WebhookEvent } from "./webhook";
