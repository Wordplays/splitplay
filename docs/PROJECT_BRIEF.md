# SplitPay — Project Brief

> Aevum Builder Challenge #1 — QDay.io (Aevum Testnet)
> Split payment infrastructure as a pay-per-use API, built on x402.

---

## 1. Problem

Modern payments are rarely one-to-one. Marketplaces split commissions between sellers, couriers and platforms. Restaurants and friend groups split bills. AI agents purchasing on behalf of users need to distribute funds across multiple service providers. Yet on-chain payment splitting remains complex for Web2 developers: they must write, deploy and audit smart contracts, manage wallets, and handle ERC-20 plumbing.

There is no simple **"Split Bill as a Service"** API that developers and autonomous agents can call with a single HTTP request and pay for per use.

## 2. Solution

**SplitPay** is a split-payment infrastructure API on the Aevum Testnet (QDay):

1. **SplitVault smart contract** (Solidity/Foundry): one transaction splits a tUSD8 payment across N recipients by weight, with escrow and automatic refund on timeout.
2. **Pay-per-use REST API** gated by **x402**: agents pay a micro-fee (e.g. 0.01 tUSD8) per request over HTTP 402 — no API keys, no subscriptions, no signup.
3. **Dogfooding revenue split**: the fees the API earns are themselves split on-chain (team/platform/rewards) through its own SplitVault contract.
4. **Demo UI**: an end-user split-bill flow — create a group, share a link/QR per participant, live progress, every transaction verifiable on the explorer.

## 3. Why this wins (mapped to judging criteria)

| Criterion | How SplitPay answers it |
|---|---|
| UX & presentation | Clean split-bill flow, mobile-responsive, plain-language status and errors |
| Demo quality | End-to-end walkthrough with visible tx hashes and explorer links |
| Documentation | Turnkey README: architecture diagrams (Mermaid), env specs, addresses, repro steps |
| Innovation | Pay-per-use API whose own revenue is split on-chain (agentic payment primitive) |
| Platform integration | Native x402, ERC-4337 smart accounts, agent wallets with session keys & spending caps |
| Real-world utility | Marketplace commissions, bill splitting, agent-to-agent revenue sharing |
| Safety & controls | Session-scoped agent wallets, spend caps, instant revocation, escrow timeout refunds, on-chain audit trail |

## 4. Architecture

```
┌─────────────┐   x402 (HTTP 402, pay tUSD8 per call)   ┌──────────────┐
│ AI Agent /   │ ─────────────────────────────────────▶ │  SplitPay API │
│ Web2 dev     │ ◀──────────── 200 OK + result ──────── │  (Elysia/Bun) │
└─────────────┘                                          └──────┬───────┘
                          wallet / SDK (viem + wagmi)           │ viem
                ┌──────────────────────────┐             ▼
                │ Demo UI                  │      ┌──────────────────┐
                │ (Next.js + wagmi         │      │ SplitVault.sol    │
                │  + RainbowKit)           │      │ (Aevum, verified) │
                └──────────────────────────┘      └────────┬─────────┘
                                            events → Indexer → webhooks
```

### Layers

- **Contracts** (`packages/contracts`, Foundry): `SplitVault.sol` — `createSplit`, `deposit`, `distribute`, `refund` (timeout), full event emission for audit trails.
- **API** (`apps/api`, ElysiaJS on Bun): x402-gated REST endpoints, type-safe clients via Eden Treaty.
- **Indexer** (`apps/indexer`): listens for SplitVault events (Cloudflare scheduled worker), exposes status and fires webhooks for Web2 developers.
- **Web** (`apps/web`, Next.js + wagmi + RainbowKit): the split-bill demo.
- **Shared** (`packages/shared`): chain constants, shared types; `packages/sdk`: client SDK for other developers (the sellable product).

