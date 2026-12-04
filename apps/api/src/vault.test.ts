import { describe, expect, test } from "bun:test";
import { SPLIT_VAULT_ABI } from "./vault";
import { aevumTestnet } from "@splitpay/shared";

describe("vault config", () => {
  test("targets Aevum testnet", () => {
    expect(aevumTestnet.id).toBe(44005);
  });

  test("ABI declares createSplit with array inputs", () => {
    const fn = SPLIT_VAULT_ABI.find((f) => f.name === "createSplit");
    expect(fn).toBeDefined();
    const inputs = fn!.inputs as unknown as Array<{ name: string; type: string }>;
    expect(inputs.map((i) => i.type)).toContain("address[]");
    expect(inputs.map((i) => i.type)).toContain("uint256[]");
  });

  test("ABI declares core lifecycle functions", () => {
    const names = SPLIT_VAULT_ABI.map((f) => f.name);
    expect(names).toContain("deposit");
    expect(names).toContain("distribute");
    expect(names).toContain("refund");
    expect(names).toContain("getSplit");
  });

  test("SplitCreated event matches indexer ABI shape", () => {
    const ev = SPLIT_VAULT_ABI.find((f) => f.name === "SplitCreated");
    expect(ev).toBeDefined();
    const indexed = (ev!.inputs as unknown as Array<{ indexed: boolean }>).filter((i) => i.indexed);
    expect(indexed.length).toBe(3);
  });
});
