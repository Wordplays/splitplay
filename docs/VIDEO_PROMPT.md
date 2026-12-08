# SplitPay — AI Video Generation Prompt (Demo Video)

> Copy-paste the PROMPT block below into your AI video generator (Veo, Sora, Runway, Pika, etc.).
> Voiceover text is provided separately at the bottom — generate it yourself (TTS) and sync per-scene.
> Target: 3 minutes, 16:9, 1920×1080, English.

---

## PROMPT (paste into AI video tool)

```
Create a sleek 3-minute product demo video for "SplitPay" — a split-payment
infrastructure app on the QDay Aevum blockchain testnet, built for a hackathon
submission. 16:9, 1920×1080, 30fps, clean modern fintech aesthetic.

VISUAL STYLE (follow strictly):
- Dark theme UI: background #0B0F14, surface cards #131A22, borders #1F2A35
- Primary brand color: teal #00E5C7 (payments/success), secondary violet #7C6CFF (tech/agent features)
- Typography: Inter for UI text, JetBrains Mono for addresses, tx hashes and amounts
- Rounded cards (12px radius), subtle shadows, 150–250ms ease-out micro-animations
- Tone: trustworthy fintech ("Stripe for splits"), calm and precise — NOT crypto-degen hype
- The logo is a "split node": one line entering from the left, forking into 2–3
  branches with coin-dot terminals, teal on dark. Never use scissors or pizza clichés.

SCENE-BY-SCENE (8 scenes, ~3 min total):

SCENE 1 — COLD OPEN (0:00–0:15)
Dark background. A single glowing tUSD8 coin travels along a line, then stops
at a fork: it must split 3 ways, but the path is a tangled knot that frays and
breaks. Text overlay: "Splitting money on-chain shouldn't be hard."
Cut to black. Logo reveal: the split-node mark animates (one line forks into
three clean branches), wordmark "SplitPay" fades in, tagline: "One payment. Split on-chain."

SCENE 2 — THE APP (0:15–0:35)
Smooth screen-capture-style animation of the SplitPay landing page: dark hero
with headline "Split on-chain.", a live stats strip with teal pulse dots
("Splits created", "tUSD8 distributed", "Active splits"), and a 3-step
"How it works" section (Create → Everyone deposits → Auto-settle or refund).

SCENE 3 — CREATE A SPLIT (0:35–1:10)
Animated UI walkthrough of the create wizard:
Step 1: enter amount "1,000 tUSD8", purpose "dinner in shibuya".
Step 2: two participants added with 50% / 50% weight sliders, plus an optional
"Receiver" field set to a merchant wallet — highlight callout: "Friends pay.
The merchant receives."
Step 3: expiry selector (1h / 24h / 72h) with note "Unpaid shares auto-refund".
Click "Create split" → spinner → success card with tx hash "0x22ef…1f65" and
an explorer link chip. Emphasize: no gas prompt for the user (relayer submits it).

SCENE 4 — SHARE & DEPOSIT (1:10–1:40)
The split detail page: big amount header "1,000.00 tUSD8", progress bar at 0/2.
A QR code pulses, a phone mockup scans it and opens the same page (mobile view).
Participant 1 deposits → progress bar animates to 1/2, a deposit row appears in
the "Deposit trail" with a teal tx-hash link. Participant 2 deposits → 2/2,
progress bar full, status badge flips to "All paid" (teal).

SCENE 5 — SETTLE (1:40–2:05)
The creator clicks "Distribute funds". A green banner slides in: "Split settled —
funds distributed on-chain." The "Distribution trail" card appears showing
"→ 0x2c8b…7353  +1,000.00 tUSD8" with a tx link. Zoom on the tx hash and the
explorer link — text overlay: "Every step verifiable on-chain. ~1.4s finality."

SCENE 6 — TIMEOUT REFUND (2:05–2:35)
A second split, "Flow C rehearsal — 20 tUSD8". One participant deposits (1/2),
the expiry countdown ticks. Title card: "⏱ One hour later…" The status badge
turns red "Expired". Button "Claim refund" is clicked → refund tx appears →
text overlay: "Nobody gets stuck. Escrow refunds automatically."

SCENE 7 — API FOR AGENTS (2:35–2:50)
Split-screen: left side the Scalar API docs page; right side a terminal typing
`curl -X POST .../splits`. A small robot/agent icon pays 0.01 tUSD8 per request
(coin drops into a slot, HTTP 402 → 200 OK animation). Text overlay:
"x402 pay-per-use API. Built for autonomous agents."

SCENE 8 — CLOSE (2:50–3:00)
Return to the landing page; the live stats strip counts up. Logo + tagline:
"SplitPay — One payment. Split on-chain." Footer badge: "QDay Aevum Testnet ·
Chain 44005". End card: "Built for the Aevum Builder Challenge #1".

RULES:
- No voiceover is baked in; leave clean audio gaps so a TTS voiceover can be synced per scene.
- Keep all text overlays in English, short and legible (max 8 words).
- Use realistic UI mockups matching the style spec above — no lorem ipsum.
- Smooth ease-out transitions between scenes (150–250ms feel), no flashy glitch effects.
```

