# SplitPay

> Split payment infrastructure as a pay-per-use API on QDay Aevum Testnet.
> Built for **Aevum Builder Challenge #1** — track: Decentralized Payments.

**Status:** 🚀 live on testnet — SplitVault deployed & verified on Aevum testnet, API + indexer + web deployed, SDK tested end-to-end.

## Live Demo

| Service | URL |
|---|---|
| **Web UI** | https://splitplay-two.vercel.app |

- Chain: QDay Aevum Testnet (id `44005`) · Explorer: https://explorer-test.qday.info
- SplitVault: `0x77C46A3824f0395317d390B5C7d798AC5BEB4ec3` (v2 — payers ≠ payees) · [verified source](https://explorer-test.qday.info/address/0x77C46A3824f0395317d390B5C7d798AC5BEB4ec3#code)
- tUSD8 (mock, open mint for testing): `0xc5F04ac39CD841B1eBC90Dc10E61665a0520062E`
- The REST API and chain indexer run server-side (Cloudflare Workers); endpoints are private and access is gated by API keys — not listed in this public repo.

## Quick Start (one command)

```bash
git clone https://github.com/Wordplays/splitplay.git
cd splitplay
./scripts/dev.sh
```

That's it. The script installs dependencies, creates `.env` files from examples, and starts **all services in one terminal** via Turborepo:

| Service | URL | What it does |
|---|---|---|
| **Web UI** | http://localhost:3000 | Split-bill demo app (create, pay, settle) |
| **API** | http://localhost:3001 | x402 pay-per-use split API + relayer |
| **Indexer** | http://localhost:3002 | Chain indexer → live stats & history |

Requirements: [Bun](https://bun.sh) ≥ 1.2 · (optional) [Foundry](https://getfoundry.sh) for contract work.

### Local-only mode (anvil, no testnet needed)

```bash
./scripts/dev.sh --anvil    # local chain on :8545, chain-id 44005
# then in another terminal:
cd packages/contracts && forge script script/DeployMock.s.sol --broadcast
```

**Flow:** one HTTP call `POST /splits` → API's relayer submits `SplitVault.createSplit` → participants pay their exact weighted share into escrow → `distribute` settles everyone → indexer feeds live stats to the UI.

## Contracts (Aevum testnet, chain 44005)

| Contract | Address |
|---|---|
| **SplitVault** | [`0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0`](https://explorer-test.qday.info/address/0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0) · [verified source](https://explorer-test.qday.info/address/0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0#code) |
| **tUSD8** (official) | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |

Deploy tx: [`0x91567322a73da0b56d0c123e8da24e40f284e5db068bd409f4e7213fd6a2d62a`](https://explorer-test.qday.info/tx/0x91567322a73da0b56d0c123e8da24e40f284e5db068bd409f4e7213fd6a2d62a)

Example `SplitCreated` tx: [`0xc4e40bef9e378acb973222e82053cbdf85b1f077988dccf6655c52c3aace79b6`](https://explorer-test.qday.info/tx/0xc4e40bef9e378acb973222e82053cbdf85b1f077988dccf6655c52c3aace79b6)

## Workspaces

| Path | Package | Description |
|---|---|---|
| `packages/contracts` | — | SplitVault.sol (Foundry, 25 tests) |
| `packages/shared` | `@splitpay/shared` | Chain defs, addresses, types |
| `packages/sdk` | `@splitpay/sdk` | Agent client: x402 + session wallets ([docs](packages/sdk/README.md)) |
| `apps/api` | — | Elysia API + relayer (x402-gated) |
| `apps/indexer` | — | Event indexer + stats |
| `apps/web` | — | Next.js 15 demo UI (Minimal Ink design) |

## Development

```bash
bun run dev         # all services, hot reload
bun run test        # all workspace tests (turbo)
bun run typecheck   # all workspaces
bun run build       # production builds

# Contracts only:
cd packages/contracts
forge test                          # 25 tests
forge script script/Deploy.s.sol --rpc-url aevum --broadcast  # real deploy
```

### Environment

Each app has `.env.example` with the real testnet addresses baked in — `./scripts/dev.sh` copies them automatically. Reference:

| App | Variables |
|---|---|
| API | `PORT`, `AEVUM_RPC_URL`, `SPLIT_VAULT_ADDRESS`, `USD8_ADDRESS`, `RELAYER_PRIVATE_KEY`, `X402_ENABLED` |
| Indexer | `AEVUM_RPC_URL`, `SPLIT_VAULT_ADDRESS`, `POLL_INTERVAL_MS`, `WEBHOOK_SECRET` |
| Web | `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_SPLIT_VAULT_ADDRESS`, `NEXT_PUBLIC_USD8_ADDRESS`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_INDEXER_URL` |

⚠️ Never commit `.env` files. `RELAYER_PRIVATE_KEY` must be a dedicated hot wallet with limited funds.

## Documentation

Project docs (design system, roadmap, challenge reference, video prompts) live in
`/docs` — kept out of the public repo. See the web app itself for the product experience.

## License

MIT
