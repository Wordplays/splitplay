"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { TxLink } from "@/components/ui";
import { useWallet, fmtUsd, short } from "@/lib/wallet";
import { createSplit } from "@/lib/api";
import { SPLIT_LIMITS } from "@splitpay/shared";

/**
 * Create Split wizard — design export Screen 2 (3 steps):
 *   1. What & how much  2. Participants & shares  3. Rules & confirm
 * After success: QR + link sharing screen (mobile design "Split Success QR").
 */

interface Part {
  address: string;
  pct: number; // display percent, normalized to 100
  /** True for the connected creator — labeled "You (Creator)", non-removable. */
  self?: boolean;
}

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export default function NewSplitPage() {
  const { address, connect, hasWallet, balance, gasBalance } = useWallet();
  const [step, setStep] = useState(1);
  const [purpose, setPurpose] = useState("");
  const [amount, setAmount] = useState("");
  const [participants, setParticipants] = useState<Part[]>([]);
  const [newAddr, setNewAddr] = useState("");
  const [expiryHours, setExpiryHours] = useState<24 | 1 | 72>(24);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ txHash: string; splitId?: string; error?: string; detail?: string } | null>(null);

  const amountNum = Number(amount) || 0;
  const pctSum = participants.reduce((a, p) => a + p.pct, 0);
  const pctValid = participants.length >= SPLIT_LIMITS.minParticipants && Math.round(pctSum) === 100;
  const amountOk = amountNum > 0;

  // The connected creator is a full participant: seeded into the list on
  // connect (editable %, non-removable) and included in the on-chain call.
  useEffect(() => {
    if (!address) return;
    setParticipants((ps) =>
      ps.some((p) => p.address.toLowerCase() === address.toLowerCase())
        ? ps
        : [{ address, pct: Math.max(0, Math.round((100 - ps.reduce((a, p) => a + p.pct, 0)) * 10) / 10), self: true }, ...ps],
    );
  }, [address]);

  const normalizedBps = useMemo(
    () =>
      participants.map((p) => ({
        address: p.address,
        weightBps: Math.round((p.pct / (pctSum || 1)) * SPLIT_LIMITS.maxWeight),
      })),
    [participants, pctSum],
  );

  function addAddress() {
    const a = newAddr.trim();
    if (!ADDRESS_RE.test(a)) return;
    if (participants.some((p) => p.address.toLowerCase() === a.toLowerCase())) return;
    setParticipants((ps) => [...ps, { address: a, pct: Math.max(0, Math.round((100 - pctSum) * 10) / 10) }]);
    setNewAddr("");
  }

  function setPct(i: number, pct: number) {
    setParticipants((ps) => ps.map((p, k) => (k === i ? { ...p, pct: Math.max(0, Math.min(100, pct)) } : p)));
  }

  async function submit() {
    if (!address || !amountOk || !pctValid) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await createSplit({
        purpose: purpose.trim() || undefined,
        totalAmount: amount,
        participants: normalizedBps,
        expirySeconds: expiryHours * 3600,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  }

  // ---------- Success screen (QR share) ----------
  if (result) {
    if (result.error) {
      return (
        <Shell>
          <div className="card mx-auto max-w-lg p-8 text-center">
            <h2 className="text-xl font-semibold">Split creation failed</h2>
            <p className="mt-2 text-sm text-subtle">{result.error}</p>
            {result.detail && <p className="mono mt-2 rounded bg-canvas p-3 text-xs">{result.detail}</p>}
            <button onClick={() => setResult(null)} className="btn-ghost mt-6">Back to form</button>
          </div>
        </Shell>
      );
    }
    const link = result.splitId ? `${typeof window !== "undefined" ? window.location.origin : ""}/split/${result.splitId}` : "";
    return (
      <Shell>
        <div className="card mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-paid-bg text-2xl text-paid-fg">✓</div>
          <h2 className="mt-4 text-xl font-semibold">Split created on-chain</h2>
          <p className="mono mt-2 text-sm text-subtle">
            Split #{result.splitId ?? "?"} · <TxLink hash={result.txHash} />
          </p>
          {link && (
            <>
              <div className="mx-auto mt-6 w-fit rounded-lg border border-line bg-white p-4">
                <QRCodeSVG value={link} size={180} />
              </div>
              <p className="mono mt-3 break-all text-xs text-subtle">{link}</p>
              <div className="mt-5 flex justify-center gap-3">
                <button onClick={() => navigator.clipboard.writeText(link)} className="btn-primary">Copy split link</button>
                <Link href={`/split/${result.splitId}`} className="btn-ghost">View split</Link>
              </div>
            </>
          )}
        </div>
      </Shell>
    );
  }

  // ---------- Wizard ----------
  return (
    <Shell>
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Create a split</h1>
          <p className="mt-1 text-sm text-subtle">
            Step {step} of 3 ·{" "}
            {step === 1 ? "What & how much" : step === 2 ? "Participants & shares" : "Rules & confirm"}{" "}
            (tUSD8 on QDay Aevum)
          </p>
          {/* progress dots */}
          <div className="mt-4 flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`h-1 flex-1 rounded-full ${s <= step ? "bg-ink" : "bg-line"}`} />
            ))}
          </div>
        </div>

        <div className="card p-6">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="text-sm font-medium">Purpose</label>
                <input
                  className="input mt-1.5"
                  placeholder="Team dinner at Shibuya"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value.slice(0, 100))}
                />
              </div>
              <div>
                <label className="text-sm font-medium">
                  Total amount
                  <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-[11px] text-subtle">tUSD8 · testnet token</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="input mono h-14 pr-20 text-2xl"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="240.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <span className="mono absolute right-4 top-1/2 -translate-y-1/2 text-sm text-subtle">tUSD8</span>
                </div>
                {balance !== null && (
                  <p className="mt-1.5 text-xs text-subtle">Wallet balance: {fmtUsd(balance)} tUSD8</p>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Participants ({participants.length} of {SPLIT_LIMITS.maxParticipants})</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => setParticipants((ps) => ps.map((p) => ({ ...p, pct: Math.round((100 / Math.max(1, ps.length)) * 10) / 10 })))}
                    className="btn-ghost btn-sm"
                  >
                    Equal
                  </button>
                  <span className="btn-ghost btn-sm cursor-default opacity-60">Custom %</span>
                </div>
              </div>

              {participants.map((p, i) => (
                <ParticipantRow
                  key={p.address}
                  addr={p.address}
                  label={p.self ? "You (Creator)" : undefined}
                  pct={p.pct}
                  onPct={(v) => setPct(i, v)}
                  onRemove={p.self ? undefined : () => setParticipants((ps) => ps.filter((_, k) => k !== i))}
                />
              ))}

              {participants.length < SPLIT_LIMITS.maxParticipants && (
                <div>
                  <label className="text-sm font-medium">Add participant address</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      className="input mono"
                      placeholder="0x…"
                      value={newAddr}
                      onChange={(e) => setNewAddr(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addAddress()}
                    />
                    <button onClick={addAddress} disabled={!ADDRESS_RE.test(newAddr.trim())} className="btn-primary">
                      Add
                    </button>
                  </div>
                  {newAddr && !ADDRESS_RE.test(newAddr.trim()) && (
                    <p className="mt-1.5 text-xs text-error-fg">That doesn&apos;t look like a valid address (0x + 40 hex chars).</p>
                  )}
                </div>
              )}

              {!pctValid && participants.length > 0 && (
                <p className="text-xs text-waiting-fg">Shares currently total {pctSum}% — they should total 100% (normalized automatically on submit).</p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-medium">Expiry &amp; auto-refund</h3>
                <div className="mt-2 flex gap-2">
                  {([1, 24, 72] as const).map((h) => (
                    <button
                      key={h}
                      onClick={() => setExpiryHours(h)}
                      className={`btn btn-sm ${expiryHours === h ? "bg-ink text-white" : "border border-line bg-surface"}`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-subtle">
                  If someone doesn&apos;t pay by then, everyone gets their money back automatically.
                </p>
              </div>

              <div className="rounded-lg border border-line p-4">
                <h3 className="text-sm font-medium">Summary</h3>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <Row k="Purpose" v={purpose || "—"} />
                  <Row k="Total" v={`${fmtUsd(BigInt(Math.round(amountNum * 1e6)))} tUSD8`} />
                  <Row k="Participants" v={String(participants.length)} />
                  <Row k="Expiry" v={`${expiryHours}h (auto-refund)`} />
                  <Row k="SplitPay fee" v="0.01 tUSD8 per API call — this UI is free" />
                </dl>
              </div>

              {gasBalance === 0n && (
                <div className="rounded-lg bg-error-bg p-3 text-sm text-error-fg">
                  Your wallet needs gas. Claim 5 free tQDAY at the faucet →{" "}
                  <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="underline">Open QDay Faucet</a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer nav */}
        <div className="mt-5 flex justify-between">
          <button onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1} className="btn-ghost">
            Back
          </button>
          {step < 3 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={(step === 1 && !amountOk) || (step === 2 && (!pctValid || participants.length < 2))}
              className="btn-primary"
            >
              {step === 2 ? "Continue to Rules" : "Next"}
            </button>
          ) : (
            <button onClick={submit} disabled={busy || !address} className="btn-primary">
              {busy ? "Confirm in your wallet…" : "Create split"}
            </button>
          )}
        </div>
        {step === 3 && !address && (
          <p className="mt-3 text-right text-xs text-subtle">
            <button onClick={connect} disabled={!hasWallet} className="underline">Connect wallet</button> to create the split.
          </p>
        )}
      </div>
    </Shell>
  );
}

function ParticipantRow({
  addr,
  label,
  pct,
  onPct,
  onRemove,
}: {
  addr: string;
  label?: string;
  pct?: number;
  onPct?: (v: number) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line p-3">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
        style={{ background: `#${addr.slice(2, 8)}` }}
      >
        {addr.slice(2, 4).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mono truncate text-sm">{short(addr, 6)}</div>
        {label && <div className="text-xs text-subtle">{label}</div>}
      </div>
      <div className="flex items-center gap-1">
        <input
          className="input mono h-8 w-20 text-right"
          type="number"
          min={0}
          max={100}
          value={pct ?? ""}
          onChange={(e) => onPct?.(Number(e.target.value))}
        />
        <span className="text-sm text-subtle">%</span>
        {onRemove && (
          <button onClick={onRemove} className="ml-1 text-subtle hover:text-error-fg" title="Remove">✕</button>
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-subtle">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">{children}</main>
  );
}