---

## VOICEOVER SCRIPT (generate TTS separately, sync per scene)

> Total ~440 words ≈ 3 minutes at natural pace. Tone: calm, confident, friendly.
> Recommended TTS settings: medium-slow pace, neutral accent.

**Scene 1 (0:00–0:15)**
"Splitting money on-chain is harder than it should be. Multiple wallets, multiple
transactions, and no way to track who paid what. SplitPay fixes that."

**Scene 2 (0:15–0:35)**
"This is SplitPay — split-payment infrastructure on QDay's Aevum testnet. One
payment goes in, and it splits on-chain in seconds. Live stats, real transactions,
everything verifiable. Here's how it works."

**Scene 3 (0:35–1:10)**
"Create a split in under a minute. Set the amount, add participants with equal or
custom shares — and here's the special part: you can set a separate receiver. So
friends pay their shares, and the merchant receives the whole pot automatically.
Pick an expiry, and hit create. The relayer submits the transaction — you don't
even need gas."

**Scene 4 (1:10–1:40)**
"Share the link or QR code. Each participant deposits their share in tUSD8 straight
into escrow. Every deposit shows up instantly in the trail, with its transaction
hash linked to the block explorer. No trust needed — the vault holds the funds,
and nobody else can touch them."

**Scene 5 (1:40–2:05)**
"Once everyone has paid, the creator distributes in a single transaction. Settlement
finality on Aevum? About one point four seconds. And the distribution trail shows
exactly who received what — full transparency, verifiable on-chain."

**Scene 6 (2:05–2:35)**
"But what if someone never pays? SplitPay has your back. When the deadline passes,
remaining funds are refundable with one click. Everyone who paid gets their money
back, automatically, on-chain. Nobody gets stuck."

**Scene 7 (2:35–2:50)**
"SplitPay isn't just for people — it's for agents too. A pay-per-use REST API
gated by x402: machines pay a tiny fee per request, no API keys, no signups.
Perfect for autonomous agents splitting payments across service providers."

**Scene 8 (2:50–3:00)**
"SplitPay. One payment. Split on-chain. Built for the Aevum Builder Challenge."

---

## Real-footage alternative (hybrid approach — RECOMMENDED for Demo criterion)

The AI video above is great for hero/intro/closing, but **judges reward real
product footage** (visible tx hashes, explorer links). Suggested hybrid:

| Section | Source |
|---|---|
| Scene 1 (cold open) + Scene 8 (close) | AI-generated (logo animation, brand feel) |
| Scenes 2–6 (app flows) | **Real screen recording** of https://splitplay-two.vercel.app |
| Scene 7 (API) | **Real screen recording** of /openapi docs + API Playground |

Recording checklist for real footage:
- [ ] 1920×1080, browser zoom 100%, dark theme matches design
- [ ] Two browser windows side-by-side for 2-wallet flows
- [ ] Fresh split created live on camera ("dinner in shibuya", 1000 tUSD8, receiver = wallet 2)
- [ ] Split #5 (Flow C) already refunded — reuse for scene 6, or record a new one
- [ ] Hard refresh before recording (avoid stale cache incidents)
