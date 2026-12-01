import { createPublicClient, http, type PublicClient } from "viem";
import { aevumTestnet } from "@splitpay/shared";

export const publicClient: PublicClient = createPublicClient({
  chain: aevumTestnet,
  transport: http(),
});
