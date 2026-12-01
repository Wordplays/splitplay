import { defineChain, type Chain } from "viem";

/**
 * QDay Aevum Testnet — chainId 44005 (0xABE5)
 * Source: https://qday.io/build
 */
export const aevumTestnet: Chain = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: {
    name: "Test QDAY",
    symbol: "tQDAY",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ["https://rpc-test.qday.info"],
      webSocket: ["wss://rpc-test.qday.info"],
    },
  },
  blockExplorers: {
    default: {
      name: "QDay Testnet Explorer",
      url: "https://explorer-test.qday.info",
    },
  },
  testnet: true,
});

export type AevumChain = typeof aevumTestnet;
