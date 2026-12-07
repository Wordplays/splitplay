import { erc20Abi } from "viem";
import { createWalletClient, createPublicClient, http, publicActions, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { aevumTestnet } from "@splitpay/shared";

/**
 * viem clients for SplitVault interaction.
 *
 * The relayer wallet (RELAYER_PRIVATE_KEY) submits createSplit txs on behalf
 * of x402-paying API callers. ⚠️ Use a dedicated hot wallet with limited funds.
 */

export const publicClient: PublicClient = createPublicClient({
  chain: aevumTestnet,
  transport: http(process.env.AEVUM_RPC_URL),
}).extend(publicActions);

/**
 * Aevum testnet accepts near-zero gas prices (baseFee ~7 wei, tip 0 — proven
 * by deployment txs at gasPrice 100). viem's default maxFeePerGas calc
 * (baseFee + 1.2 gwei tip) exceeds a lightly-funded relayer balance, so we
 * pin explicit, tiny gas prices on every write.
 */
const AEVUM_GAS = { gasPrice: 1_000n } as const; // 1000 wei — far above baseFee, dust-cheap

/** Gas price override for API writes (legacy pre-EIP-1559 pricing). */
export function aevumGasOverrides() {
  return { gasPrice: AEVUM_GAS.gasPrice, type: "legacy" as const };
}

export function getRelayer(): { account: PrivateKeyAccount; client: WalletClient } | null {
  const key = process.env.RELAYER_PRIVATE_KEY;
  if (!key) return null;

  const account = privateKeyToAccount(key as `0x${string}`);
  const client = createWalletClient({
    account,
    chain: aevumTestnet,
    transport: http(process.env.AEVUM_RPC_URL),
  });
  return { account, client };
}

/** SplitVault ABI subset used by the API (keep in sync with packages/contracts). */
export const SPLIT_VAULT_ABI = [
  {
    type: "function",
    name: "createSplit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "token", type: "address" },
      { name: "totalAmount", type: "uint256" },
      { name: "payers", type: "address[]" },
      { name: "payees", type: "address[]" },
      { name: "payerWeightsBps", type: "uint256[]" },
      { name: "payeeWeightsBps", type: "uint256[]" },
      { name: "durationSeconds", type: "uint64" },
    ],
    outputs: [{ name: "splitId", type: "uint256" }],
  },
  {
    type: "function",
    name: "deposit",
    stateMutability: "nonpayable",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "distribute",
    stateMutability: "nonpayable",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "refund",
    stateMutability: "nonpayable",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "getSplit",
    stateMutability: "view",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [
      { name: "creator", type: "address" },
      { name: "token", type: "address" },
      { name: "totalAmount", type: "uint256" },
      { name: "deposited", type: "uint256" },
      { name: "expiresAt", type: "uint64" },
      { name: "participantCount", type: "uint8" },
      { name: "status", type: "uint8" },
    ],
  },
  {
    type: "function",
    name: "getParticipants",
    stateMutability: "view",
    inputs: [{ name: "splitId", type: "uint256" }],
    outputs: [{ name: "", type: "address[]" }],
  },
  {
    type: "function",
    name: "paidAmount",
    stateMutability: "view",
    inputs: [
      { name: "", type: "uint256" },
      { name: "", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "weights",
    stateMutability: "view",
    inputs: [
      { name: "", type: "uint256" },
      { name: "", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "event",
    name: "SplitCreated",
    inputs: [
      { name: "splitId", type: "uint256", indexed: true },
      { name: "creator", type: "address", indexed: true },
      { name: "token", type: "address", indexed: true },
      { name: "totalAmount", type: "uint256", indexed: false },
      { name: "expiresAt", type: "uint64", indexed: false },
      { name: "participantCount", type: "uint8", indexed: false },
    ],
  },
] as const;

/** ERC-20 approve ABI for relayer-optional flows. */
export { erc20Abi };
