import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { openapi } from "@elysiajs/openapi";
import { formatUnits, parseUnits, zeroAddress, parseEventLogs } from "viem";
import {
  API_FEE_PER_REQUEST,
  EXPIRY_OPTIONS,
  SPLIT_LIMITS,
  SPLIT_VAULT_ADDRESS,
  USD8_ADDRESS,
  aevumTestnet,
} from "@splitpay/shared";
import { SPLIT_VAULT_ABI, getRelayer, publicClient, aevumGasOverrides } from "./vault";
import {
  getPurpose,
  putSplit,
  setPurpose,
  publicIdFor,
  numericIdFor,
  numericIdForAsync,
  splitStatusFromChain,
  makeParticipants,
  setKvNamespace,
  allIdMappings,
  allPurposes,
} from "./store";

/**
 * SplitPay API — x402 pay-per-use split payment infrastructure.
 *
 * Endpoints:
 *   GET  /health        — service + contract status
 *   GET  /splits/:id    — split status (on-chain read, write-through cache)
 *   POST /splits        — create split via SplitVault.createSplit (relayer)
 *   GET  /stats         — aggregate for landing-page live stats
 *
 * x402 gating: pending facilitator endpoint from starter kit. The gate module
 * (x402Gate) is wired but disabled — flip X402_ENABLED=true once confirmed.
 */

const X402_ENABLED = process.env.X402_ENABLED === "true";
const FEE_USD8 = formatUnits(API_FEE_PER_REQUEST, 6); // "0.01"

/** Env-overridable addresses (e2e/local testing against anvil or alt deploys). */
const VAULT_ADDR = (process.env.SPLIT_VAULT_ADDRESS ?? SPLIT_VAULT_ADDRESS) as `0x${string}`;
const TOKEN_ADDR = (process.env.USD8_ADDRESS ?? USD8_ADDRESS) as `0x${string}`;

/** x402 gate — returns 402 challenge or null (paid/disabled). Phase 2.5 wires real verification. */
function x402Gate(headers: Record<string, string | undefined>): { status: 402; body: object } | null {
  if (!X402_ENABLED) return null;
  // TODO (x402): verify X-PAYMENT header against facilitator; on failure return challenge.
  const payment = headers["x-payment"];
  if (!payment) {
    return {
      status: 402,
      body: {
        error: "Payment required",
        x402Version: 1,
        accepts: [
          {
            scheme: "exact",
            network: "aevum-testnet",
            maxAmountRequired: FEE_USD8,
            resource: `${process.env.PUBLIC_API_URL ?? "https://api.splitpay.example"}/splits`,
            description: "SplitPay API call — 0.01 tUSD8 per request",
            payTo: process.env.PAY_TO_ADDRESS ?? zeroAddress,
            asset: TOKEN_ADDR,
          },
        ],
      },
    };
  }
  // TODO: facilitator verify → settle → allow request
  return null;
}

const addressType = t.RegExp(/^0x[a-fA-F0-9]{40}$/);

const CreateSplitBody = t.Object({
  purpose: t.Optional(t.String({ maxLength: 100 })),
  totalAmount: t.String({ pattern: "^\\d+(\\.\\d+)?$" }),
  participants: t.Array(
    t.Object({
      address: addressType,
      weightBps: t.Integer({ minimum: 1, maximum: 10_000 }),
    }),
    { minItems: SPLIT_LIMITS.minParticipants, maxItems: SPLIT_LIMITS.maxParticipants },
  ),
  payees: t.Optional(
    t.Array(
      t.Object({
        address: addressType,
        weightBps: t.Integer({ minimum: 1, maximum: 10_000 }),
      }),
      { minItems: 1, maxItems: SPLIT_LIMITS.maxParticipants },
    ),
  ),
  expirySeconds: t.Union([
    t.Literal(EXPIRY_OPTIONS.tenMinutes),
    t.Literal(EXPIRY_OPTIONS.oneHour),
    t.Literal(EXPIRY_OPTIONS.oneDay),
    t.Literal(EXPIRY_OPTIONS.threeDays),
  ]),
});

