import { describe, expect, test } from "bun:test";
import { getStore, processLogForTest, refreshDerivedStatus, stats } from "./poller";

describe("poller store logic", () => {
  test("processLog builds SplitCreated record", () => {
    // Direct store manipulation via exported test helper
    processLogForTest({
      eventName: "SplitCreated",
      transactionHash: "0xabc",
      args: {
        splitId: 1n,
        creator: "0xAAA",
        token: "0xTTT",
        totalAmount: 100_000_000n,
        expiresAt: 9999999999n,
        participantCount: 2n,
      },
    } as never);

    const rec = getStore().get("1");
    expect(rec).toBeDefined();
    expect(rec!.creator).toBe("0xaaa"); // normalized lowercase
    expect(rec!.totalAmount).toBe("100000000");
    expect(rec!.status).toBe("waiting");
    expect(rec!.deposits).toHaveLength(0);
  });

  test("Deposited accumulates and links tx", () => {
    processLogForTest({
      eventName: "Deposited",
      transactionHash: "0xdef",
      args: { splitId: 1n, payer: "0xAAA", amount: 50_000_000n },
    } as never);

    const rec = getStore().get("1")!;
    expect(rec.deposits).toHaveLength(1);
    expect(rec.deposits[0]!.txUrl).toContain("0xdef");
    expect(rec.deposited).toBe("50000000");
  });

  test("SplitSettled flips status, stats count it", () => {
    processLogForTest({
      eventName: "Deposited",
      transactionHash: "0xdef2",
      args: { splitId: 1n, payer: "0xBBB", amount: 50_000_000n },
    } as never);
    processLogForTest({
      eventName: "SplitSettled",
      transactionHash: "0xfff",
      args: { splitId: 1n, totalDistributed: 100_000_000n },
    } as never);

    expect(getStore().get("1")!.status).toBe("settled");
    const s = stats();
    expect(s.splitsCreated).toBe(1);
    expect(s.totalDistributed).toBe("100000000"); // raw base units (100 tUSD8, 6 decimals)
  });

  test("refreshDerivedStatus marks waiting past expiry as expired", () => {
    processLogForTest({
      eventName: "SplitCreated",
      transactionHash: "0x222",
      args: {
        splitId: 2n,
        creator: "0xBBB",
        token: "0xTTT",
        totalAmount: 10n,
        expiresAt: 1n, // long past
        participantCount: 2n,
      },
    } as never);
    refreshDerivedStatus();
    expect(getStore().get("2")!.status).toBe("expired");
  });
});
