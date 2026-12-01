import { describe, expect, test } from "bun:test";
import { SplitPayClient, createSplitPayClient } from "./index";

describe("SplitPayClient", () => {
  test("factory returns client instance", () => {
    const client = createSplitPayClient({ apiUrl: "http://localhost:3001" });
    expect(client).toBeInstanceOf(SplitPayClient);
  });

  test("health() hits /health endpoint", async () => {
    let calledUrl = "";
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calledUrl = input.toString();
      return new Response(JSON.stringify({ status: "ok" }), {
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const client = createSplitPayClient({ apiUrl: "http://localhost:3001" });
      const res = await client.health();
      expect(calledUrl).toBe("http://localhost:3001/health");
      expect(res["status"]).toBe("ok");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("createSplit() throws helpful error on 402 (x402 pending Phase 5)", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(null, { status: 402 })) as unknown as typeof fetch;

    try {
      const client = createSplitPayClient({ apiUrl: "http://localhost:3001" });
      expect(
        client.createSplit({
          totalAmount: "100",
          participants: [
            { address: "0xabc0000000000000000000000000000000000001" as `0x${string}`, weightBps: 5000 },
            { address: "0xabc0000000000000000000000000000000000002" as `0x${string}`, weightBps: 5000 },
          ],
          expirySeconds: 86_400,
        }),
      ).rejects.toThrow("Payment required");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
