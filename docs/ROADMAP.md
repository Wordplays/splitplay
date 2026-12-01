# SplitPay — Execution Roadmap

> Actionable build plan for **Aevum Builder Challenge #1**.
> Sources: [PROJECT_BRIEF.md](PROJECT_BRIEF.md) · [MONOREPO_BLUEPRINT.md](MONOREPO_BLUEPRINT.md) · [DESIGN.md](DESIGN.md) · [HACKATHON_REFERENCE.md](HACKATHON_REFERENCE.md)

---

## 0. Timeline & Milestones

| Date (2026) | Milestone | Phase |
|---|---|---|
| Nov 16 | Registration + starter kit (Discord: https://discord.gg/bYPhjmrSfK) | — |
| Nov 16 – Nov 19 | **M0: Monorepo foundation** | Phase 0 |
| Nov 19 – Nov 23 | **M1: SplitVault deployed + verified** | Phase 1 |
| Nov 23 – Nov 27 | **M2: x402 API live** | Phase 2 |
| Nov 27 – Nov 29 | **M3: Indexer + webhooks** | Phase 3 |
| Nov 29 – Dec 4 | **M4: Demo UI end-to-end (Flow A)** | Phase 4 |
| Dec 4 – Dec 6 | **M5: Safety / agent controls + SDK** | Phase 5 |
| Dec 6 – Dec 8 | **M6a: Deployments (Vercel + Workers + Docker)** | Phase 6 |
| Dec 8 – Dec 10 | **M6b: Docs, README, demo rehearsal, video pitch** | Phase 6 |
| **Dec 11, 16:00 HKT** | **Submissions close (firm)** ⛔ | — |
| Dec 15, 14:00 | Demo Day (top 5) | — |

> ⚠️ Reserve **Dec 8–11** as buffer — no new features after Dec 8. Freeze → polish → rehearse.

---

## 1. Phase 0 — Monorepo Foundation (Nov 16–19)

**Goal:** scaffolded Turborepo matching the blueprint; shared chain config ready.

- [x] Init repo root: `package.json` (Bun workspaces), `turbo.json`, `tsconfig.base.json`, `.gitignore`
- [x] Create workspace layout:
  - [x] `apps/web` (Next.js placeholder)
  - [x] `apps/api` (ElysiaJS placeholder — `/health` verified live)
  - [x] `apps/indexer` (polling skeleton)
  - [x] `packages/contracts` (Foundry placeholder — see `packages/contracts/README.md`)
  - [x] `packages/shared`
  - [x] `packages/sdk`
- [x] `packages/shared` contents:
  - [x] viem chain definition for Aevum (chainId **44005**, RPC `https://rpc-test.qday.info`, WS `wss://rpc-test.qday.info`)
  - [x] Constants: explorer `https://explorer-test.qday.info`, faucet `https://faucet.qday.info`
  - [x] Shared TS types: `Split`, `SplitStatus`, `Participant`, API request/response shapes
  - [x] Explorer link helpers (`txUrl`, `addressUrl`, `faucetUrl`) — tested
- [x] Root `Dockerfile` (multi-stage, oven/bun) + `docker/entrypoint.sh` + `docker-compose.yml` (api + web + indexer)
- [x] `.env.example` per workspace (api / indexer / web)
- [x] CI-lite: `bun install && bun run build && bun run test` passes on empty workspaces

**External prerequisites (do in parallel):**
- [ ] Join hackathon Discord; download starter kit
- [ ] ⚠️ Confirm **tUSD8 contract address** (blocker for contracts phase)
- [ ] ⚠️ Confirm **x402 facilitator endpoint + docs** (blocker for API phase)
- [ ] Wallet setup + faucet tQDAY (https://faucet.qday.info, 5 tQDAY / 24h)
- [ ] Accounts ready: GitHub, Vercel, Cloudflare, Docker Hub

**Status: ✅ COMPLETE** — scaffold + shared config + Docker + env specs + tests all green.
**Remaining (external only):** Discord/starter kit, tUSD8 address, x402 endpoint, faucet, hosting accounts.

**Exit criteria:** `bun run dev` boots all workspaces; shared chain def importable. ✅ Met (API smoke-tested on :3001, 27 shared+sdk+indexer+api tests green, turbo test 5/5, typecheck 6/6).

---

## 2. Phase 1 — Smart Contract (Nov 19–23) 🔴 critical path

**Goal:** `SplitVault.sol` deployed + source-verified on Aevum explorer.

- [ ] Foundry setup in `packages/contracts` (`foundry.toml` with chain 44005 config, RPC env vars)
- [ ] `SplitVault.sol` — functions:
  - [ ] `createSplit(recipients[], weights[], expiry)` → returns splitId, emits `SplitCreated`
  - [ ] `deposit(splitId)` payable in tUSD8 (ERC-20 transferFrom), emits `Deposited`
  - [ ] `distribute(splitId)` — proportional by weight, emits `Distributed` per recipient
  - [ ] `refund(splitId)` — only after expiry, emits `Refunded`
  - [ ] Full event emission for indexer/audit trail
- [ ] Differentiate from OZ `PaymentSplitter`: escrow + timeout refund + events (do **not** ship a plain splitter)
- [ ] Foundry tests:
  - [ ] Happy path: create → deposit → distribute
  - [ ] Weight math (rounding dust, uneven weights)
  - [ ] Double-pay guard, non-participant pay
  - [ ] Refund before expiry reverts / after expiry succeeds
  - [ ] Reentrancy & zero-address edges
- [ ] Deploy script (env-keyed, no private keys committed)
- [ ] Deploy to Aevum testnet (chain 44005) → **verify source on explorer**
- [ ] Record addresses in `packages/shared/src/constants.ts` + README

**Exit criteria:** verified contract address on https://explorer-test.qday.info; tests green (`forge test`).

---

## 3. Phase 2 — API + x402 (Nov 23–27)

**Goal:** pay-per-use REST API live on Cloudflare Workers.

- [ ] ElysiaJS on Bun: endpoints
  - [ ] `POST /splits` — create split (calls SplitVault via viem)
  - [ ] `GET /splits/:id` — split status (reads indexer store)
  - [ ] Health/meta endpoint (contract address, fee amount)
- [ ] Type-safe client via Eden Treaty → consumed by `apps/web` and `packages/sdk`
- [ ] x402 gating: **0.01 tUSD8 per request** via HTTP 402 flow (facilitator endpoint from starter kit)
- [ ] Env config: `wrangler.toml` for Workers deploy; secrets via `wrangler secret put`
- [ ] Tests (Bun test / Vitest): x402 rejection (402 without payment), paid request success, validation errors
- [ ] Bonus (judging: innovation): **dogfooding** — accumulated fees split on-chain via our own SplitVault (team/platform/rewards)

**Exit criteria:** `curl` against live Workers URL: no payment → `402`; paid → `201` + splitId.

---

## 4. Phase 3 — Indexer (Nov 27–29)

**Goal:** on-chain events → queryable status + webhooks.

- [ ] Cloudflare scheduled worker (cron every 1–5 min) polling `SplitCreated` / `Deposited` / `Distributed` / `Refunded`
- [ ] Storage: Workers KV or D1 (free tier) keyed by splitId
- [ ] Status endpoint consumed by web + landing-page live stats
- [ ] Webhook registry: Web2 devs register URL → POST on split state change (with HMAC signature)
- [ ] Idempotent event processing (safe re-runs)

**Exit criteria:** split created via API appears in indexer status within one cron cycle.

---

## 5. Phase 4 — Demo Web (Nov 29 – Dec 4) — follow [DESIGN.md](DESIGN.md)

**Goal:** Flow A works end-to-end, mobile-first, every tx visible with explorer link.

- [ ] Setup: Next.js + wagmi + RainbowKit (chain 44005 from `packages/shared`) + Tailwind + shadcn/ui
- [ ] Design tokens (DESIGN.md §2): dark `#0B0F14`, teal `#00E5C7`, violet `#7C6CFF`, Inter + JetBrains Mono, 12px cards
- [ ] Build order (priority):
  1. [ ] `/split/new` — 3-step wizard (amount → participants/weights → rules+confirm)
  2. [ ] `/split/[id]` — pay flow, progress bar, participant list, expiry countdown, settle moment
  3. [ ] `/` — landing: hero + live stats strip + latest on-chain activity (from indexer)
  4. [ ] `/api-playground` — x402 sequence visualization: `402 → paying 0.01 tUSD8 → 200` live console + cost meter
  5. [ ] `/splits` — dashboard list + filters
  6. [ ] `/settings/safety` — session status, spend cap meter, revoke
- [ ] Custom components: `TxLink`, `AddressChip`, `AmountDisplay`, `StatusBadge`, `CountdownTimer`, `StepWizard`
- [ ] Copy bank (DESIGN.md §7): wrong network, no gas (faucet link), tx pending/failed, expired, 402
- [ ] QR sharing (`qrcode.react`), copy-link on success screen
- [ ] Responsive check at **375px**; aria-live for tx status

**Exit criteria:** fresh wallet can create split → second wallet pays → auto-distribute → both tx hashes visible on explorer.

---

## 6. Phase 5 — Safety & Agent Controls (Dec 4–6)

**Goal:** score judging criterion #7 (safety, trust & controls).

- [ ] Session-scoped agent wallets: expiry + spending caps (e.g. 0.5 tUSD8) + instant revocation
- [ ] Approval history UI with tx links
- [ ] Least-privilege explainer in `/settings/safety`
- [ ] `packages/sdk`: publishable client SDK (x402 payment + API calls) — the "sellable product"
  - [ ] README with 5-line usage example for AI agents
  - [ ] Consider **ERC-8004** agent identity (mentioned in challenge rules)

**Exit criteria:** agent can create a split via SDK with a capped session; revoke kills access instantly.

---

## 7. Phase 6 — Polish & Submission (Dec 6–11)

**Feature freeze: Dec 8.**

- [ ] Deployments:
  - [ ] `apps/web` → Vercel (Root Directory = `apps/web`)
  - [ ] `apps/api` + `apps/indexer` → Cloudflare Workers
  - [ ] Docker image → Docker Hub (fallback submission requirement)
- [ ] README (turnkey, judging criterion #3):
  - [ ] Mermaid architecture diagram
  - [ ] Env spec (`.env.example` per workspace)
  - [ ] Contract addresses + explorer links
  - [ ] Repro steps: local dev, test, deploy
- [ ] Demo rehearsal — script all 3 flows:
  - [ ] Flow A: split bill end-to-end (money path)
  - [ ] Flow B: agent pays per use via x402 (innovation path — the standout moment)
  - [ ] Flow C: timeout refund (resilience path)
- [ ] Record 3–5 min video pitch (for top-5)
- [ ] Submission package check:
  - [ ] Public GitHub repo, clean history
  - [ ] Evidence of QDay integration (verified contract, x402 usage, explorer links)
  - [ ] Live URLs + Docker image
  - [ ] Documentation complete
  - [ ] Video uploaded

---

## 8. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| tUSD8 address / x402 facilitator unconfirmed | 🔴 Blocks Phases 1–2 | Resolve **day 1** via Discord/starter kit; build against mock ERC-20 meanwhile |
| Faucet rate limit (5 tQDAY / 24h) | 🟡 Slows testing | Collect gas on multiple wallets early; minimize tx count in demos |
| x402 facilitator docs immature | 🟡 Integration churn | Abstract payment gate behind one module so it can be swapped |
| Foundry verify fails on Aevum | 🟡 Submission evidence | Fallback: flattened source + standard JSON verification; ask Discord support |
| Scope creep in UI | 🟡 Deadline risk | v1 scope fixed by DESIGN.md §9 (out-of-scope list); freeze Dec 8 |
| Solo timeline slip | 🔴 Buffer exhaustion | Phases 1 & 2 are critical path — start both setup tasks early, parallelize where possible |

---

## 9. Definition of Done (project)

- [ ] All MVP checklist items from [PROJECT_BRIEF.md](PROJECT_BRIEF.md) §7 checked
- [ ] Verified SplitVault on Aevum explorer (chain 44005)
- [ ] Live x402-gated API returning 402 → paid 200
- [ ] End-to-end Flow A, B, C each demonstrated with explorer-visible txs
- [ ] Turnkey README + live deployments + Docker fallback
- [ ] Video pitch recorded and uploaded
