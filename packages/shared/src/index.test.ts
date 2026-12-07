import { describe, expect, test } from "bun:test";
import { aevumTestnet } from "./chains";
import {
  API_FEE_PER_REQUEST,
  EXPIRY_OPTIONS,
  SPLIT_LIMITS,
  SPLIT_VAULT_ADDRESS,
  USD8_ADDRESS,
} from "./constants";
import { addressUrl, explorerBaseUrl, faucetUrl, txUrl } from "./explorer";

describe("aevumTestnet", () => {
  test("has correct chain id 44005", () => {
    expect(aevumTestnet.id).toBe(44005);
  });

  test("has tQDAY native currency with 18 decimals", () => {
    expect(aevumTestnet.nativeCurrency.symbol).toBe("tQDAY");
    expect(aevumTestnet.nativeCurrency.decimals).toBe(18);
  });

  test("has official RPC and explorer URLs", () => {
    expect(aevumTestnet.rpcUrls.default.http[0]).toBe("https://rpc-test.qday.info");
    expect(aevumTestnet.blockExplorers?.default.url).toBe(
      "https://explorer-test.qday.info",
    );
  });

  test("is marked as testnet", () => {
    expect(aevumTestnet.testnet).toBe(true);
  });
});

describe("constants", () => {
  test("USD8_ADDRESS is the demo mock token (mintable) on Aevum 44005", () => {
    // MockERC20 deployed for the demo — official faucet has no tUSD8.
    // Official token (restore if needed): 0x456569838f1d43009A91ebA4263147Afd7233483
    expect(USD8_ADDRESS).toBe("0xc5F04ac39CD841B1eBC90Dc10E61665a0520062E");
  });

  test("SPLIT_VAULT_ADDRESS is the deployed & verified SplitVault v2 on Aevum 44005", () => {
    expect(SPLIT_VAULT_ADDRESS).toBe(
      "0x77C46A3824f0395317d390B5C7d798AC5BEB4ec3",
    );
  });

  test("API fee is 0.01 tUSD8 (6 decimals)", () => {
    expect(API_FEE_PER_REQUEST).toBe(10_000n);
  });

  test("expiry options are 1h / 24h / 72h", () => {
    expect(EXPIRY_OPTIONS.oneHour).toBe(3600);
    expect(EXPIRY_OPTIONS.oneDay).toBe(86_400);
    expect(EXPIRY_OPTIONS.threeDays).toBe(259_200);
  });

  test("participant limits are 2–10", () => {
    expect(SPLIT_LIMITS.minParticipants).toBe(2);
    expect(SPLIT_LIMITS.maxParticipants).toBe(10);
  });
});

describe("explorer helpers", () => {
  const hash = "0xabc123" as const;
  const addr = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045" as const;

  test("txUrl builds tx link", () => {
    expect(txUrl(hash)).toBe(`https://explorer-test.qday.info/tx/${hash}`);
  });

  test("addressUrl builds address link", () => {
    expect(addressUrl(addr)).toBe(`https://explorer-test.qday.info/address/${addr}`);
  });

  test("faucetUrl points to official faucet", () => {
    expect(faucetUrl()).toBe("https://faucet.qday.info");
  });

  test("explorerBaseUrl returns explorer root", () => {
    expect(explorerBaseUrl()).toBe("https://explorer-test.qday.info");
  });
});
