/**
 * Webhook signature verification helper for SplitPay callbacks.
 *
 * SplitPay signs webhook payloads with HMAC-SHA256 using a shared secret:
 *   header `X-SplitPay-Signature: t=<unix seconds>,v1=<hex hmac>`
 *
 * Verification is timing-safe. Rejects payloads older than `toleranceSeconds`
 * (default 300) to prevent replay.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface WebhookEvent {
  type: string;
  /** e.g. splitId */
  data: Record<string, unknown>;
}

/** Parse the signature header into timestamp + hex hmac. */
function parseHeader(header: string): { t: number; v1: string } {
  const parts = Object.fromEntries(
    header.split(",").map((kv) => kv.split("=") as [string, string]),
  );
  if (!parts.t || !parts.v1) throw new Error("webhook: malformed signature header");
  return { t: Number(parts.t), v1: parts.v1 };
}

function hmac(secret: string, payload: string, t: number): Buffer {
  return createHmac("sha256", secret).update(`${t}.${payload}`).digest();
}

/**
 * Verify a webhook request. Throws on any failure; returns parsed event on success.
 *
 * @param rawBody  Exact raw request body string (NOT re-serialized JSON).
 * @param header   Value of the `X-SplitPay-Signature` header.
 * @param secret   Shared webhook secret (set when registering the webhook).
 */
export function verifyWebhook(
  rawBody: string,
  header: string,
  secret: string,
  toleranceSeconds = 300,
): WebhookEvent {
  const { t, v1 } = parseHeader(header);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - t) > toleranceSeconds) {
    throw new Error(`webhook: timestamp outside tolerance (t=${t}, now=${now})`);
  }

  const expected = hmac(secret, rawBody, t);
  const received = Buffer.from(v1, "hex");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    throw new Error("webhook: signature mismatch");
  }

  return JSON.parse(rawBody) as WebhookEvent;
}

/** Signer side (used by SplitPay API / tests): produce the header for a payload. */
export function signWebhook(payload: unknown, secret: string, now?: number): string {
  const t = now ?? Math.floor(Date.now() / 1000);
  const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
  const v1 = hmac(secret, raw, t).toString("hex");
  return `t=${t},v1=${v1}`;
}
