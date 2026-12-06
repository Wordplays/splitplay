"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, createWalletClient, custom, formatUnits, http, type Address } from "viem";
import { aevumTestnet } from "@splitpay/shared";

/**
 * Minimal injected-wallet hook (MetaMask & EIP-1193 compatible).
 * Deliberately no RainbowKit: lighter bundle, faster demo, fewer moving parts.
 */

const CHAIN_ID_HEX = "0x" + aevumTestnet.id.toString(16); // 0xABE5

export interface WalletState {
  address: Address | null;
  connecting: boolean;
  /** tUSD8 balance (raw bigint) — null when unknown. */
  balance: bigint | null;
  /** tQDAY gas balance (raw bigint) — null when unknown. */
  gasBalance: bigint | null;
  hasWallet: boolean;
  wrongNetwork: boolean;
}

declare global {
  interface Window {
    ethereum?: {
      request(args: { method: string; params?: unknown[] }): Promise<unknown>;
      on?(event: string, handler: (...args: never[]) => void): void;
      removeListener?(event: string, handler: (...args: never[]) => void): void;
      isMetaMask?: boolean;
    };
  }
}

export const tokenAddress = (process.env.NEXT_PUBLIC_USD8_ADDRESS ?? "0x0000000000000000000000000000000000000000") as Address;
export const vaultAddress = (process.env.NEXT_PUBLIC_SPLIT_VAULT_ADDRESS ?? "0x0000000000000000000000000000000000000000") as Address;

const ERC20_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

export function useWallet(): WalletState & {
  connect: () => Promise<void>;
  refreshBalances: (addr: Address) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  walletClient: () => any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  publicClient: any;
} {
  const [address, setAddress] = useState<Address | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [gasBalance, setGasBalance] = useState<bigint | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState(false);
  // Wallet presence must be state (not a render-time window check) — otherwise
  // SSR renders disabled="" while the client's first render renders enabled,
  // causing a hydration mismatch. State starts false on both, then syncs.
  const [hasWallet, setHasWallet] = useState(false);

  useEffect(() => {
    setHasWallet(!!window.ethereum);
  }, []);

  const publicClient = createPublicClient({
    chain: aevumTestnet,
    transport: http(process.env.NEXT_PUBLIC_RPC_URL ?? aevumTestnet.rpcUrls.default.http[0]),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const refreshBalances = useCallback(async (addr: Address): Promise<void> => {
    try {
      const [tok, gas] = await Promise.all([
        publicClient.readContract({ address: tokenAddress, abi: ERC20_ABI, functionName: "balanceOf", args: [addr] }) as Promise<bigint>,
        publicClient.getBalance({ address: addr }),
      ]);
      setBalance(tok);
      setGasBalance(gas);
    } catch {
      /* balances unavailable (e.g. RPC offline) — leave as-is */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = useCallback(async () => {
    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!eth) return;
    setConnecting(true);
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as unknown as string[];
      const addr = accounts[0] as Address;
      // Ensure we're on Aevum (44005); prompt switch if not.
      const chainId = (await eth.request({ method: "eth_chainId" })) as unknown as string;
      if (chainId.toLowerCase() !== CHAIN_ID_HEX.toLowerCase()) {
        try {
          await eth.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: CHAIN_ID_HEX }],
          });
        } catch {
          await eth.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: CHAIN_ID_HEX,
                chainName: aevumTestnet.name,
                nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
                rpcUrls: aevumTestnet.rpcUrls.default.http,
                blockExplorerUrls: [aevumTestnet.blockExplorers!.default.url],
              },
            ],
          });
        }
      }
      setWrongNetwork(false);
      setAddress(addr);
      void refreshBalances(addr);
    } finally {
      setConnecting(false);
    }
  }, [refreshBalances]);

  const walletClient = useCallback(() => {
    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!eth) throw new Error("No injected wallet found");
    return createWalletClient({ chain: aevumTestnet, transport: custom(eth) });
  }, []);

  useEffect(() => {
    if (!window.ethereum?.on) return;
    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      setAddress((accounts[0] as Address) ?? null);
    };
    const onChain = (...args: unknown[]) => {
      const chainId = args[0] as string;
      setWrongNetwork(chainId.toLowerCase() !== CHAIN_ID_HEX.toLowerCase());
    };
    window.ethereum.on("accountsChanged", onAccounts as never);
    window.ethereum.on("chainChanged", onChain as never);
    return () => {
      window.ethereum?.removeListener?.("accountsChanged", onAccounts as never);
      window.ethereum?.removeListener?.("chainChanged", onChain as never);
    };
  }, []);

  return { address, connecting, balance, gasBalance, hasWallet, wrongNetwork, connect, refreshBalances, walletClient, publicClient };
}

/** Short helper: 0xAb…c3F4 */
export function short(addr: string, size = 4): string {
  return `${addr.slice(0, 2 + size)}…${addr.slice(-size)}`;
}

/** Format tUSD8 (6 decimals) with 2 dp. */
export function fmtUsd(raw: bigint | string | null, dp = 2): string {
  if (raw === null) return "—";
  const v = typeof raw === "string" ? BigInt(raw) : raw;
  return Number(formatUnits(v, 6)).toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

export function fmtGas(raw: bigint | null): string {
  if (raw === null) return "—";
  return Number(formatUnits(raw, 18)).toFixed(3);
}
