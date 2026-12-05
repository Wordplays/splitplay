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

**Status: ✅ IMPLEMENTED & TESTED — pending real deployment** (needs funded deployer wallet; tUSD8 address not yet confirmed but contract is token-agnostic).

- [x] Foundry setup in `packages/contracts` (`foundry.toml` with Aevum RPC endpoint, solc 0.8.28, invariant fuzz config)
- [x] `SplitVault.sol` — functions:
  - [x] `createSplit(token, totalAmount, recipients[], weightsBps[], durationSeconds)` → emits `SplitCreated`
  - [x] `deposit(splitId)` — pays exact share by weight (bps), emits `Deposited`
  - [x] `distribute(splitId)` — proportional by weight, dust to last recipient, emits `Distributed` + `SplitSettled`
  - [x] `refund(splitId)` — only after expiry, returns each deposit, emits `Refunded`
  - [x] Full event emission for indexer/audit trail
- [x] Differentiate from OZ `PaymentSplitter`: escrow lifecycle + timeout refund + events (not a plain splitter)
- [x] Foundry tests — **25 passing** (~0.5s):
  - [x] Happy path: create → deposit → distribute (weighted 50/30/20)
  - [x] Weight math: rounding dust, 3-way odd total drains vault to exactly 0
  - [x] Double-pay guard, non-participant, unknown split, deposit after expiry
  - [x] Refund before expiry reverts / after expiry succeeds / after settle reverts
  - [x] Validation: too few/too many participants, bad weight sum, duplicate participant, zero amount/token/duration
  - [x] Invariants (fuzzed): vault balance ≤ escrowed sum; ids monotonic
- [x] Deploy script (`script/Deploy.s.sol`) — verified working on local anvil (deploy + `cast call nextSplitId` = 1)
- [x] Deploy to Aevum testnet (chain 44005) → **source verified on explorer** ✅
  - SplitVault: `0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0`
  - Deploy tx: `0x91567322a73da0b56d0c123e8da24e40f284e5db068bd409f4e7213fd6a2d62a`
  - Verified: blockscout `Pass - Verified` — https://explorer-test.qday.info/address/0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0
  - Smoke test: `createSplit` #1 on-chain (tx `0xc4e40bef9e378acb973222e82053cbdf85b1f077988dccf6655c52c3aace79b6`)
  - Actual deploy cost: ~1.65M gas (only ~1e10 wei paid — testnet base fee far below 1 gwei)
- [x] Record addresses in `packages/shared/src/constants.ts` + README ✅ (pinned + regression test; README pending Phase docs update)

**Exit criteria:** verified contract address on https://explorer-test.qday.info; tests green (`forge test`). — ✅ **DONE**: contract verified, smoke-tested on-chain; shared tests 25/25 green.

---

## 3. Phase 2 — API + x402 (Nov 23–27)

**Goal:** pay-per-use REST API live on Cloudflare Workers.

**Status: ✅ CORE IMPLEMENTED & E2E-TESTED** (anvil local: POST /splits → on-chain → GET /splits/:id). Pending: x402 facilitator wiring (endpoint unconfirmed), Workers deploy.

- [x] ElysiaJS on Bun: endpoints
  - [x] `POST /splits` — validates body (weights sum 10 000 bps, 2–10 participants, expiry whitelist), relayer submits `createSplit` via viem, decodes `SplitCreated` event → returns `splitId` + `txHash` + `splitUrl`
  - [x] `GET /splits/:id` — on-chain read (getSplit/getParticipants/weights/paidAmount) with write-through cache; returns purpose (off-chain metadata), status derivation
  - [x] `GET /health` — service + contract status
  - [ ] `GET /stats` — placeholder until indexer store (Phase 3-lite)