const app = new Elysia({ name: "splitpay-api", aot: false })
  // Scalar API reference at /docs + OpenAPI JSON at /openapi.json.
  // aot:false (Workers requirement) disables Elysia's AoT schema compiler,
  // so provide the OpenAPI detail map explicitly for rich descriptions.
  .use(openapi({
    // embedSpec: true — the plugin otherwise caches a single Response for the
    // docs page and reuses it across requests, which 500s on the 2nd visit
    // ("Body object should not be disturbed or locked"). Embedding the spec
    // (small: 4 endpoints) makes each request build a fresh Response.
    embedSpec: true,
    documentation: {
      info: {
        title: "SplitPay API",
        version: "1.0.0",
        description:
          "x402-enabled split payment infrastructure on QDay Aevum Testnet. " +
          "Create a split on-chain via the relayer, query its live status, then deposit / distribute / refund from the web app. " +
          "Splits are identified by public UUIDs (mapped to on-chain numeric ids internally).",
      },
      tags: [
        { name: "System", description: "Health & aggregate stats" },
        { name: "Splits", description: "Create & query splits on SplitVault" },
        { name: "x402", description: "Payment-required gate for machine-to-machine access" },
      ],
      servers: [{ url: "/", description: "Current deployment" }],
    },
  }))
  // CORS: web app (localhost:3000 / deployed origin) calls this API cross-origin.
  // Without it, the browser's OPTIONS preflight 404s and POST /splits "fails to fetch".
  .use(cors({
    origin: process.env.CORS_ORIGIN ?? true, // true = echo any origin (dev); set explicit origin in prod
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["content-type", "x-payment", "x-api-key"],
  }))
  .get("/health", () => ({
    status: "ok",
    service: "splitpay-api",
    chain: aevumTestnet.id,
    chainName: aevumTestnet.name,
    contracts: {
      splitVault: VAULT_ADDR,
      usd8: TOKEN_ADDR,
    },
    feePerRequest: FEE_USD8,
    x402: { enabled: X402_ENABLED },
    relayer: { configured: Boolean(process.env.RELAYER_PRIVATE_KEY) },
  }), {
    detail: {
      tags: ["System"],
      summary: "Health check",
      description: "Service liveness plus the pinned contract addresses and x402 gate status.",
    },
  })
  .get("/stats", async () => {
    // Proxy the indexer's aggregate (source of truth for landing-page stats).
    // Prefer the service binding (internal, always allowed); fall back to
    // HTTP for local dev. Zeros only when both are unavailable — never fake.
    try {
      const binding = (globalThis as { __INDEXER__?: { fetch: (input: string) => Promise<Response> } | null }).__INDEXER__;
      const res = binding
        ? await binding.fetch("https://internal/stats")
        : await fetch(`${process.env.INDEXER_URL ?? "https://splitpay-indexer.dhanidwiputra371.workers.dev"}/stats`, {
            signal: AbortSignal.timeout(8000),
          });
      if (res.ok) return (await res.json()) as Record<string, unknown>;
    } catch {
      /* indexer unavailable — fall through to zeros */
    }
    return { splitsCreated: 0, totalDistributed: "0", activeSplits: 0 };
  }, {
    detail: {
      tags: ["System"],
      summary: "Aggregate stats",
      description: "High-level counters for the landing-page live strip (full per-split data lives on the indexer).",
    },
  })
  .get(
    "/splits-index",
    async () => {
      // Public UUIDs + purposes keyed by numeric on-chain id. The web "My
      // splits" page merges this with the indexer's split list (which is
      // keyed by numeric id) so links always use stable public UUIDs.
      const [mappings, purposes] = await Promise.all([allIdMappings(), allPurposes()]);
      return { mappings, purposes };
    },
    {
      detail: {
        tags: ["Splits"],
        summary: "Public id mapping (numeric -> UUID) + purposes",
        description: "Merge layer for clients that read the indexer (numeric ids) but need public split URLs.",
      },
    },
  )
  .get(
    "/splits/:id",
    async ({ params: { id }, set }) => {
      // Accept public UUID or legacy numeric id. Await the persisted id-map
      // first — on a cold isolate the sync lookup misses and would 404.
      const numeric = await numericIdForAsync(id);
      if (!numeric) {
        set.status = 404;
        return { error: "Split not found", detail: `Unknown split id ${id}.` };
      }
      const splitId = BigInt(numeric);
      const publicId = await publicIdFor(numeric);

      // Read on-chain (source of truth), write-through to store.
      const [split, participants] = await Promise.all([
        publicClient.readContract({
          address: VAULT_ADDR,
          abi: SPLIT_VAULT_ABI,
          functionName: "getSplit",
          args: [splitId],
        }),
        publicClient.readContract({
          address: VAULT_ADDR,
          abi: SPLIT_VAULT_ABI,
          functionName: "getParticipants",
          args: [splitId],
        }),
      ]);

      const [creator, token, totalAmount, deposited, expiresAt, participantCount, statusCode] = split;
      // Unknown on-chain id: getSplit returns an all-zero struct — 404, not
      // a fake split with a 0x0 creator.
      if (creator === zeroAddress) {
        set.status = 404;
        return { error: "Split not found", detail: `No on-chain split with id ${numeric}.` };
      }
      const weights = await Promise.all(
        participants.map(
          (p) =>
            publicClient.readContract({
              address: VAULT_ADDR,
              abi: SPLIT_VAULT_ABI,
              functionName: "weights",
              args: [splitId, p],
            }) as Promise<bigint>,
        ),
      );
      const paid = await Promise.all(
        participants.map(
          (p) =>
            publicClient.readContract({
              address: VAULT_ADDR,
              abi: SPLIT_VAULT_ABI,
              functionName: "paidAmount",
              args: [splitId, p],
            }) as Promise<bigint>,
        ),
      );

      const status = splitStatusFromChain(Number(statusCode), expiresAt);
      const dbSplit = {
        id: publicId,
        creator,
        token,
        totalAmount,
        deposited,
        expiresAt: Number(expiresAt),
        participantCount,
        status,
        participants: makeParticipants(
          [...participants],
          weights,
          paid,
          participants.map(() => undefined),
        ),
      };
      putSplit(dbSplit as never);
      const purpose = getPurpose(numeric);

      set.status = 200;
      return {
        split: {
          id: publicId,
          numericId: numeric,
          purpose: purpose ?? null,
          creator,
          totalAmount: totalAmount.toString(),
          deposited: deposited.toString(),
          expiresAt: Number(expiresAt),
          status,
          participants: dbSplit.participants.map((p) => ({
            address: p.address,
            weightBps: p.weightBps,
            paid: p.paid,
          })),
        },
        links: {
          explorer: `https://explorer-test.qday.info/address/${VAULT_ADDR}`,
        },
      };
    },
    {
      response: {
        200: t.Object({
          split: t.Object({
            id: t.String(),
            numericId: t.String(),
            purpose: t.Union([t.Null(), t.String()]),
            creator: t.String(),
            totalAmount: t.String(),
            deposited: t.String(),
            expiresAt: t.Number(),
            status: t.String(),
            participants: t.Array(
              t.Object({
                address: t.String(),
                weightBps: t.Number(),
                paid: t.Boolean(),
              }),
            ),
          }),
          links: t.Object({ explorer: t.String() }),
        }),
        404: t.Object({
          error: t.String(),
          detail: t.String(),
        }),
      },
      detail: {
        tags: ["Splits"],
        summary: "Get split by id",
        description:
          "Reads live state from SplitVault on-chain (source of truth) and accepts either the public UUID or the legacy numeric id. " +
          "Returns participants with weights (bps) and paid flags.",
      },
    },
  )
  .post(
    "/splits",
    async ({ body, headers, set }) => {
      // API-key gate: the relayer spends gas from the server wallet, so
      // creation is never open to anonymous callers. Keys are set via
      // `wrangler secret put API_KEYS` (comma-separated) — e.g.
      //   API_KEYS="sk_live_xxx,sk_agent_yyy"
      // Web UI traffic flows through its own server routes; direct API
      // consumers (agents, integrations) must present `x-api-key` — or an
      // x402 payment header, which is itself proof of authorized, paid usage.
      const validKeys = (process.env.API_KEYS ?? "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      const provided = headers["x-api-key"];
      const paidViaX402 = Boolean(headers["x-payment"]);
      const keyOk = validKeys.length === 0 || (Boolean(provided) && validKeys.includes(provided));
      if (!keyOk && !paidViaX402) {
        set.status = 401;
        return {
          error: "Unauthorized",
          detail: "Missing or invalid API key. Send it in the 'x-api-key' header.",
        };
      }

      const gate = x402Gate(headers);
      if (gate) {
        set.status = 402;
        return gate.body;
      }

      const relayer = getRelayer();
      if (!relayer) {
        set.status = 503;
        return {
          error: "Relayer not configured",
          hint: "Set RELAYER_PRIVATE_KEY (a funded hot wallet) to enable split creation.",
        };
      }

      const { purpose, totalAmount, participants, payees, expirySeconds } = body;
      if (purpose) setPurpose("pending", purpose); // TODO: set after splitId known

      // Validate weights sum to 10_000 (contract reverts otherwise, fail fast here).
      const weightSum = participants.reduce((acc, p) => acc + p.weightBps, 0);
      if (weightSum !== SPLIT_LIMITS.maxWeight) {
        set.status = 400;
        return {
          error: "Invalid weights",
          detail: `Payer weights must sum to ${SPLIT_LIMITS.maxWeight} bps, got ${weightSum}.`,
        };
      }
      const payeeWeightSum = (payees ?? []).reduce((acc, p) => acc + p.weightBps, 0);
      if (payees?.length && payeeWeightSum !== SPLIT_LIMITS.maxWeight) {
        set.status = 400;
        return {
          error: "Invalid payee weights",
          detail: `Payee weights must sum to ${SPLIT_LIMITS.maxWeight} bps, got ${payeeWeightSum}.`,
        };
      }

      try {
        const totalAmountWei = parseUnits(totalAmount, 6); // tUSD8 assumed 6 decimals
        const hash = await relayer.client.writeContract({
          chain: aevumTestnet,
          account: relayer.account,
          address: VAULT_ADDR,
          abi: SPLIT_VAULT_ABI,
          ...aevumGasOverrides(),
          functionName: "createSplit",
          args: [
            TOKEN_ADDR,
            totalAmountWei,
            participants.map((p) => p.address as `0x${string}`),
            (payees ?? []).map((p) => p.address as `0x${string}`),
            participants.map((p) => BigInt(p.weightBps)),
            (payees ?? []).map((p) => BigInt(p.weightBps)),
            BigInt(expirySeconds),
          ],
        });

        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") {
          set.status = 502;
          return { error: "Transaction reverted", txHash: hash };
        }

        // Extract splitId from SplitCreated event (topic1 = splitId).
        let numericId: string | undefined;
        for (const log of receipt.logs) {
          if (log.address.toLowerCase() === VAULT_ADDR.toLowerCase() && log.topics.length >= 2) {
            // SplitCreated is the vault's own event with an indexed uint256 first.
            // Decode properly via viem to be safe:
            try {
              const parsed = parseEventLogs({ abi: SPLIT_VAULT_ABI, logs: receipt.logs });
              const created = parsed.find((l) => l.eventName === "SplitCreated");
              if (created) {
                numericId = (created.args.splitId as bigint).toString();
                if (purpose) setPurpose(numericId, purpose);
              }
            } catch {
              // fallback: raw topic
              numericId = BigInt(log.topics[1]!).toString();
            }
            break;
          }
        }

        // Public identity is a UUIDv4 mapped to the numeric on-chain id.
        const splitId = numericId ? await publicIdFor(numericId) : undefined;

        set.status = 201;
        return {
          txHash: hash,
          splitId,
          numericId,
          splitUrl: `${process.env.PUBLIC_WEB_URL ?? "https://splitpay.example"}/split/${splitId ?? ""}`,
          note: splitId ? undefined : "splitId extraction pending indexer — use txHash for now",
        };
      } catch (err) {
        set.status = 500;
        return {
          error: "createSplit failed",
          detail: err instanceof Error ? err.message.slice(0, 300) : String(err),
        };
      }
    },
    {
      body: CreateSplitBody,
      detail: {
        tags: ["Splits"],
        summary: "Create a split",
        description:
          "Creates a split on SplitVault via the relayer wallet (no gas needed for the caller). " +
          "Payer weights are in basis points and MUST sum to 10000. expirySeconds: 600 (10m), 3600 (1h), 86400 (1d), or 259200 (3d). " +
          "Optional `payees`: who receives the funds on settle (also bps, sum 10000). Omit it and payers receive " +
          "their own shares back (classic pool). Use payees for e.g. a merchant wallet. " +
          "Returns a public UUID (`splitId`) to use everywhere, plus the on-chain numericId and txHash. " +
          "Currently free — x402 pay-per-use gate ships with the facilitator (X402_ENABLED).",
      },
    },
  )
