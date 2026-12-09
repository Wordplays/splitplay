"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { parseAbi } from "viem";
import { StatusBadge, TxLink, Countdown } from "@/components/ui";
import { useWallet, fmtUsd, short, vaultAddress as VAULT, tokenAddress } from "@/lib/wallet";
import { fetchSplit, fetchIndexerSplit, type ApiSplit, type IndexerSplit } from "@/lib/api";

/**
 * Split detail — design export Screen 3.
 * Read state from API (on-chain source of truth) + indexer (deposit tx trail).
 * Pay button executes SplitVault.deposit directly from the connected wallet.
 */

const VAULT_ABI = parseAbi([
  "function deposit(uint256 splitId) external",
  "function distribute(uint256 splitId) external",
  "function refund(uint256 splitId) external",
]);

export default function SplitDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { address, walletClient, publicClient, refreshBalances, hasWallet, connect, gasBalance } = useWallet();

  const [split, setSplit] = useState<ApiSplit | null>(null);
  const [trail, setTrail] = useState<IndexerSplit | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [txBusy, setTxBusy] = useState<null | "deposit" | "distribute" | "refund">(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [justSettled, setJustSettled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const statusNow = split?.status;
    if (prevStatusRef.current === "waiting" && statusNow === "settled") {
      setJustSettled(true);
      const t = setTimeout(() => setJustSettled(false), 8000);
      prevStatusRef.current = statusNow ?? null;
      return () => clearTimeout(t);
    }
    prevStatusRef.current = statusNow ?? null;
  }, [split?.status]);

  const load = useCallback(async () => {
    if (!id) return;
    const [s, t] = await Promise.all([fetchSplit(id), fetchIndexerSplit(id)]);
    if (!s && !t) setNotFound(true);
    setSplit(s);
    setTrail(t);
    setLoading(false);
    // Canonical URL: if opened via the legacy numeric id (/split/5), swap the
    // address-bar URL to the stable public UUID once it is known.
    if (s?.id && s.id !== id && /^\d+$/.test(id) && typeof window !== "undefined") {
      window.history.replaceState(null, "", `/split/${s.id}`);
    }
  }, [id]);

  useEffect(() => {
    void load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const myShare = useMemo(() => split?.participants.find((p) => p.address.toLowerCase() === address?.toLowerCase()), [split, address]);
  const paidCount = split?.participants.filter((p) => p.paid).length ?? 0;
  const isCreator = Boolean(address && split && address.toLowerCase() === split.creator.toLowerCase());
  /** What this wallet actually paid into the split (0 when it never deposited). */
  const myDeposit = useMemo(
    () =>
      (trail?.refunds ?? []).length > 0
        ? 0n // already refunded
        : (trail?.deposits ?? [])
            .filter((d) => d.payer.toLowerCase() === address?.toLowerCase())
            .reduce((a, d) => a + BigInt(d.amount || "0"), 0n),
    [trail, address],
  );

  const totalWeights = useMemo(
    () => (split?.participants ?? []).reduce((a, p) => a + p.weightBps, 0),
    [split],
  );

  const shareFor = useCallback(
    (weightBps: number) => {
      if (!split || totalWeights <= 0) return 0n;
      return (BigInt(split.totalAmount) * BigInt(weightBps)) / BigInt(totalWeights);
    },
    [split, totalWeights],
  );

  const shareAmount = useMemo(() => (myShare ? shareFor(myShare.weightBps) : 0n), [myShare, shareFor]);

  const numericId = split?.numericId ?? (id && /^\d+$/.test(id) ? id : null);

  const ERC20_ABI = [
    {
      type: "function",
      name: "approve",
      stateMutability: "nonpayable",
      inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }],
      outputs: [{ type: "bool" }],
    },
    {
      type: "function",
      name: "allowance",
      stateMutability: "view",
      inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }],
      outputs: [{ type: "uint256" }],
    },
  ] as const;

  async function action(kind: "deposit" | "distribute" | "refund") {
    if (!walletClient || !address || !numericId) return;
    if (VAULT === "0x0000000000000000000000000000000000000000") {
      setErr("Vault address is not configured (zero address). Set NEXT_PUBLIC_SPLIT_VAULT_ADDRESS or check @splitpay/shared constants.");
      return;
    }

    if (kind === "deposit" && tokenAddress !== "0x0000000000000000000000000000000000000000") {
      setTxBusy("deposit");
      setErr(null);
      try {
        const needed = split ? BigInt(split.totalAmount) : 0n;
        const allowance = (await publicClient.readContract({
          address: tokenAddress,
          abi: ERC20_ABI,
          functionName: "allowance",
          args: [address, VAULT],
        })) as bigint;
        if (needed > 0n && allowance < needed) {
          const approveHash = await walletClient().writeContract({
            account: address,
            address: tokenAddress,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [VAULT, needed],
          } as never);
          await publicClient.waitForTransactionReceipt({ hash: approveHash });
        }
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
        setTxBusy(null);
        return;
      }
    }

    setTxBusy(kind);
    setErr(null);
    try {
      const hash = await walletClient().writeContract({
        account: address,
        address: VAULT,
        abi: VAULT_ABI,
        functionName: kind,
        args: [BigInt(numericId)],
      } as never);
      setTxHash(hash);
      await publicClient.waitForTransactionReceipt({ hash });
      await refreshBalances(address);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setTxBusy(null);
    }
  }

  function copyLink() {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (notFound) {
    return (
      <Shell>
        <div className="card mx-auto max-w-lg p-8 text-center">
          <h2 className="text-lg font-extrabold text-ink">Loading split…</h2>
          <p className="mt-2 text-sm text-subtle">
            This split isn&apos;t indexed yet. It may still be propagating — or the id is wrong.
          </p>
          <Link href="/" className="btn-ghost mt-6">Back home</Link>
        </div>
      </Shell>
    );
  }

  const status = split?.status ?? (trail?.status as ApiSplit["status"] | undefined);
  const pctCollected = split
    ? Math.min(100, (Number(BigInt(split.deposited)) / Number(BigInt(split.totalAmount) || 1n)) * 100)
    : 0;

  return (
    <Shell>
      {loading ? (
        <div className="flex flex-col gap-7 lg:flex-row">
          <div className="w-full animate-pulse space-y-5 lg:w-[760px]">
            <div className="card h-44" />
            <div className="card h-64" />
          </div>
          <div className="w-full animate-pulse space-y-5 lg:w-[412px]">
            <div className="card h-36" />
            <div className="card h-56" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
          {/* Left column — goes full width once the expiry/QR cards are hidden */}
          <div
            className={
              status === "settled" || status === "refunded"
                ? "flex w-full flex-col gap-5"
                : "flex w-full flex-col gap-5 lg:w-[760px] lg:shrink-0"
            }
          >
            {/* Summary Card */}
            <div className="card flex flex-col gap-4 p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-[26px] font-black tracking-tight text-ink md:text-[28px]">
                  {split?.purpose || (numericId ? `Split #${numericId}` : "Split")}
                </h1>
                <StatusBadge status={status} />
              </div>

              <div className="text-[32px] font-extrabold text-ink md:text-[36px]">
                {split ? fmtUsd(split.totalAmount) : fmtUsd(trail ? BigInt(trail.totalAmount) : 0n)} tUSD8
              </div>

              {split && split.participants.length > 0 && (
                <>
                  <div className="h-2 w-full overflow-hidden rounded-[4px] bg-canvas">
                    <div
                      className="h-2 rounded-[4px] bg-action transition-all duration-500"
                      style={{ width: `${pctCollected}%` }}
                    />
                  </div>
                  <div className="text-[13px] font-semibold text-action">
                    {paidCount} of {split.participants.length} paid · {fmtUsd(split.deposited)} / {fmtUsd(split.totalAmount)} tUSD8
                  </div>
                </>
              )}
            </div>

            {/* Celebration / Status banners */}
            {justSettled && (
              <div className="rounded-[8px] bg-paid-bg p-5 text-center text-paid-fg">
                <div className="text-lg font-extrabold">Split settled! Funds distributed</div>
                <div className="text-sm">Everyone received their share on-chain.</div>
              </div>
            )}
            {status === "settled" && (
              <div className="rounded-[8px] bg-paid-bg p-4 text-sm text-paid-fg">
                Split settled — funds distributed on-chain.
                {trail?.distributions[0]?.txHash && (
                  <> Distribution tx: <TxLink hash={trail.distributions[0].txHash} className="text-paid-fg" /></>
                )}
              </div>
            )}
            {(status === "expired" || status === "refunded") && (
              <div className="rounded-[8px] bg-error-bg p-4 text-sm text-error-fg">
                This split expired. Unpaid shares refunded automatically.
                {trail?.refunds[0]?.txHash && (
                  <> Refund tx: <TxLink hash={trail.refunds[0].txHash} className="text-error-fg" /></>
                )}
              </div>
            )}

            {/* Manage actions */}
            {status === "waiting" && address?.toLowerCase() === split?.creator.toLowerCase() && split && split.participants.every((p) => p.paid) && (
              <button onClick={() => action("distribute")} disabled={txBusy !== null} className="btn-primary h-12 w-full">
                {txBusy === "distribute" ? "Distributing…" : "Distribute funds"}
              </button>
            )}
            {status === "waiting" && address?.toLowerCase() === split?.creator.toLowerCase() && split && !split.participants.every((p) => p.paid) && (
              <p className="text-center text-xs text-subtle">
                Waiting for all deposits — the Distribute button unlocks for you (the creator) once everyone has paid.
              </p>
            )}
            {status === "waiting" && address && split && address.toLowerCase() !== split.creator.toLowerCase() && (
              <p className="text-center text-xs text-subtle">
                Distribution is handled by the split creator once all deposits are in.
              </p>
            )}
            {status === "expired" && address && isCreator && (
              <button onClick={() => action("refund")} disabled={txBusy !== null} className="btn-ghost h-12 w-full">
                {txBusy === "refund" ? "Requesting refund…" : "Claim refund"}
              </button>
            )}
            {status === "expired" && address && !isCreator && myDeposit > 0n && (
              <button onClick={() => action("refund")} disabled={txBusy !== null} className="btn-ghost h-12 w-full">
                {txBusy === "refund" ? "Requesting refund…" : "Claim refund"}
              </button>
            )}
            {status === "expired" && address && !isCreator && myDeposit === 0n && (
              <p className="text-center text-xs text-subtle">
                Nothing to refund — only wallets that paid into this split (or its creator) can trigger the refund, and everyone who paid gets their share back automatically.
              </p>
            )}
            {!address && (
              <button onClick={connect} disabled={!hasWallet} className="btn-action h-12 w-full">
                Connect wallet to participate
              </button>
            )}

            {txHash && (
              <div className="rounded-[8px] border border-line bg-surface p-3.5 text-sm">
                Tx submitted: <TxLink hash={txHash} />
              </div>
            )}
            {err && (
              <div className="rounded-[8px] border border-error-fg bg-error-bg p-3.5 text-sm text-error-fg">
                The transaction didn&apos;t go through: {err.slice(0, 180)}. Your funds are safe — nothing was charged.
              </div>
            )}
            {gasBalance === 0n && address && (
              <div className="rounded-[8px] bg-waiting-bg p-3.5 text-sm text-waiting-fg">
                Your wallet needs gas. Claim 5 free tQDAY at the faucet →{" "}
                <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="underline">Open QDay Faucet</a>
              </div>
            )}

            {/* Participants Card */}
            <div className="overflow-hidden rounded-[8px] border border-line bg-surface">
              {(split?.participants ?? []).map((p) => {
                const isMe = p.address.toLowerCase() === address?.toLowerCase();
                const dep = trail?.deposits.find((d) => d.payer.toLowerCase() === p.address.toLowerCase());
                const isPaid = p.paid || !!dep;
                const amt = shareFor(p.weightBps);
                const pct = Math.round(p.weightBps / 100);
                return (
                  <div
                    key={p.address}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 last:border-0"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-semibold text-ink">
                        {short(p.address, 4)}
                        {isMe ? " (You)" : ""}
                      </span>
                      <span className="text-[12px] text-subtle">
                        {pct}% · {fmtUsd(amt)} tUSD8
                      </span>
                    </div>

                    {isMe && !isPaid && status === "waiting" ? (
                      <button
                        onClick={() => action("deposit")}
                        disabled={txBusy !== null || (gasBalance === 0n && gasBalance !== null)}
                        className="rounded-[4px] bg-action px-[18px] py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {txBusy === "deposit"
                          ? "Confirm in your wallet…"
                          : `Pay my share (${fmtUsd(shareAmount)} tUSD8)`}
                      </button>
                    ) : isPaid ? (
                      <div className="flex items-center gap-2">
                        {dep && <TxLink hash={dep.txHash} className="text-xs text-subtle" />}
                        <span className="rounded-[4px] bg-paid-bg px-[10px] py-[4px] text-[12px] font-semibold text-paid-fg">
                          Settled
                        </span>
                      </div>
                    ) : (
                      <span className="rounded-[4px] bg-waiting-bg px-[10px] py-[4px] text-[12px] font-semibold text-waiting-fg">
                        Waiting
                      </span>
                    )}
                  </div>
                );
              })}
              {!split && trail && (
                <div className="px-6 py-4 text-sm text-subtle">
                  {trail.participantCount} participants · API offline — connect to apps/api for full participant list.
                </div>
              )}
            </div>

            {/* Deposit trail */}
            {trail && trail.deposits.length > 0 && (
              <div className="overflow-hidden rounded-[8px] border border-line bg-surface">
                <div className="border-b border-line bg-canvas px-6 py-3.5 text-[14px] font-extrabold text-ink">
                  Deposit trail (indexer)
                </div>
                {trail.deposits.map((d, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-3 text-sm last:border-0">
                    <span className="mono text-[13px] text-ink">{short(d.payer, 4)}</span>
                    <span className="text-[13px] font-semibold text-ink">{fmtUsd(BigInt(d.amount))} tUSD8</span>
                    <TxLink hash={d.txHash} />
                  </div>
                ))}
              </div>
            )}

            {/* Distribution trail — who received what (transparency) */}
            {trail && trail.distributions.length > 0 && (
              <div className="overflow-hidden rounded-[8px] border border-line bg-surface">
                <div className="border-b border-line bg-canvas px-6 py-3.5 text-[14px] font-extrabold text-ink">
                  Distribution trail (indexer)
                </div>
                {trail.distributions.map((d, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-3 text-sm last:border-0">
                    <span className="flex items-center gap-2">
                      <span className="text-[13px]">→</span>
                      <span className="mono text-[13px] text-ink">{short(d.recipient, 4)}</span>
                      {address && d.recipient.toLowerCase() === address.toLowerCase() && (
                        <span className="rounded-[4px] bg-paid-bg px-[8px] py-[2px] text-[11px] font-semibold text-paid-fg">You</span>
                      )}
                    </span>
                    <span className="text-[13px] font-semibold text-paid-fg">+{fmtUsd(BigInt(d.amount))} tUSD8</span>
                    <TxLink hash={d.txHash} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right column (expiry + QR) — hidden entirely once settled/refunded */}
          {status !== "settled" && status !== "refunded" && (
            <div className="flex w-full flex-col gap-5 lg:w-[412px] lg:shrink-0">
              {/* Expiry Card */}
              <div className="flex flex-col gap-1.5 rounded-[8px] border border-line bg-surface p-6">
                <div className="text-[12px] font-semibold text-subtle">Expires in</div>
                <div className="text-[28px] font-extrabold text-waiting-fg">
                  {split ? <Countdown expiresAt={split.expiresAt} /> : "—"}
                </div>
                <div className="text-[13px] text-subtle">
                  Auto-refunds paid shares if unpaid at deadline.
                </div>
              </div>

              {/* QR Share Card — only relevant while collecting deposits */}
              <div className="flex flex-col items-center gap-3.5 rounded-[8px] border border-line bg-surface p-6">
                <div className="flex h-[120px] w-[120px] items-center justify-center rounded-[8px] border border-line bg-canvas p-2.5">
                  {mounted && <QRCodeSVG value={window.location.href} size={96} bgColor="transparent" fgColor="#1A1A1A" />}
                </div>
                <button
                  type="button"
                  onClick={copyLink}
                  className="w-full rounded-[4px] border border-line bg-canvas px-4 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface"
                >
                  {copied ? "Copied!" : "Copy split link"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[120px] md:pb-16">{children}</main>
  );
}
