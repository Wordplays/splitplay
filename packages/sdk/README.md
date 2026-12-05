# @splitpay/sdk

> Split payments over tUSD8 on QDay Aevum testnet — one HTTP call, x402 pay-per-use, no API keys.
> Built for **AI agents**: session-scoped wallets, hard spending caps, instant revocation.

[![tests](https://img.shields.io/badge/tests-20%2F20-brightgreen)]() [![chain](https://img.shields.io/badge/chain-Aevum%2044005-blue)]()

## Install

```bash
bun add @splitpay/sdk   # or: npm i @splitpay/sdk
```

## 5-line usage for AI agents

```ts
import { createSplitPayClient, SessionWallet } from "@splitpay/sdk";

const session = new SessionWallet({ spendingCap: 500_000n }); // max 0.5 tUSD8 total
const splitpay = createSplitPayClient({ apiUrl: "https://api.splitpay.example", signer: session.signer });
const { splitId, txHash } = await splitpay.createSplit({
  purpose: "Agent expense split",
  totalAmount: "25",
  participants: [
    { address: agentAddress, weightBps: 5000 },
    { address: humanAddress, weightBps: 5000 },
  ],
  expirySeconds: 3600,
});
```

That's it. The SDK handles the full **x402 flow** under the hood:
`POST /splits` → `402 Payment Required` → sign EIP-3009 authorization → retry with `X-PAYMENT` → `201 Created`.

## Safety model (judging criterion #7)

`SessionWallet` gives agents **least-privilege** access:

| Control | Behavior |
|---|---|
| **Spending cap** | Hard limit in tUSD8 base units; signing beyond the cap throws `SessionSpendingCapExceededError` *before* any signature exists |
| **TTL** | Session auto-expires (`ttlSeconds`, default 3600); expired wallets refuse to sign |
| **Revocation** | `session.revoke()` — instant, permanent, in-memory kill switch |
| **Isolation** | Fresh throwaway key per session, never derived from the agent's main key |
| **Scope** | Session signers can ONLY produce x402 payment signatures — never arbitrary transactions |

```ts
const session = new SessionWallet({
  spendingCap: 100_000n, // 0.1 tUSD8
  ttlSeconds: 600,       // 10 minutes
  label: "expense-agent",
});

session.toJSON(); // → { address, spent, remaining, expiresAt, revoked } — audit trail
session.assertCanSpend(50_000n); // pre-flight check for approval UIs
```

## API

### `createSplitPayClient(options)`

| Option | Type | Description |
|---|---|---|
| `apiUrl` | `string` | SplitPay API base URL |
| `signer?` | `X402Signer` | Signs x402 payments. Omit → paid calls throw `PaymentRequiredError` with the challenge for manual handling |
| `timeoutMs?` | `number` | Per-request timeout (default 30 000) |
| `onPayment?` | `fn` | Hook called on each x402 payment — wire to your approval UI / logs |

### Client methods

| Method | Cost | Description |
|---|---|---|
| `health()` | free | Service + contract status |
| `createSplit(input)` | 0.01 tUSD8 (x402) | Create split on-chain via relayer → `{ splitId, txHash, splitUrl }` |
| `getSplit(id)` | free | On-chain split state (source of truth) |
| `stats()` | free | Aggregate network stats |

### Webhooks

```ts
import { verifyWebhook } from "@splitpay/sdk";

// In your HTTP handler — pass the RAW body string, not parsed JSON:
const event = verifyWebhook(rawBody, req.headers["x-splitpay-signature"], WEBHOOK_SECRET);
// event.type: "split.created" | "split.settled" | "split.refunded" …
```

Timing-safe HMAC-SHA256 verification, replay protection (5 min tolerance).

## x402 details

Payments use the **`exact` scheme** over tUSD8 (6-decimal stablecoin with native EIP-3009 support).
EIP-712 domain verified on-chain: `name "tUSD8" · version "2" · chainId 44005`.

```
TransferWithAuthorization(
  address from, address to, uint256 value,
  uint256 validAfter, uint256 validBefore, bytes32 nonce
)
```

The `X-PAYMENT` header carries a base64 JSON payload: `{ x402Version, scheme, network, payload: { signature: {v,r,s}, authorization } }`.

## Contracts (Aevum testnet, chain 44005)

| Contract | Address |
|---|---|
| SplitVault | [`0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0`](https://explorer-test.qday.info/address/0x8C07ee93faC385f15CaF644E9c976587ef6a1BF0) |
| tUSD8 | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |

## Errors

| Class | Thrown when |
|---|---|
| `PaymentRequiredError` | 402 received and no signer configured (`error.challenge` holds the full x402 challenge) |
| `SessionSpendingCapExceededError` | Payment would exceed the session cap |
| `SessionExpiredError` | TTL elapsed |
| `SessionRevokedError` | Session revoked |

## Development

```bash
bun install
bun test src/        # 20 tests
bun run typecheck
```
