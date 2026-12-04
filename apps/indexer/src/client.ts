import { createPublicClient, http, type PublicClient } from "viem";
import { aevumTestnet } from "@splitpay/shared";

export const RPC_URL = process.env.AEVUM_RPC_URL ?? aevumTestnet.rpcUrls.default.http[0]!;

export const publicClient: PublicClient = createPublicClient({
  chain: aevumTestnet,
  transport: http(RPC_URL),
});
