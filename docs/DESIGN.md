# SplitPay — UI/UX Design Document

> Design specification for the SplitPay demo frontend (`apps/web`).
> Generated for implementation with Next.js + wagmi + RainbowKit + Tailwind CSS + shadcn/ui.

---

## 1. Design Principles

1. **Verifiable by default** — every state change shows its tx hash + explorer link. Judging criterion #2 rewards visible on-chain activity.
2. **Plain-language everything** — no jargon without explanation. Errors say what happened and what to do next ("Your wallet needs gas. Claim 5 tQDAY at the faucet →").
3. **Mobile-first** — split bills are shared by phone. Every flow must work at 375px width.
4. **Two audiences, two surfaces** — end users (split bill flow) and developers/agents (API playground), clearly separated in navigation.
5. **Trust signals everywhere** — spend caps, session limits, and revocation controls are visible UI features, not hidden settings (judging criterion #7).

## 2. Brand & Visual Style

| Token | Value |
|---|---|
| Theme | Dark, modern fintech (matches QDay aesthetic); light mode optional |
| Primary color | Teal/cyan `#00E5C7` (payment/success), secondary violet `#7C6CFF` (agent/tech) |
| Background | `#0B0F14` (dark), surface `#131A22`, border `#1F2A35` |
| Typography | Inter (UI), JetBrains Mono (addresses, tx hashes, amounts) |
| Radius | 12px cards, 8px inputs/buttons |
| Motion | 150–250ms ease-out; animated count-up for amounts; shimmer skeletons for loading |
| Address display | Truncated `0xAb…c3F4` with copy button + external explorer icon |

Tone: clean, calm, "money app you can trust" — not crypto-degen hype.

## 3. App Map & Navigation

```
/                     → Landing (hero + live stats + CTA "Start a split")
/split/new            → Create split (wizard, 3 steps)
/split/[id]           → Split detail (participants pay here; shared via link/QR)
/splits               → My splits dashboard
/api-playground       → Dev playground: call the x402 API live
/settings/safety      → Agent wallet controls (caps, sessions, revoke)
```

Top nav: Logo · Start a split · My splits · API Playground · Safety · [Connect Wallet]

## 4. Screens — Detailed Specification

### 4.1 Landing `/`

**Purpose:** explain the product in 5 seconds, prove it's live on-chain.

- **Hero:** headline "One payment. Split on-chain in seconds." + subline "Powered by tUSD8 on QDay Aevum Testnet". CTA: [Start a split] [Try the API]
- **Live stats strip** (pulled from indexer): total splits created · total tUSD8 distributed · active splits — with "live" pulse dot
- **How it works:** 3 steps with icons — 1) Create a split 2) Share link/QR 3) Funds distribute automatically
- **Latest on-chain activity:** last 5 splits from the indexer — participants count, amount, tx link. *This is the "proof it's real" section judges will look for.*
- Footer: chain badge "Chain 44005 · Aevum Testnet", links to docs/explorer.

### 4.2 Create Split `/split/new` — wizard, 3 steps

**Step 1 — What & how much**
- Token badge: tUSD8 (fixed, shows "testnet token")
- Total amount input (numeric, large, with token suffix; max = wallet balance)
- Purpose (optional text, e.g. "Team dinner", shown on the split page)

**Step 2 — Participants**
- Add participants: address input with validation (0x… 40 hex chars) OR "you" (payer)
- Per participant: weight (share %) — auto-normalized UI shows live "Person A: 40%, B: 60%"
- Quick presets: [Equal] [Custom] buttons; drag or +/- to adjust
- Live preview card: amount each participant receives/owes (updates as you type)
- Min 2, max 10 participants; inline errors in plain language

**Step 3 — Rules & confirm**
- Expiry: select timeout after which unclaimed funds refund automatically (default 24h; options 1h/24h/72h) — plain-language explainer: "If someone doesn't pay by then, everyone gets their money back automatically."
- Fee note: "SplitPay fee: 0.01 tUSD8 per API call — this UI is free."
- Summary card: everything above + estimated gas
- [Create split] → wallet confirm → tx pending state → success screen with **tx hash, explorer link, and split link + QR code**

**States:** form errors inline · wallet-connection prompt · tx pending (spinner + "Do not close this tab") · success (confetti-lite, hash + QR prominent, [Copy link] [View split])

### 4.3 Split Detail `/split/[id]` — the heart of the demo

**Layout (mobile: stacked; desktop: 2 columns)**

- **Header:** purpose, total amount, status badge
  - Status badges: `⏳ Waiting for payments` (yellow) · `✅ Settled` (teal) · `↩️ Refunded` (gray) · `⌛ Expired` (red)
- **Progress bar:** "3 of 4 paid" + amount collected / total
- **Participant list:** each row = avatar (generated from address), truncated address, share %, amount, status chip (`Paid ✓` with tx link / `Waiting`), [Pay my share] button if it's the connected wallet
- **Pay flow:** [Pay my share] → confirm → pending → success with tx hash inline. After the last payment: animated settle moment ("Split settled! Funds distributed" + distribution tx hash)
- **Info panel:** created at, expiry countdown (live ticking, turns red < 1h), SplitVault contract address (explorer link), creator address
- **What happens next** explainer box (collapsible): "When everyone pays, the vault distributes funds automatically. If the timer runs out, everyone is refunded."
- **Edge cases handled in UI:** already paid (button → "You've paid ✓"), expired (participants get refund banner + refund tx link), wrong network (switch-network prompt), insufficient balance (message with faucet link)

