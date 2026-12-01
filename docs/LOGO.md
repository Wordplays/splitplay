# SplitPay — Logo & Brand Identity Document

> Specification for generating the SplitPay logo (wordmark, icon, favicon, og-image).
> Written so any logo generator (AI image model, SVG designer, or human) can produce consistent results.

---

## 1. Brand Essence

**Name:** SplitPay
**Tagline:** "One payment. Split on-chain."
**One-line story:** An API that splits one tUSD8 payment across many recipients on-chain, paid per request — built for agents and developers on QDay.

**Brand personality:** trustworthy fintech · precise · modern · agent-native. Think "Stripe for splits" — not memecoin hype.

## 2. Concept Direction

**Primary concept: "The split node."**

One payment enters a point and cleanly divides into branches — a **forking path / branching node** motif. It reads as: a payment splitting, a network of recipients, and (bonus) a subtle nod to agents (nodes in a graph).

Visual metaphor options ranked:
1. ⭐ **Forked payment flow:** a single line enters from the left, splits into 2–3 branches to the right, with a coin/dot terminal on each branch. Clean, geometric, instantly readable.
2. **Percent node:** a circle containing a flowing split (the "%" as two dots and a splitting line) — abstract, but risks reading as a discount app.
3. **Split square:** a rounded square divided by a diagonal flow line into unequal halves — minimal, app-icon friendly.

**Avoid:** literal scissors, pizza/bill clichés, generic coin-with-letter, blockchain hexagons with circuit lines (overused in crypto branding).

## 3. Color Specification

Use the exact palette from `DESIGN.md` so logo and UI feel like one product:

| Role | Color | Hex |
|---|---|---|
| Primary (brand) | Teal | `#00E5C7` |
| Secondary | Violet | `#7C6CFF` |
| Dark background | Ink | `#0B0F14` |
| Surface | Slate | `#131A22` |
| Text on dark | White | `#FFFFFF` |

Rules:
- **Dark version (default):** ink background, teal primary mark, white wordmark. Violet may be a gradient accent (teal→violet) inside the mark only — never on the wordmark.
- **Light version:** white background, mark in teal `#00E5C7`, wordmark in ink `#0B0F14`.
- **Mono version:** all-white or all-ink silhouette for single-color contexts (watermarks, receipts).
- Max 2 colors in the mark; gradient allowed only teal→violet, 90° angle, subtle.

## 4. Deliverables Checklist

| File | Contents | Size/Format |
|---|---|---|
| `logo-mark.svg` | Icon only (the split-node symbol) | vector, square canvas |
| `logo-horizontal.svg` | Mark + wordmark, horizontal lockup | vector |
| `logo-stacked.svg` | Mark above wordmark | vector |
| `logo-mark-dark.png` | Icon on ink background | 512×512, 1024×1024 |
| `logo-mark-light.png` | Icon on white | 512×512, 1024×1024 |
| `favicon.ico` / `icon-192.png` / `icon-512.png` | Icon simplified for tiny sizes | PWA set |
| `og-image.png` | 1200×630: dark bg, horizontal lockup, tagline, "Aevum Testnet" chain badge | PNG |
| `wordmark.svg` | "SplitPay" text lockup alone | vector |

Favicon rule: at 16–32px the mark must survive as a simple shape — test the forked-line symbol at small size; if it blurs, use a rounded-square tile with the split mark knocked out.

## 5. Wordmark / Typography

- Typeface: **Inter SemiBold** (matches UI); alternative: Manrope SemiBold
- Styling: "Split" in white/ink + "Pay" in teal — OR single-color wordmark with the icon carrying the accent. Choose one and stay consistent; recommended: **"Split" white + "Pay" teal** on dark.
- Case: `SplitPay` (camelCase, capital S and P) — never `splitpay` or `SPLITPAY` except for the mono watermark version.
- Letter spacing: slightly tight (-1%); no outlines, no shadows, no 3D effects.

## 6. Geometric Construction Notes (for SVG generation)

- Canvas: square, 24×24 grid, 2px stroke system
- The fork: one entry line (2px, round cap) at mid-left → splits at a node point (2px dot at center) into three exit lines angled at roughly -25°, 0°, +25° toward the right edge, each ending in a filled dot (coin)
- Alternatively filled-style: triangular fan of 3 filled circles of slightly decreasing size (largest = primary recipient) radiating from a source dot — filled shapes read better at favicon size
- Clearance: keep ≥ 10% padding on all sides; mark must sit comfortably in a rounded-square app tile

## 7. Usage Rules (Do / Don't)

✅ Do:
- Place on ink `#0B0F14` for dark contexts; clear space = height of the coin dot × 2
- Use the mono silhouette when the background is busy or colored
- Pair with the chain badge ("Aevum Testnet · Chain 44005") in demo/screenshots

🚫 Don't:
- Don't rotate, skew, or add drop shadows/glow to the mark
- Don't recolor outside the palette (no red/blue/green variants)
- Don't put the gradient on the wordmark
- Don't stretch lockups; scale proportionally
- Don't combine with other crypto logos in lockups

## 8. Prompt Seeds for AI Generation (optional shortcuts)

For an image-model generator, use these as base prompts and enforce the palette:

> **Dark icon:** "Minimal geometric logo icon for a fintech payment-splitting API: a single line entering from the left forking into three branches ending in dots, like a payment splitting on a network. Flat vector style, 2px rounded strokes, teal (#00E5C7) on very dark ink background (#0B0F14), subtle teal-to-violet gradient accent, no text, no scissors, no coins with letters, clean, modern, centered, app icon."

> **Horizontal lockup:** "Same split-fork icon at left, wordmark 'SplitPay' to the right in Inter SemiBold, 'Split' in white and 'Pay' in teal, dark background, flat modern fintech branding, generous spacing."

> **Favicon:** "Ultra-simple filled version of the split-fork symbol, three dots fanning from one source dot, teal on dark rounded square tile, extremely minimal, readable at 16px."

## 9. Acceptance Criteria

- [ ] Mark reads as "one payment splitting" within 1 second
- [ ] Recognizable at 16×16 (favicon) and 512×512 (app tile)
- [ ] Uses only palette colors; gradient subtle if present
- [ ] Works on dark (default), light, and mono contexts
- [ ] No clichéd crypto/scissors/pizza elements
- [ ] Matches DESIGN.md visual language (dark fintech, teal/violet, Inter)
