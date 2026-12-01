# SplitPay contracts (Foundry) — Phase 1

SplitVault.sol: create / deposit / distribute / refund with escrow + timeout.

## Planned setup

- foundry.toml with Aevum testnet (chain 44005) config
- forge install: OpenZeppelin v5 (contracts-upgradeable not needed)
- Deploy: `forge script script/Deploy.s.sol --rpc-url $AEVUM_RPC --broadcast`
- Verify: `forge verify-contract <addr> src/SplitVault.sol --chain-id 44005`

⚠️ Foundry is not managed by Bun workspaces — build/test/deploy via `forge` CLI.
