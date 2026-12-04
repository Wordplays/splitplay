import { describe, expect, test } from "bun:test";
import { aevumTestnet, API_FEE_PER_REQUEST } from "@splitpay/shared";

/**
 * API smoke tests — Elysia app wiring & shared config consumption.
 * TODO (Phase 2): full endpoint tests incl. x402 rejection flow.
 */
describe("api shared config", () => {
  test("targets Aevum testnet", () => {
    expect(aevumTestnet.id).toBe(44005);
  });

  test("fee per request is 0.01 tUSD8 (6 decimals)", () => {
    expect(API_FEE_PER_REQUEST).toBe(10_000n);
  });
});
