import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import {
  getLastProcessedBlock,
  getStore,
  hydrate,
  pollOnce,
  refreshDerivedStatus,
  setKvNamespace,
  stats,
  VAULT_ADDR,
} from "./poller";

/**
 * SplitPay Indexer — read API over the event store.
 * `bun run dev` starts polling loop + HTTP server on :3002.
 *
 * Endpoints:
 *   GET /stats           — aggregate (landing page live strip)
 *   GET /splits          — all indexed splits
 *   GET /splits/:id      — one split with full deposit/distribution/refund trail
 *   POST /poll           — force a poll cycle (debug/ops)
 */

const INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS ?? 60_000);

/** Workers env shape: KV binding comes from wrangler.toml. */
interface Env {
  STATE?: { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> };
}

async function pollLoop() {
  try {
    await hydrate();
    const r = await pollOnce();
    refreshDerivedStatus();
    if (r.events > 0) console.log(`[indexer] ${r.events} events (blocks ${r.fromBlock}–${r.toBlock})`);
  } catch (err) {
    console.error("[indexer] poll failed:", err instanceof Error ? err.message : err);
  }
}

const app = new Elysia({ name: "splitpay-indexer", aot: false })
  // CORS: web app (:3000) reads /stats + /splits cross-origin. Without these
  // headers the browser blocks the fetch and getJson silently falls back to [].
  .use(cors({
    origin: process.env.CORS_ORIGIN ?? true,
    methods: ["GET", "POST", "OPTIONS"],
  }))
  .get("/stats", () => ({ ...stats(), lastProcessedBlock: getLastProcessedBlock() }))
  .get("/splits", () => [...getStore().values()])
  .get("/splits/:id", ({ params: { id }, set }) => {
    const rec = getStore().get(id);
    if (!rec) {
      set.status = 404;
      return { error: "Split not indexed (yet)" };
    }
    return rec;
  })
  .post("/poll", async ({ set }) => {
    const r = await pollOnce();
    refreshDerivedStatus();
    set.status = 200;
    return r;
  });

// Local dev: bind a port with Bun. On Cloudflare Workers there is no port to
// bind — the default export fetch handler serves requests instead.
const isWorkers = typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";
if (!isWorkers) {
  app.listen(process.env.PORT ?? 3002);
  console.log(
    `📡 SplitPay Indexer on http://localhost:${app.server?.port} · vault ${VAULT_ADDR} · poll every ${INTERVAL_MS / 1000}s`,
  );
  await pollLoop();
  setInterval(pollLoop, INTERVAL_MS);
}

export type App = typeof app;

// Cloudflare Workers entrypoint: fetch → Elysia app (with KV hydration),
// cron → hydrate + pollOnce + persist.
export default {
  async fetch(req: Request, env: Env) {
    setKvNamespace(env.STATE ?? null);
    await hydrate();
    return app.fetch(req);
  },
  async scheduled(_event: unknown, env: Env) {
    setKvNamespace(env.STATE ?? null);
    try {
      await hydrate();
      const r = await pollOnce();
      refreshDerivedStatus();
      if (r.events > 0) console.log(`[indexer] cron: ${r.events} events (blocks ${r.fromBlock}–${r.toBlock})`);
    } catch (err) {
      console.error("[indexer] cron poll failed:", err instanceof Error ? err.message : err);
    }
  },
};
