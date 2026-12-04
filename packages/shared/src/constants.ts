/**
 * SplitPay — shared constants.
 * Single source of truth for addresses & links across api, web, indexer, sdk.
 */

/** Payment token: tUSD8 (testnet stablecoin, 6 decimals).
 *  Official address from https://qday.io/official-links (Aevum · 44005).
 *  USDC-style: EIP-2612 permit + EIP-3009 signed transfers. */
export const USD8_ADDRESS =
  "0x456569838f1d43009A91ebA4263147Afd7233483" as const;

/** SplitVault contract address. Filled after deployment (Phase 1). */
export const SPLIT_VAULT_ADDRESS =
  "0x0000000000000000000000000000000000000000" as const; // TODO: fill after deploy

/** Fee charged per x402 API request, in tUSD8 base units (0.01 tUSD8, 6 decimals). */
export const API_FEE_PER_REQUEST = 10_000n; // 0.01 * 1e6

/** Default split expiry options, in seconds. */
export const EXPIRY_OPTIONS = {
  oneHour: 60 * 60,
  oneDay: 60 * 60 * 24,
  threeDays: 60 * 60 * 24 * 3,
} as const;

export const DEFAULT_EXPIRY = EXPIRY_OPTIONS.oneDay;

/** Limits for the create-split wizard. */
export const SPLIT_LIMITS = {
  minParticipants: 2,
  maxParticipants: 10,
  maxWeight: 10_000, // weights normalized to 10_000 basis points
} as const;