### 4.4 My Splits `/splits`

- List/table of splits created or participated in by the connected wallet
- Columns: purpose · amount · progress · status · expiry · created
- Empty state: illustration + "No splits yet — [Start a split]"
- Filters: All · Created by me · Participating

### 4.5 API Playground `/api-playground`

**Purpose:** prove the pay-per-use API works — judges can watch an agent pay via x402.

- Left: endpoint docs rendered from the Elysia schema (auto via Eden) — `POST /splits`, `GET /splits/:id` with request/response examples
- Right: "Run it" panel —
  - Mode toggle: [With wallet (x402)] — sends real payment per request; shows the 402 → payment → retry sequence step-by-step in a log console (this visualization of the x402 flow is the standout demo moment)
  - Live console log: `→ POST /splits … 402 Payment Required` · `→ paying 0.01 tUSD8 via x402…` · `← 200 OK · split created: 0x…`
- Cost meter: "You've spent 0.03 tUSD8 this session" — reinforces pay-per-use
- Note: "This playground is itself an agent client using session keys with a 0.5 tUSD8 cap."

### 4.6 Safety `/settings/safety`

- **Session key status:** connected agent wallet, session expiry countdown, spending cap used/total ("0.03 / 0.5 tUSD8") with progress bar
- **[Revoke session]** button — instant, with confirm dialog; shows tx
- **Approval history:** recent approvals/payments as a list with tx links
- Explainer: how least-privilege works here (what the agent can/cannot do)

## 5. Component Inventory (shadcn/ui)

| Component | Usage |
|---|---|
| Card, Badge | split cards, status chips |
| Button | primary (teal), secondary, destructive (revoke), ghost |
| Input, Form | create-split wizard, address inputs |
| Progress | split funding progress, spend cap meter |
| Dialog / Sheet | confirm tx, share QR (Sheet on mobile) |
| Table | My Splits list, playground request log |
| Tabs | playground modes, filters |
| Toast/Sonner | tx pending/success/error feedback — always with explorer link |
| Skeleton | loading states |
| Tooltip | address truncations, fee notes |
| CopyButton, QR (qrcode.react) | split link sharing |

Custom components: `TxLink` (hash + explorer), `AddressChip` (truncated + copy), `AmountDisplay` (mono font, token suffix), `StatusBadge`, `CountdownTimer`, `StepWizard`.

## 6. Core User Flows

### Flow A — End user split bill (the demo money path)
```
Landing → Create Split (3 steps) → success (QR/link) → share to participants
→ participant opens link → connects wallet → [Pay my share] → tx
→ last payment lands → vault distributes → "Settled" + distribution tx
```
Judges watch: 2 tx hashes (final payment + distribution), live state change, all on explorer.

### Flow B — Agent pays per use (the innovation path)
```
Agent → POST /splits → 402 → x402 payment (0.01 tUSD8) → 201 Created
→ console shows full sequence; spend meter ticks up
```

### Flow C — Timeout refund (the resilience path)
```
Split expires with unpaid participant → UI shows refund state → refund tx links per participant
```

## 7. States & Error Handling (plain-language copy bank)

| Situation | UI copy |
|---|---|
| Wrong network | "This app runs on QDay Aevum Testnet. Switch network?" [Switch] |
| No gas | "Your wallet needs a little tQDAY for fees. Get 5 free at the faucet." [Open faucet] |
| Insufficient tUSD8 | "You need X tUSD8 for this. Ask the split creator or get test tokens." |
| Tx pending | "Confirm in your wallet… we'll update automatically." |
| Tx failed | "The transaction didn't go through: [reason]. Your funds are safe — nothing was charged." [Retry] |
| Split expired | "This split expired. Unpaid funds were refunded automatically." [See refund tx] |
| API 402 | "Payment required: 0.01 tUSD8 per request. Approving in your wallet…" |

## 8. Accessibility & Responsive

- Contrast ≥ AA on dark theme; focus rings visible; keyboard-navigable wizard
- Touch targets ≥ 44px; QR + pay button prominent on mobile
- Amounts always in mono font with token suffix; hashes always truncated + copyable
- `aria-live` for tx status updates

## 9. Out of scope (v1)

- i18n (English only at demo; copy bank ready for translation)
- Light theme
- Email/phone invites — link + QR only
- Token choice (tUSD8 only by design)

## 10. Implementation notes for the generator

- Route handlers use shared types from `packages/shared` (Eden Treaty client to `apps/api`)
- All on-chain reads via wagmi hooks on chain 44005 (`packages/shared` exports the viem chain definition)
- Explorer link helper: `https://explorer-test.qday.info/tx/{hash}` and `/address/{addr}`
- Status is derived from indexer events, not polled from the chain per component
- Design tokens live in `apps/web/tailwind.config.ts` (CSS variables for the palette above)
