# SplitPay

> Split payment infrastructure as a pay-per-use API on QDay Aevum Testnet.
> Built for **Aevum Builder Challenge #1** — track: Decentralized Payments.

**Status:** 🚀 live on testnet — SplitVault deployed & verified on Aevum testnet, API + indexer + web deployed, SDK tested end-to-end.

## Live Demo (public URLs)

| Service | URL |
|---|---|
| **Web UI** | https://splitplay-two.vercel.app |
| **API** | https://splitpay-api.dhanidwiputra371.workers.dev |
| **API docs (Scalar, try-it-out)** | https://splitpay-api.dhanidwiputra371.workers.dev/openapi |
| **Indexer** | https://splitpay-indexer.dhanidwiputra371.workers.dev |

- Chain: QDay Aevum Testnet (id `44005`) · Explorer: https://explorer-test.qday.info
- SplitVault: `0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0` · tUSD8: `0x456569838f1d43009A91ebA4263147Afd7233483`
- API + Indexer run on Cloudflare Workers (indexer polls chain every minute); Web on Vercel.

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

## Architecture

```mermaid
flowchart LR
    subgraph Client
        W[Web UI<br/>Next.js :3000]
        A[AI Agent<br/>@splitpay/sdk]
    end
    subgraph Services
        API[API + Relayer<br/>Elysia :3001]
        IX[Indexer<br/>:3002]
    end
    subgraph Aevum Testnet 44005
        V[SplitVault<br/>escrow]
        T[tUSD8<br/>6-dec stablecoin]
    end

    W -->|HTTP| API
    A -->|HTTP + x402| API
    API -->|createSplit| V
    API -->|pay 0.01 tUSD8<br/>EIP-3009| T
    IX -->|poll events| V
    W -.->|read status| IX
```

**Flow:** one HTTP call `POST /splits` → API's relayer submits `SplitVault.createSplit` → participants pay their exact weighted share into escrow → `distribute` settles everyone → indexer feeds live stats to the UI. Agents pay 0.01 tUSD8 per API call via x402 (HTTP 402 + EIP-3009 signed payment, no API keys).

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

| Doc | What's inside |
|---|---|
| [PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) | Problem, solution, architecture, stack |
| [ROADMAP.md](docs/ROADMAP.md) | Execution plan, phases, evidence log |
| [DESIGN.md](docs/DESIGN.md) | Minimal Ink design system |
| [HACKATHON_REFERENCE.md](docs/HACKATHON_REFERENCE.md) | Challenge rules & judging criteria |

## License

MIT
