# SplitPay Contracts — SplitVault (Foundry)

Split payment vault: escrow a tUSD8 payment across N recipients by weight, with timeout refunds.

> Status: ✅ implemented & tested — 25 tests passing (unit + invariants), deploy script verified on local anvil. Pending: real deployment to Aevum testnet (needs funded wallet + confirmed tUSD8 address).

## SplitVault.sol

| Function | Who | What |
|---|---|---|
| `createSplit(token, totalAmount, recipients[], weightsBps[], durationSeconds)` | anyone | Create a split; weights in bps summing to 10 000; 2–10 participants |
| `deposit(splitId)` | participants | Pay your share = `(weight/10 000) × totalAmount` into escrow |
| `distribute(splitId)` | anyone | Once **all** paid → transfer shares by weight (last recipient absorbs rounding dust) → `Settled` |
| `refund(splitId)` | anyone | After expiry → return every deposit → `Refunded` |

**Events:** `SplitCreated`, `Deposited`, `Distributed`, `Refunded`, `SplitSettled` — consumed by `apps/indexer`.

**Safety:** `ReentrancyGuard` on all state-changing fns, custom errors, O(n²) duplicate check (n ≤ 10), no stranded funds (dust goes to last recipient).

## Commands

```bash
forge test                     # unit + invariant tests (~0.5s)
forge test --invariant-runs 256 --invariant-depth 64   # deep fuzz
forge build                    # compile

# Deploy to Aevum testnet (chain 44005)
cp .env.example .env           # fill DEPLOYER_PRIVATE_KEY (never commit!)
export AEVUM_RPC_URL=https://rpc-test.qday.info
forge script script/Deploy.s.sol --rpc-url aevum --broadcast --verify
```

## Test coverage

- **Unit (24):** happy paths (create/deposit/distribute/refund), weighted splits (50/30/20), rounding dust (3-way odd total drains vault to 0), all revert paths (too few/too many participants, bad weight sum, duplicate participant, zero amount/token/duration, non-participant, double-pay, deposit after expiry, refund before expiry, refund after settled, unknown split ids)
- **Invariants (2):** vault balance ≤ sum of escrowed deposits (no phantom tokens); split ids monotonic

## After deployment

1. Verify source on https://explorer-test.qday.info
2. Record address in `packages/shared/src/constants.ts` (`SPLIT_VAULT_ADDRESS`)
3. Update `apps/indexer` env (`SPLIT_VAULT_ADDRESS`)
