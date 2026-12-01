import { Elysia } from "elysia";
import {
  API_FEE_PER_REQUEST,
  SPLIT_VAULT_ADDRESS,
  USD8_ADDRESS,
} from "@splitpay/shared";

/**
 * SplitPay API — x402 pay-per-use split payment infrastructure.
 *
 * TODO (Phase 2):
 * - Gate endpoints with x402 (HTTP 402 + facilitator payment, 0.01 tUSD8/request)
 * - POST /splits → call SplitVault.createSplit via viem
 * - GET /splits/:id → read from indexer store
 */
const app = new Elysia({ name: "splitpay-api" })
  .get("/health", () => ({
    status: "ok",
    service: "splitpay-api",
    chain: 44005,
    contracts: {
      splitVault: SPLIT_VAULT_ADDRESS,
      usd8: USD8_ADDRESS,
    },
    feePerRequest: API_FEE_PER_REQUEST.toString(),
    x402: { enabled: false }, // TODO: enable after facilitator endpoint confirmed
  }))
  .get("/splits/:id", ({ params: { id } }) => ({
    // TODO: read from indexer store
    placeholder: true,
    splitId: id,
  }))
  .post("/splits", () => {
    // TODO (Phase 2): validate body, x402 gate, call SplitVault.createSplit
    throw new Error("Not implemented — Phase 2");
  })
  .listen(process.env.PORT ?? 3001);

console.log(
  `🪙 SplitPay API running on http://localhost:${app.server?.port} (x402 gating: pending starter kit)`,
);

export type App = typeof app;
