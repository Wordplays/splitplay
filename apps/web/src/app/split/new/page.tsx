"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { TxLink } from "@/components/ui";
import { useWallet, fmtUsd, short } from "@/lib/wallet";
import { createSplit } from "@/lib/api";
import { SPLIT_LIMITS } from "@splitpay/shared";

/**
 * Create Split wizard — design export Screen 2 (3 steps + live Preview Surface):
 *   1. What & how much  2. Participants & shares  3. Rules & confirm
 * After success: QR + link sharing screen.
 */

interface Part {
  address: string;
  pct: number;
  self?: boolean;
  /** Optional custom receiver — defaults to the participant's own address. */
  payee?: string;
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
  const [splitMode, setSplitMode] = useState<"equal" | "custom">("custom");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ txHash: string; splitId?: string; error?: string; detail?: string } | null>(null);

  const amountNum = Number(amount) || 0;
  const pctSum = participants.reduce((a, p) => a + p.pct, 0);
  const pctValid = participants.length >= SPLIT_LIMITS.minParticipants && Math.round(pctSum) === 100;
  const amountOk = amountNum > 0;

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

  // Custom payees: only sent when at least one participant set a different
  // receiver. Collapsed payees (same address) merge their weights.
  const payeesBps = useMemo(() => {
    const custom = participants.some((p) => p.payee && ADDRESS_RE.test(p.payee));
    if (!custom) return undefined;
    const map = new Map<string, number>();
    for (const p of participants) {
      const to = p.payee && ADDRESS_RE.test(p.payee) ? p.payee : p.address;
      const w = Math.round((p.pct / (pctSum || 1)) * SPLIT_LIMITS.maxWeight);
      map.set(to.toLowerCase(), (map.get(to.toLowerCase()) ?? 0) + w);
    }
    return [...map.entries()].map(([addrLower, weightBps]) => {
      // Restore original checksum casing from the participant/paid values.
      const orig =
        participants.find((p) => (p.payee ?? p.address).toLowerCase() === addrLower)?.payee ??
        participants.find((p) => p.address.toLowerCase() === addrLower)!.address;
      return { address: orig, weightBps };
    });
  }, [participants, pctSum]);

  function addAddress() {
    const a = newAddr.trim();
    if (!ADDRESS_RE.test(a)) return;
    if (participants.some((p) => p.address.toLowerCase() === a.toLowerCase())) return;
    setParticipants((ps) => [...ps, { address: a, pct: Math.max(0, Math.round((100 - pctSum) * 10) / 10) }]);
    setNewAddr("");
  }

  function setPct(i: number, pct: number) {
    setSplitMode("custom");
    setParticipants((ps) => ps.map((p, k) => (k === i ? { ...p, pct: Math.max(0, Math.min(100, pct)) } : p)));
  }

  function applyEqual() {
    setSplitMode("equal");
    setParticipants((ps) => ps.map((p) => ({ ...p, pct: Math.round((100 / Math.max(1, ps.length)) * 10) / 10 })));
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
        payees: payeesBps,
        expirySeconds: expiryHours * 3600,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    if (result.error) {
      return (
        <Shell>
          <div className="card mx-auto max-w-lg p-8 text-center">
            <h2 className="text-xl font-extrabold text-ink">Split creation failed</h2>
            <p className="mt-2 text-sm text-subtle">{result.error}</p>
            {result.detail && <p className="mono mt-2 rounded-[4px] bg-canvas p-3 text-xs">{result.detail}</p>}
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
          <h2 className="mt-4 text-xl font-extrabold text-ink">Split created on-chain</h2>
          <p className="mono mt-2 text-sm text-subtle">
            Split #{result.splitId ?? "?"} · <TxLink hash={result.txHash} />
          </p>
          {link && (
            <>
              <div className="mx-auto mt-6 w-fit rounded-[8px] border border-line bg-white p-4">
                <QRCodeSVG value={link} size={180} />
              </div>
              <p className="mono mt-3 break-all text-xs text-subtle">{link}</p>
              <div className="mt-5 flex justify-center gap-3">
                <button onClick={() => navigator.clipboard.writeText(link)} className="btn-action">Copy split link</button>
                <Link href={`/split/${result.splitId}`} className="btn-ghost">View split</Link>
              </div>
            </>
          )}
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[32px] font-black tracking-[-0.8px] text-ink md:text-[36px]">Create a split</h1>
          <p className="text-[15px] text-subtle">
            Step {step} of 3 ·{" "}
            {step === 1 ? "What & how much" : step === 2 ? "Participants & shares" : "Rules & confirm"}{" "}
            (tUSD8 on QDay Aevum)
          </p>
        </div>

        <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
          {/* Form Surface */}
          <div className="card flex w-full flex-col gap-5 p-7 lg:w-[640px] lg:shrink-0">
            {step === 1 && (
              <div className="flex flex-col gap-5">
                <div>
                  <label className="text-[14px] font-semibold text-ink">Purpose</label>
                  <input
                    className="input mt-1.5"
                    placeholder="Team dinner at Shibuya"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value.slice(0, 100))}
                  />
                </div>
                <div>
                  <label className="text-[14px] font-semibold text-ink">
                    Total amount
                    <span className="ml-2 rounded-[4px] bg-canvas px-1.5 py-0.5 text-[11px] font-semibold text-subtle">
                      tUSD8 · testnet token
                    </span>
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      className="input mono h-14 pr-20 text-2xl font-bold"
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
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-extrabold text-ink">
                    Participants ({participants.length} of {SPLIT_LIMITS.maxParticipants})
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={applyEqual}
                      className={`rounded-[4px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        splitMode === "equal"
                          ? "border-action bg-[#0066FF12] text-action"
                          : "border-line bg-canvas text-subtle hover:text-ink"
                      }`}
                    >
                      Equal
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitMode("custom")}
                      className={`rounded-[4px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        splitMode === "custom"
                          ? "border-action bg-[#0066FF12] text-action"
                          : "border-line bg-canvas text-subtle hover:text-ink"
                      }`}
                    >
                      Custom %
                    </button>
                  </div>
                </div>

                {participants.map((p, i) => (
                  <ParticipantRow
                    key={p.address}
                    addr={p.address}
                    label={p.self ? "You (Creator)" : `Participant ${i + 1}`}
                    pct={p.pct}
                    payee={p.payee}
                    onPayee={(v) =>
                      setParticipants((ps) => ps.map((q, k) => (k === i ? { ...q, payee: v } : q)))
                    }
                    onPct={(v) => setPct(i, v)}
                    onRemove={p.self ? undefined : () => setParticipants((ps) => ps.filter((_, k) => k !== i))}
                  />
                ))}

                <div className="flex items-center justify-between rounded-[4px] border border-dashed border-line px-3.5 py-2.5">
                  <p className="text-[12px] text-subtle">
                    Receivers default to the participants themselves. Set a different
                    <span className="font-semibold text-ink"> receiver </span>
                    to pay a merchant / third party instead.
                  </p>
                </div>

                {participants.length < SPLIT_LIMITS.maxParticipants && (
                  <div className="pt-1">
                    <label className="text-[13px] font-semibold text-ink">Add participant address</label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        className="input mono"
                        placeholder="0x…"
                        value={newAddr}
                        onChange={(e) => setNewAddr(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addAddress()}
                      />
                      <button
                        type="button"
                        onClick={addAddress}
                        disabled={!ADDRESS_RE.test(newAddr.trim())}
                        className="btn-primary"
                      >
                        Add
                      </button>
                    </div>
                    {newAddr && !ADDRESS_RE.test(newAddr.trim()) && (
                      <p className="mt-1.5 text-xs text-error-fg">That doesn&apos;t look like a valid address (0x + 40 hex chars).</p>
                    )}
                  </div>
                )}

                {!pctValid && participants.length > 0 && (
                  <p className="text-xs text-waiting-fg">
                    Shares currently total {pctSum}% — they should total 100% (normalized automatically on submit).
                  </p>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="text-[18px] font-extrabold text-ink">Expiry &amp; auto-refund</h2>
                  <div className="mt-3 flex gap-2">
                    {([1, 24, 72] as const).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setExpiryHours(h)}
                        className={`rounded-[4px] border px-4 py-2 text-[13px] font-semibold transition-colors ${
                          expiryHours === h
                            ? "border-ink bg-ink text-white"
                            : "border-line bg-canvas text-subtle hover:text-ink"
                        }`}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                  <p className="mt-2.5 text-[13px] text-subtle">
                    If someone doesn&apos;t pay by then, everyone gets their money back automatically.
                  </p>
                </div>

                <div className="rounded-[4px] border border-line bg-canvas p-4">
                  <h3 className="text-[14px] font-extrabold text-ink">Summary</h3>
                  <dl className="mt-3 space-y-2 text-[13px]">
                    <Row k="Purpose" v={purpose || "—"} />
                    <Row k="Total" v={`${fmtUsd(BigInt(Math.round(amountNum * 1e6)))} tUSD8`} />
                    <Row k="Participants" v={String(participants.length)} />
                    <Row k="Expiry" v={`${expiryHours}h (auto-refund)`} />
                    <Row k="SplitPay fee" v="0.01 tUSD8 per API call — this UI is free" />
                  </dl>
                </div>

                {gasBalance === 0n && (
                  <div className="rounded-[4px] border border-error-fg bg-error-bg p-3 text-sm text-error-fg">
                    Your wallet needs gas. Claim 5 free tQDAY at the faucet →{" "}
                    <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="underline">Open QDay Faucet</a>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1}
                className="rounded-[4px] border border-line bg-canvas px-4 py-2.5 text-[14px] font-semibold text-subtle transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                Back
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  disabled={(step === 1 && !amountOk) || (step === 2 && (!pctValid || participants.length < 2))}
                  className="rounded-[4px] bg-action px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {step === 2 ? "Continue to Rules" : "Next"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy || !address}
                  className="rounded-[4px] bg-action px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? "Confirm in your wallet…" : "Create split"}
                </button>
              )}
            </div>
            {step === 3 && !address && (
              <p className="text-right text-xs text-subtle">
                <button type="button" onClick={connect} disabled={!hasWallet} className="underline">Connect wallet</button> to create the split.
              </p>
            )}
          </div>

          {/* Preview Surface */}
          <div className="card flex w-full flex-col gap-4 p-7 lg:w-[452px] lg:shrink-0">
            <div className="text-[18px] font-extrabold text-ink">
              {purpose.trim() || "Untitled split"}
            </div>
            <div className="text-[32px] font-black tracking-[-0.6px] text-ink">
              {amountNum > 0 ? amountNum.toFixed(2) : "0.00"} tUSD8
            </div>

            <div className="flex flex-col">
              {participants.length === 0 ? (
                <div className="border-t border-line py-3 text-[13px] text-subtle">
                  Connect wallet or add participants to preview shares.
                </div>
              ) : (
                participants.map((p) => {
                  const share = amountNum > 0 ? (amountNum * p.pct) / (pctSum || 100) : 0;
                  return (
                    <div
                      key={p.address}
                      className="flex items-center justify-between border-b border-line py-2.5 text-[13px] last:border-0"
                    >
                      <span className="text-subtle">
                        {short(p.address, 4)}
                        {p.self ? " (You)" : ""}
                      </span>
                      <span className="font-semibold text-ink">
                        {Math.round(p.pct)}% · {share.toFixed(2)} tUSD8
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function ParticipantRow({
  addr,
  label,
  pct,
  payee,
  onPayee,
  onPct,
  onRemove,
}: {
  addr: string;
  label?: string;
  pct?: number;
  payee?: string;
  onPayee?: (v: string) => void;
  onPct?: (v: number) => void;
  onRemove?: () => void;
}) {
  const payeeIsCustom = payee !== undefined && payee !== "" && payee.toLowerCase() !== addr.toLowerCase();
  return (
    <div className="flex flex-col gap-2 rounded-[4px] border border-line bg-canvas px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold text-ink">{short(addr, 4)}</div>
          {label && <div className="text-[12px] text-subtle">{label}</div>}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-[4px] border border-line bg-surface px-3 py-1.5">
            <input
              className="w-12 bg-transparent text-right text-[13px] font-extrabold text-ink outline-none"
              type="number"
              min={0}
              max={100}
              value={pct ?? ""}
              onChange={(e) => onPct?.(Number(e.target.value))}
            />
            <span className="text-[13px] font-extrabold text-ink">%</span>
          </div>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="text-subtle transition-colors hover:text-error-fg"
              title="Remove"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {onPayee && (
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-subtle">Receives</span>
          <input
            className="mono min-w-0 flex-1 rounded-[4px] border border-line bg-surface px-2 py-1.5 text-[12px] text-ink outline-none focus:border-action"
            placeholder={`${short(addr, 4)} (default: self)`}
            value={payee ?? ""}
            onChange={(e) => onPayee(e.target.value.trim())}
            spellCheck={false}
          />
          {payeeIsCustom && ADDRESS_RE.test(payee) && <span className="text-[11px] text-action">✓ custom</span>}
          {payee && payee !== "" && !ADDRESS_RE.test(payee) && (
            <span className="text-[11px] text-error-fg">invalid address</span>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-subtle">{k}</dt>
      <dd className="text-right font-semibold text-ink">{v}</dd>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[160px] md:pb-16">{children}</main>
  );
}
