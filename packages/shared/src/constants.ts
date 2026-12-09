/**
 * SplitPay — shared constants.
 * Single source of truth for addresses & links across api, web, indexer, sdk.
 */

/** Payment token: tUSD8 (testnet stablecoin, 6 decimals).
 *  Official address from https://qday.io/official-links (Aevum · 44005).
 *  USDC-style: EIP-2612 permit + EIP-3009 signed transfers.
 *  ⚠️ MOCK override for the demo: the official token is not mintable and the
 *  faucet does not provide it, so we point the stack at our own MockERC20
 *  (open mint, 6 decimals, EVM-version paris — Aevum rejects Cancun MCOPY).
 *  Demo mint tx: 0x31d1a13eb0712dcc5cfcf394c15ff6be11346fb5084e802eaada10911ef9cfc3
 *  To use the official token instead, restore the address below.
 *  Official: 0x456569838f1d43009A91ebA4263147Afd7233483 */
export const USD8_ADDRESS =
  "0xc5F04ac39CD841B1eBC90Dc10E61665a0520062E" as const;

/** SplitVault contract address — deployed & verified on Aevum testnet (44005).
 *  v2: separated payers (deposit) from payees (receive) — enables
 *  "friends pay, merchant receives" without funds looping back.
 *  Deploy tx: see broadcast/Deploy.s.sol/44005/run-latest.json
 *  v1 (classic mode, payer=payee): 0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0 */
export const SPLIT_VAULT_ADDRESS =
  "0x77C46A3824f0395317d390B5C7d798AC5BEB4ec3" as const;

/** Fee charged per x402 API request, in tUSD8 base units (0.01 tUSD8, 6 decimals). */
export const API_FEE_PER_REQUEST = 10_000n; // 0.01 * 1e6

/** Default split expiry options, in seconds. */
export const EXPIRY_OPTIONS = {
  tenMinutes: 10 * 60,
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
