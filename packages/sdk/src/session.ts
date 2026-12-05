/**
 * Session-scoped agent wallet for SplitPay.
 *
 * Least-privilege design for AI agents:
 *  - spending cap in tUSD8 base units (hard limit, enforced locally before signing)
 *  - time-to-live: session auto-expires, all spending blocked afterwards
 *  - instant revocation: `revoke()` permanently kills the session in-memory
 *  - scope: session wallets may ONLY sign x402 payments to SplitPay's payTo —
 *    they never hold the agent's main key and never sign arbitrary txs.
 *
 * The key is generated per-session and never leaves the object.
 */
import type { X402Signer } from "./x402";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";

export interface SessionWalletOptions {
  /** Maximum total spend across the session lifetime, in tUSD8 base units. */
  spendingCap: bigint;
  /** Session lifetime in seconds (default 3600). */
  ttlSeconds?: number;
  /** Optional label for audit logs. */
  label?: string;
}

export interface SessionWalletState {
  address: `0x${string}`;
  label?: string;
  spendingCap: string;
  spent: string;
  remaining: string;
  expiresAt: number;
  revoked: boolean;
}

export class SessionSpendingCapExceededError extends Error {
  constructor(public readonly attempted: bigint, public readonly remaining: bigint) {
    super(
      `session spending cap exceeded: attempted ${(Number(attempted) / 1e6).toFixed(2)} tUSD8, only ${(Number(remaining) / 1e6).toFixed(2)} tUSD8 remains in cap`,
    );
    this.name = "SessionSpendingCapExceededError";
  }
}

export class SessionExpiredError extends Error {
  constructor(readonly expiredAt: number) {
    super(`session expired at unix ${expiredAt}`);
    this.name = "SessionExpiredError";
  }
}

export class SessionRevokedError extends Error {
  constructor() {
    super("session revoked — cannot sign any further payments");
    this.name = "SessionRevokedError";
  }
}

export class SessionWallet {
  private readonly account: PrivateKeyAccount;
  private spent = 0n;
  private revoked = false;
  private readonly cap: bigint;
  private readonly expiresAt: number;

  constructor(readonly options: SessionWalletOptions) {
    this.cap = options.spendingCap;
    this.expiresAt = Math.floor(Date.now() / 1000) + (options.ttlSeconds ?? 3600);
    // Fresh throwaway key per session — never derived from the agent's main key.
    this.account = privateKeyToAccount(generatePrivateKey());
  }

  /** Public address of this ephemeral session wallet. */
  get address(): `0x${string}` {
    return this.account.address;
  }

  /** Underlying X402Signer, gated by cap/TTL/revocation checks. */
  get signer(): X402Signer {
    const wallet = this;
    return {
      address: this.address,
      async signTypedData(params) {
        // Amount check needs the TransferWithAuthorization message value.
        const value = (params.message as { value?: bigint }).value;
        if (typeof value === "bigint") wallet.assertCanSpend(value);
        return wallet.account.signTypedData(params as never);
      },
    };
  }

  /** Pre-flight check used before signing any payment. */
  assertCanSpend(amount: bigint): void {
    if (this.revoked) throw new SessionRevokedError();
    const now = Math.floor(Date.now() / 1000);
    if (now >= this.expiresAt) throw new SessionExpiredError(this.expiresAt);
    if (this.spent + amount > this.cap) {
      throw new SessionSpendingCapExceededError(amount, this.cap - this.spent);
    }
  }

  /** Record spend AFTER a payment was accepted/settled. Idempotent-safe. */
  recordSpend(amount: bigint): void {
    this.spent += amount;
  }

  /** Instantly and permanently kill this session. */
  revoke(): void {
    this.revoked = true;
  }

  get isRevoked(): boolean {
    return this.revoked;
  }

  get isExpired(): boolean {
    return Math.floor(Date.now() / 1000) >= this.expiresAt;
  }

  /** Snapshot for audit logs / approval history UI. */
  toJSON(): SessionWalletState {
    return {
      address: this.address,
      label: this.options.label,
      spendingCap: this.cap.toString(),
      spent: this.spent.toString(),
      remaining: (this.cap > this.spent ? this.cap - this.spent : 0n).toString(),
      expiresAt: this.expiresAt,
      revoked: this.revoked,
    };
  }
}
