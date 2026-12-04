import { beforeEach, describe, expect, test } from "bun:test";
import { clear, getSplit, getPurpose, listSplits, putSplit, setPurpose, splitStatusFromChain } from "./store";
import type { Split } from "@splitpay/shared";

let seq = 0;
function mkSplit(id: string, creator = "0xAAA", parts: string[] = ["0xAAA", "0xBBB"]): Split {
  return {
    id,
    creator: creator as `0x${string}`,
    totalAmount: 100n,
    token: "0xCCC" as `0x${string}`,
    participants: parts.map((p) => ({ address: p as `0x${string}`, weightBps: 5000, paid: false })),
    status: "waiting",
    expiresAt: 9999999999,
    createdAt: ++seq,
  };
}

describe("store", () => {
  beforeEach(() => {
    clear();
  });

  test("put/get roundtrip", () => {
    putSplit(mkSplit("1"));
    expect(getSplit("1")?.id).toBe("1");
    expect(getSplit("404")).toBeUndefined();
  });

  test("purpose metadata", () => {
    setPurpose("2", "Team dinner");
    expect(getPurpose("2")).toBe("Team dinner");
  });

  test("listSplits filters by creator and participant", () => {
    putSplit(mkSplit("a", "0xAAA"));
    putSplit(mkSplit("b", "0xBBB"));
    putSplit(mkSplit("c", "0xAAA", ["0xBBB", "0xCCC"]));

    expect(listSplits({ creator: "0xaaa" }).map((s) => s.id)).toEqual(["c", "a"]);
    expect(listSplits({ participant: "0xccc" }).map((s) => s.id)).toEqual(["c"]);
  });

  test("status derivation from chain code + expiry", () => {
    expect(splitStatusFromChain(0, 9999999999n)).toBe("waiting");
    expect(splitStatusFromChain(1, 0n)).toBe("settled");
    expect(splitStatusFromChain(2, 0n)).toBe("refunded");
    expect(splitStatusFromChain(0, 1n)).toBe("expired");
  });
});

