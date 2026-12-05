/**
 * x402 payment support for SplitPay SDK.
 *
 * Implements the "exact" scheme over tUSD8 (EIP-3009
 * `transferWithAuthorization`) on Aevum testnet (chain 44005).
 *
 * Flow:
 *   1. Client calls a paid endpoint → API returns HTTP 402 with an
 *      `accepts[]` challenge (payTo, maxAmountRequired, asset, network).
 *   2. SDK builds an EIP-3009 authorization, signs it with the agent wallet,
 *      and retries the request with header `X-PAYMENT: <base64 json>`.
 *   3. The API (or its facilitator) submits `receiveWithAuthorization` /
 *      `transferWithAuthorization` to the token contract to settle.
 *
 * tUSD8 EIP-712 domain verified on-chain:
 *   name "tUSD8" · version "2" · chainId 44005 · verifyingContract 0x4565…3483
 */
import { hexToBytes, toHex } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { aevumTestnet, USD8_ADDRESS } from "@splitpay/shared";

/** EIP-3009 TransferWithAuthorization typehash (EIP-712). */
export const TRANSFER_WITH_AUTHORIZATION_TYPEHASH =
  "0x7c7c6cdb67a18743f49ec6fa9b35f50d52ed05cbed4cc592e13b44501c1a2267" as const;

/** HTTP 402 challenge body returned by the SplitPay API. */
export interface X402Challenge {
  x402Version: number;
  accepts: Array<{
    scheme: string;
    network: string;
    maxAmountRequired: string;
    resource: string;
    description?: string;
    payTo: `0x${string}`;
    asset: `0x${string}`;
  }>;
  error?: string;
}

/** EIP-3009 authorization message (pre-signature). */
export interface Eip3009Authorization {
  from: `0x${string}`;
  to: `0x${string}`;
  /** Amount in token base units (tUSD8: 6 decimals). */
  value: bigint;
  /** Unix seconds — authorization invalid before this. */
  validAfter: bigint;
  /** Unix seconds — authorization invalid after this (typically now + a few minutes). */
  validBefore: bigint;
  /** Random 32-byte nonce (single use). */
  nonce: `0x${string}`;
}

/** Signed payment payload embedded in the X-PAYMENT header. */
export interface X402PaymentPayload {
  x402Version: number;
  scheme: "exact";
  network: string;
  payload: {
    signature: { v: number; r: `0x${string}`; s: `0x${string}` };
    authorization: {
      from: `0x${string}`;
      to: `0x${string}`;
      value: string;
      validAfter: string;
      validBefore: string;
      nonce: `0x${string}`;
    };
  };
}

/** Signer abstraction — anything that can sign EIP-712 typed data. */
export interface X402Signer {
  address: `0x${string}`;
  signTypedData(params: {
    domain: {
      name: string;
      version: string;
      chainId: number;
      verifyingContract: `0x${string}`;
    };
    types: Record<string, Array<{ name: string; type: string }>>;
    primaryType: string;
    message: Record<string, unknown>;
  }): Promise<`0x${string}`>;
}

/** Wrap a raw private key into an X402Signer (viem account). */
export function signerFromPrivateKey(privateKey: `0x${string}`): X402Signer {
  const account: PrivateKeyAccount = privateKeyToAccount(privateKey);
  return {
    address: account.address,
    signTypedData: (params) => account.signTypedData(params as never),
  };
}

/** EIP-712 domain for tUSD8 (verified on-chain: name "tUSD8", version "2"). */
export function usd8Domain(tokenAddress: `0x${string}` = USD8_ADDRESS) {
  return {
    name: "tUSD8",
    version: "2",
    chainId: aevumTestnet.id,
    verifyingContract: tokenAddress,
  } as const;
}

/** Build (but don't sign) an EIP-3009 authorization with fresh nonce & window. */
export function buildAuthorization(input: {
  from: `0x${string}`;
  to: `0x${string}`;
  /** Human decimal amount, e.g. "0.01" — parsed to base units with 6 decimals. */
  amount: string;
  /** Validity window length in seconds (default 300 = 5 minutes). */
  windowSeconds?: number;
}): Eip3009Authorization {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const [whole = "0", frac = ""] = input.amount.split(".");
  const value = BigInt(whole) * 1_000_000n + BigInt((frac + "000000").slice(0, 6));

  const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
  const nonce = toHex(nonceBytes);

  return {
    from: input.from,
    to: input.to,
    value,
    validAfter: now - 60n, // clock-skew margin
    validBefore: now + BigInt(input.windowSeconds ?? 300),
    nonce: nonce as `0x${string}`,
  };
}

/** Sign an authorization and encode the full X-PAYMENT header value. */
export async function makePaymentHeader(input: {
  signer: X402Signer;
  challenge: X402Challenge;
  /** Override amount (decimal string); defaults to the challenge's maxAmountRequired. */
  amount?: string;
  windowSeconds?: number;
}): Promise<string> {
  const accept =
    input.challenge.accepts?.find((a) => a.scheme === "exact") ?? input.challenge.accepts?.[0];
  if (!accept) throw new Error("x402: challenge has no acceptable payment scheme");
  const amountStr = input.amount ?? accept.maxAmountRequired;
  if (!amountStr) throw new Error("x402: challenge missing maxAmountRequired and no amount override");

  const authorization = buildAuthorization({
    from: input.signer.address,
    to: accept.payTo,
    amount: amountStr,
    windowSeconds: input.windowSeconds ?? 300,
  });

  const signature = await input.signer.signTypedData({
    domain: usd8Domain(accept.asset),
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization",
    message: {
      from: authorization.from,
      to: authorization.to,
      value: authorization.value,
      validAfter: authorization.validAfter,
      validBefore: authorization.validBefore,
      nonce: authorization.nonce,
    },
  });

  // viem returns 65-byte signature: r (32) | s (32) | v (1).
  const sigBytes = hexToBytes(signature);
  const r = toHex(sigBytes.slice(0, 32)) as `0x${string}`;
  const s = toHex(sigBytes.slice(32, 64)) as `0x${string}`;
  const v: number = sigBytes[64]!;

  const payload: X402PaymentPayload = {
    x402Version: input.challenge.x402Version ?? 1,
    scheme: "exact",
    network: accept.network,
    payload: {
      signature: { v, r, s },
      authorization: {
        from: authorization.from,
        to: authorization.to,
        value: authorization.value.toString(),
        validAfter: authorization.validAfter.toString(),
        validBefore: authorization.validBefore.toString(),
        nonce: authorization.nonce,
      },
    },
  };

  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

/** Parse an HTTP 402 response body into an X402Challenge (throws if malformed). */
export function parseChallenge(body: unknown): X402Challenge {
  const b = body as Record<string, unknown>;
  if (!b || !Array.isArray(b.accepts) || b.accepts.length === 0) {
    throw new Error("x402: invalid challenge (missing accepts[])");
  }
  return b as unknown as X402Challenge;
}