## 5. Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Smart contracts | Foundry + OpenZeppelin v5 | Officially supported by QDay; fast tests; security best practices |
| API | ElysiaJS (Bun) + Eden Treaty | End-to-end type safety into the frontend; fast DX; WinterCG/Workers compatible |
| Backend Web3 | viem | Modern, TS-native, officially listed by QDay |
| Frontend | Next.js + wagmi + RainbowKit | Officially supported; familiar wallet UX; responsive |
| Pay-per-use | QDay x402 facilitator | Native HTTP-402 payments — the platform's own agentic payment primitive |
| Testing | Foundry tests (contracts), Vitest/Bun test (API) | "Resilience & code excellence" criterion |
| Deployment | Cloudflare Workers (API/indexer), Vercel (web), Docker image for submission | All free tier; no cold starts during demo |
| Monorepo | Bun workspaces + Turborepo | Shared types, parallel builds, clean repo |

## 6. Network & environment

| Item | Value |
|---|---|
| Network | QDay Aevum Testnet |
| Chain ID | `44005` (0xABE5) |
| RPC | `https://rpc-test.qday.info` |
| WebSocket | `wss://rpc-test.qday.info` |
| Explorer | https://explorer-test.qday.info |
| Gas token | tQDAY (18 decimals) |
| Payment token | tUSD8 (address: **TBD — confirm from starter kit / Discord**) |
| Faucet | https://faucet.qday.info (5 tQDAY / 24h per address) |

## 7. MVP checklist

- [ ] 1. Setup: wallet, faucet tQDAY, Foundry config for chain 44005
- [ ] 2. `SplitVault.sol`: create / deposit / distribute / refund + events + Foundry tests
- [ ] 3. Deploy to Aevum + verify source on explorer
- [ ] 4. x402 gating on API (pay-per-call, 0.01 tUSD8)
- [ ] 5. REST API + event indexer + webhook
- [ ] 6. Demo UI: split-bill flow end-to-end
- [ ] 7. Safety: agent wallet session keys, spending caps, revocation, escrow timeout
- [ ] 8. README + architecture diagram + demo video/pitch prep

## 8. Timeline

| Date | Milestone |
|---|---|
| Nov 16 | Registration open, starter kit released (join Discord: https://discord.gg/bYPhjmrSfK) |
| Nov 16 – Dec 11 | Build window — **all code must be written in this period** |
| **Dec 11, 16:00 HKT** | **Submissions close (firm)** |
| Dec 12–14 | Judging |
| Dec 15 | Demo Day: top 5 present, winners announced |

Prizes: $1,500 USDT total — 1st $800 · 2nd $500 · 3rd $200. Extra value: fast track into the mainnet builder program ahead of QDay mainnet (Q1 2027).

## 9. Submission package

1. Public GitHub repo (clean, readable code)
2. Evidence of Aevum/QDay integration (verified contracts, x402, explorer links)
3. Live deployment (Vercel + Workers URLs) and/or packaged Docker image
4. Project documentation (this brief → README)
5. 3–5 min video pitch (if top-5 finalist)

## 10. Open items / risks

- ⚠️ Confirm official **tUSD8 contract address** from the starter kit/Discord before hardcoding.
- ⚠️ Confirm **x402 facilitator endpoint & docs** from starter kit.
- ⚠️ Differentiate from OpenZeppelin `PaymentSplitter`: our edge = x402 pay-per-use API + escrow refunds + agent-native usage. Do not ship a plain splitter.
- Reserve ≥3 days before the deadline for demo rehearsal and docs.

## 11. Official links (verified)

- Website: https://qday.io/ · Build: https://qday.io/build
- Whitepaper: https://community.qday.io/guide/qday-whitepaper.html
- GitHub: https://github.com/qday-io
- Explorer: https://explorer-test.qday.info · Faucet: https://faucet.qday.info
- X: https://x.com/QDayOfficial · Telegram: https://t.me/qday_official_group
- Hackathon Discord: https://discord.gg/bYPhjmrSfK