- [x] Body schemas (TypeBox) with custom error messages
- [x] Env-overridable addresses (`SPLIT_VAULT_ADDRESS`, `USD8_ADDRESS`) for e2e against anvil
- [x] Type-safe contracts: ABI subset in `src/vault.ts` kept in sync with SplitVault.sol
- [x] E2E test script: `apps/api/scripts/e2e-local.sh` (anvil chain 44005 → deploy vault + mock tUSD8 → API boot → POST → GET → verify)
- [x] Tests: store (5), vault ABI (4), config (2) — 11 passing
- [ ] Type-safe client via Eden Treaty → consumed by `apps/web` and `packages/sdk` (Phase 4 wiring)
- [ ] x402 gating: challenge response scaffolded (`x402Gate` module, 402 body with `accepts` per x402 v1); **real facilitator verify/settle pending endpoint from starter kit**
- [ ] Env config: `wrangler.toml` for Workers deploy
- [ ] Tests (Bun test / Vitest): x402 rejection (402 without payment), paid request success, validation errors
- [ ] Bonus (judging: innovation): **dogfooding** — accumulated fees split on-chain via our own SplitVault (team/platform/rewards)

**Exit criteria:** `curl` against live Workers URL: no payment → `402`; paid → `201` + splitId. — *Lokal (anvil): `201` + splitId ✅; Workers deploy + 402 flow pending.*

---

## 4. Phase 3 — Indexer (Nov 27–29)

**Goal:** on-chain events → queryable status + webhooks.

**Status: ✅ CORE IMPLEMENTED & E2E-TESTED** (anvil local: full lifecycle create → deposit×2 → distribute ter-index, dengan txHash + explorer link per deposit). Pending: Workers KV/D1 + webhooks.

- [x] Event polling: `pollOnce()` via viem `getLogs` (SplitCreated/Deposited/Distributed/Refunded/SplitSettled) — idempotent via `lastProcessedBlock` watermark, `cacheTime: 0` agar blok baru tidak terlewat
- [x] ABI sinkron dengan kontrak final (SplitCreated 3 indexed params + SplitSettled) — ABI lama menyebabkan event tak ter-decode (bug ditemukan & diperbaiki)
- [x] In-memory store (interface-compatible dengan KV/D1 untuk upgrade Phase lanjut)
- [x] Read API (ElysiaJS :3002): `GET /stats` (live landing-page strip), `GET /splits`, `GET /splits/:id` (full deposit/distribution/refund trail), `POST /poll` (ops/debug)
- [x] Status derivation: `expired` dihitung off-chain tanpa tx
- [x] E2E script: `apps/indexer/scripts/e2e-local.sh` — anvil(44005) → vault+mock deploy → API create → deposit A/B → distribute → poll → stats terisi
- [x] Unit tests: 7 passing (log processing, akumulasi deposit, settled flip, derived expiry, stats)
- [ ] Cloudflare scheduled worker (wrangler.toml cron) — sama `pollOnce()`
- [ ] Storage: Workers KV or D1 (free tier) keyed by splitId
- [ ] Webhook registry: Web2 devs register URL → POST on split state change (with HMAC signature)

**Exit criteria:** split created via API appears in indexer status within one cron cycle. — *Lokal: split muncul di indexer ≤1 poll cycle ✅; Workers cron pending.*

---

## 5. Phase 4 — Demo Web (Nov 29 – Dec 4) — follow [DESIGN.md](DESIGN.md) + [splitpay-ui-export.html](splitpay-ui-export.html)

**Goal:** Flow A works end-to-end, mobile-first, every tx visible with explorer link.

**Status: ✅ CORE IMPLEMENTED (6 routes, build green, e2e-tested against anvil + API + indexer)**