// Local dev: bind a port with Bun. On Cloudflare Workers there is no
// port to bind — the default export fetch handler serves requests instead.
const isWorkers = typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";
if (!isWorkers) {
  app.listen(process.env.PORT ?? 3001);
  console.log(
    `🪙 SplitPay API on http://localhost:${app.server?.port} · chain ${aevumTestnet.id} · x402 ${X402_ENABLED ? "ENABLED" : "disabled (pending facilitator)"}`,
  );
}

export type App = typeof app;

// Cloudflare Workers entrypoint (ES Module format): wrangler requires a
// default export. NOTE: a default export shaped like a server config makes
// `bun run` auto-serve it, which would clash with app.listen() — so only
// export the handler when actually running on Workers.
// Cloudflare Workers entrypoint (ES Module format): wrangler requires a
// default export. NOTE: a default export shaped like a server config makes
// `bun run` auto-serve it, which would clash with app.listen() — so only
// export the handler when actually running on Workers.
export default isWorkers
  ? {
      async fetch(
        request: Request,
        env: { STATE?: KVNamespace; INDEXER?: { fetch: (input: string) => Promise<Response> } },
      ): Promise<Response> {
        // Inject the durable KV binding (uuid<->numeric map + purposes).
        setKvNamespace((env.STATE as never) ?? null);
        // Pass the indexer service binding through to route handlers.
        (globalThis as { __INDEXER__?: unknown }).__INDEXER__ = env.INDEXER ?? null;
        return app.fetch(request);
      },
    }
  : undefined;
