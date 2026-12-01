# SplitPay — Monorepo Blueprint

> Target layout to scaffold. Folders map to free hosting tiers.

## Structure

```
splitpay/
├── apps/
│   ├── web/            # Next.js + wagmi + RainbowKit  → Vercel (root dir: apps/web)
│   ├── api/            # ElysiaJS (Bun), x402-gated    → Cloudflare Workers (wrangler.toml)
│   └── indexer/        # event listener + webhooks     → CF scheduled worker (cron) or Fly.io
├── packages/
│   ├── contracts/      # Foundry: SplitVault.sol + tests → deployed on-chain (no hosting)
│   ├── shared/         # chain constants, shared TS types (imported by api & web)
│   └── sdk/            # public client SDK (the sellable product)
├── turbo.json          # Turborepo pipelines
├── package.json        # bun workspaces
├── Dockerfile          # submission Docker image
├── docker-compose.yml  # one-command local run (api + web + local indexer)
└── docs/               # project documentation
```

## Deployment map (all free)

| Folder | Platform | Notes |
|---|---|---|
| apps/web | Vercel | Set Root Directory = `apps/web`; auto-deploy on push; free domain |
| apps/api | Cloudflare Workers | Elysia is Workers-compatible; 100k req/day free; no cold start (demo-safe) |
| apps/indexer | CF scheduled worker (cron trigger) or Fly.io | Poll SplitVault events every 1–5 min; Fly.io for long-running processes (card needed) |
| packages/contracts | — | Deploy to Aevum testnet; submit address + explorer link |
| packages/shared, sdk | — | Bundled into apps; source in repo only |
| Root Docker | Docker Hub (free public repo) | Fallback "packaged Docker image" submission requirement |

## Key configs

- `wrangler.toml` in apps/api & apps/indexer (Workers + cron triggers)
- `foundry.toml` in packages/contracts with Aevum chain config
- `vercel.json` optional in apps/web
- Shared viem chain definition for Aevum (chainId 44005) in packages/shared
