# SplitPay

> Split payment infrastructure as a pay-per-use API on QDay Aevum Testnet.
> Built for **Aevum Builder Challenge #1**.

**Status:** 📝 planning / pre-scaffold

## Documentation

| Doc | What's inside |
|---|---|
| [PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) | Full English brief: problem, solution, architecture, stack, MVP, timeline |
| [MONOREPO_BLUEPRINT.md](docs/MONOREPO_BLUEPRINT.md) | Repo layout + free deployment map (Vercel / Cloudflare Workers / Docker) |
| [HACKATHON_REFERENCE.md](docs/HACKATHON_REFERENCE.md) | Challenge rules, judging criteria, testnet facts, official links |
| [ROADMAP.md](docs/ROADMAP.md) | Execution plan: phases, milestones, checklists, risk register |

## One-liner

An API where one HTTP call splits a tUSD8 payment across N recipients on-chain — paid per request via x402, with escrow, timeout refunds, and a live split-bill demo UI.

## Planned stack

Foundry (SplitVault.sol) · ElysiaJS/Bun API (x402-gated) · Next.js + wagmi + RainbowKit · viem · Turborepo + Bun workspaces · Cloudflare Workers + Vercel + Docker

## Next steps

1. Join hackathon Discord, get starter kit, confirm tUSD8 address & x402 facilitator endpoint
2. Scaffold monorepo
3. Build & test SplitVault.sol (Foundry)
4. Deploy + verify on Aevum testnet (chain 44005)
5. API + indexer + demo UI
6. Docs, demo rehearsal before Dec 11 deadline