- [x] Setup: Next.js 15 + Tailwind (Minimal-Ink tokens dari design export) + viem; injected-wallet hook ringan (tanpa RainbowKit — bundle kecil, addChain/switchChain otomatis ke 44005)
- [x] Design tokens: light `#F7F7F7` canvas, ink `#1A1A1A`, action `#0066FF`, status badges (waiting amber / settled green / expired red), Mona Sans + JetBrains Mono
- [x] Landing `/` — hero + **live stats strip dari indexer** (pulse dot) + recent on-chain activity table (tx links)
- [x] `/split/new` — wizard 3 step (amount → participants/weights + preset Equal → rules + summary + QR success screen)
- [x] `/split/[id]` — progress bar, participant list dengan status Paid ✓ (tx link), tombol **Pay my share / Distribute / Claim refund** (langsung on-chain via injected wallet), countdown live, QR share, deposit trail, "Split settled!" moment saat transisi waiting→settled
- [x] `/splits` — filter All / Created by me / Participating, tabel progress + status
- [x] `/api-playground` — endpoint docs + **Run live request** dengan console log urutan x402 (402 → pay → retry), session spend meter
- [x] `/settings/safety` — session key status, spend cap meter, revoke button, approval history, explainer least-privilege
- [x] Custom components: `TxLink`, `AddressChip`, `StatusBadge`, `Countdown` (live-ticking)
- [x] Copy bank (DESIGN.md §7): no-gas → faucet link, tx failed, invalid address, empty/loading states
- [x] QR sharing (`qrcode.react`), copy-link on success screen
- [x] E2E verified lokal: anvil → API create (relayer) → indexer → web menampilkan split dengan deposit trail; deposit A+B+distribute → status `settled`, stats `totalDistributed: 240`
- [ ] wagmi + RainbowKit upgrade (opsional polish)
- [ ] Responsive check at **375px** (layout sudah mobile-first, perlu QA visual)
- [ ] Flow B penuh di playground (butuh x402 facilitator asli)

**Exit criteria:** fresh wallet can create split → second wallet pays → auto-distribute → both tx hashes visible on explorer.

---

## 6. Phase 5 — Safety & Agent Controls (Dec 4–6)

**Goal:** score judging criterion #7 (safety, trust & controls).

- [ ] Session-scoped agent wallets: expiry + spending caps (e.g. 0.5 tUSD8) + instant revocation
- [ ] Approval history UI with tx links
- [ ] Least-privilege explainer in `/settings/safety`
- [x] `packages/sdk`: publishable client SDK (x402 payment + API calls) — the "sellable product" ✅
  - [x] README with 5-line usage example for AI agents
  - [ ] Consider **ERC-8004** agent identity (mentioned in challenge rules)

**Shipped (commit `02e03fd`):**
- `SplitPayClient` — full x402 flow: `402 → EIP-3009 sign → retry with X-PAYMENT` (auto, single retry); typed `health/createSplit/getSplit/stats`; `PaymentRequiredError` carries challenge for manual flows
- `SessionWallet` — spending cap (hard, pre-sign), TTL, instant revoke; fresh throwaway key per session; `toJSON()` audit snapshot
- `x402.ts` — EIP-712 `TransferWithAuthorization` for tUSD8; domain verified on-chain (name "tUSD8", version "2", chain 44005)
- `webhook.ts` — timing-safe HMAC-SHA256 + replay protection (5 min tolerance)
- 20 tests / 53 assertions green, typecheck clean, turbo 5/5 workspaces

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
- [ ] Submission package check (per Starter Guide V2 §5):
  - [x] Public GitHub repo, clean history ✅ (verified: repo opens logged-out; no `.env`/keys ever committed)
  - [x] Contract deployed on official Aevum testnet ✅ (SplitVault verified on explorer)
  - [ ] Evidence of QDay integration (verified contract ✅, x402 usage, explorer links)
  - [ ] Live URLs + Docker image
  - [ ] Documentation complete
  - [ ] **Submit at dorahacks.io/hackathon/qday BEFORE deadline** (late = not accepted; portal slow near end — submit early)
  - [ ] Demo video link works without login (Top-5 invited to 3–5 min live call)
- [ ] Optional/notes:
  - [ ] WebSocket `wss://rpc-test.qday.info` available (per Starter Guide V2) — consider for indexer real-time events
  - [ ] ERC-8004 registry (Confirmation of Payee flow, bonus criterion)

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
