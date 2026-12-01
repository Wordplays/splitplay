import { describe, expect, test } from "bun:test";
import { SPLIT_VAULT_ABI } from "./abi";
import { publicClient } from "./client";

describe("SPLIT_VAULT_ABI", () => {
  test("declares the 4 core events", () => {
    const names = SPLIT_VAULT_ABI.map((e) => e.name);
    expect(names).toContain("SplitCreated");
    expect(names).toContain("Deposited");
    expect(names).toContain("Distributed");
    expect(names).toContain("Refunded");
  });

  test("all entries are events with indexed inputs", () => {
    for (const entry of SPLIT_VAULT_ABI) {
      expect(entry.type).toBe("event");
      expect(entry.inputs.some((i) => i.indexed)).toBe(true);
    }
  });
});

describe("publicClient", () => {
  test("is configured for Aevum testnet (44005)", () => {
    expect(publicClient.chain?.id).toBe(44005);
  });
});
