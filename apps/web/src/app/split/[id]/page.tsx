"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { parseAbi } from "viem";
import { StatusBadge, TxLink, Countdown, AddressChip } from "@/components/ui";
import { useWallet, fmtUsd, vaultAddress as VAULT, tokenAddress } from "@/lib/wallet";
import { fetchSplit, fetchIndexerSplit, type ApiSplit, type IndexerSplit } from "@/lib/api";

/**
 * Split detail — design export Screen 3 (+ mobile variant).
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
  const id = params?.id; // public UUID (URL/QR identity)
  const { address, walletClient, publicClient, refreshBalances, hasWallet, connect, gasBalance } = useWallet();

  const [split, setSplit] = useState<ApiSplit | null>(null);
  const [trail, setTrail] = useState<IndexerSplit | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [txBusy, setTxBusy] = useState<null | "deposit" | "distribute" | "refund">(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Brief "Split settled!" celebration when the page observes waiting → settled.
  const [justSettled, setJustSettled] = useState(false);
  // window.location only exists client-side — gate behind mounted to avoid
  // hydration mismatch (server renders nothing, first client render would too).
  const [mounted, setMounted] = useState(false);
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
  }, [id]);

  useEffect(() => {
    void load();
    const t = setInterval(load, 5000); // live refresh
    return () => clearInterval(t);
  }, [load]);

  const myShare = useMemo(() => split?.participants.find((p) => p.address.toLowerCase() === address?.toLowerCase()), [split, address]);
  const myDeposit = useMemo(
    () => trail?.deposits.find((d) => d.payer.toLowerCase() === address?.toLowerCase()),
    [trail, address],
  );
  const paidCount = split?.participants.filter((p) => p.paid).length ?? 0;
  const shareAmount = useMemo(() => {
    if (!split || !myShare) return 0n;
    // Approximate per-share amount: total * weight / sum(weights of participants)
    const total = BigInt(split.totalAmount);
    const sumW = split.participants.reduce((a, p) => a + p.weightBps, 0);
    return sumW > 0 ? (total * BigInt(myShare.weightBps)) / BigInt(sumW) : 0n;
  }, [split, myShare]);

  // On-chain calls need the numeric counter id, not the public UUID.
  const numericId = split?.numericId ?? (id && /^\d+$/.test(id) ? id : null);

  const ERC20_ABI = [
    { type: "function", name: "approve", stateMutability: "nonpayable",
      inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
    { type: "function", name: "allowance", stateMutability: "view",
      inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ type: "uint256" }] },
  ] as const;

  async function action(kind: "deposit" | "distribute" | "refund") {
    if (!walletClient || !address || !numericId) return;
    // Hard guard: never send a transaction to the zero address — a bad
    // address config would otherwise silently drain tokens (MetaMask
    // happily builds the tx; the chain is the only place it fails).
    if (VAULT === "0x0000000000000000000000000000000000000000") {
      setErr("Vault address is not configured (zero address). Set NEXT_PUBLIC_SPLIT_VAULT_ADDRESS or check @splitpay/shared constants.");
      return;
    }

    // ERC20 deposit needs allowance first — auto-approve when short, then
    // deposit in a second tx. Without this, deposit reverts with
    // "transfer amount exceeds allowance" and MetaMask shows fee=Unavailable.
    if (kind === "deposit" && tokenAddress !== "0x0000000000000000000000000000000000000000") {
      setTxBusy("deposit");
      setErr(null);
      try {
        const needed = split ? BigInt(split.totalAmount) : 0n;
        const allowance = (await publicClient.readContract({
          address: tokenAddress, abi: ERC20_ABI, functionName: "allowance",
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

  if (notFound) {
    return (
      <Shell>
        <div className="card mx-auto max-w-lg p-8 text-center">
          <h2 className="text-lg font-semibold">Loading split…</h2>
          <p className="mt-2 text-sm text-subtle">
            This split isn&apos;t indexed yet. It may still be propagating — or the id is wrong.
          </p>
          <Link href="/" className="btn-ghost mt-6">Back home</Link>
        </div>
      </Shell>
    );
  }

  const status = split?.status ?? (trail?.status as ApiSplit["status"] | undefined);

  return (
    <Shell>
      {loading ? (
        <div className="mx-auto max-w-3xl animate-pulse space-y-3">
          <div className="h-8 w-64 rounded bg-line" />
          <div className="card h-40" />
        </div>
      ) : (
        <div className="mx-auto max-w-3xl">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {split?.purpose || (numericId ? `Split #${numericId}` : "Split")}
            </h1>
            <StatusBadge status={status} />
          </div>
          <p className="mono mt-1 text-lg">
            {split ? fmtUsd(split.totalAmount) : fmtUsd(trail ? BigInt(trail.totalAmount) : 0n)} tUSD8
            {split && <> · {paidCount} of {split.participants.length} paid · {fmtUsd(split.deposited)} / {fmtUsd(split.totalAmount)} collected</>}
          </p>

          {/* Progress bar */}
          {split && split.participants.length > 0 && (
            <div className="mt-4">
              <div className="h-2 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-paid-fg transition-all duration-500"
                  style={{ width: `${Math.min(100, (Number(BigInt(split.deposited)) / Number(BigInt(split.totalAmount) || 1)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Settle moment */}
          {justSettled && (
            <div className="mt-5 rounded-lg bg-paid-bg p-5 text-center text-paid-fg">
              <div className="text-3xl">🎉</div>
              <div className="mt-1 text-lg font-semibold">Split settled! Funds distributed</div>
              <div className="text-sm">Everyone received their share on-chain.</div>
            </div>
          )}

          {/* Settled banner */}
          {status === "settled" && (
            <div className="mt-5 rounded-lg bg-paid-bg p-4 text-sm text-paid-fg">
              ✅ Split settled — funds distributed on-chain.
              {trail?.distributions[0]?.txHash && <> Distribution tx: <TxLink hash={trail.distributions[0].txHash} className="text-paid-fg" /></>}
            </div>
          )}
          {(status === "expired" || status === "refunded") && (
            <div className="mt-5 rounded-lg bg-error-bg p-4 text-sm text-error-fg">
              ⌛ This split expired. Unpaid shares refunded automatically.
              {trail?.refunds[0]?.txHash && <> Refund tx: <TxLink hash={trail.refunds[0].txHash} className="text-error-fg" /></>}
            </div>
          )}

          {/* Pay / manage actions */}
          <div className="mt-5 space-y-3">
            {myShare && !myDeposit && status === "waiting" && (
              <button
                onClick={() => action("deposit")}
                disabled={txBusy !== null || (gasBalance === 0n && gasBalance !== null)}
                className="btn-action h-12 w-full text-[15px]"
              >
                {txBusy === "deposit"
                  ? "Confirm in your wallet…"
                  : `Pay my share (${fmtUsd(shareAmount)} tUSD8)`}
              </button>
            )}
            {myDeposit && status === "waiting" && (
              <div className="rounded-lg bg-paid-bg p-3 text-sm text-paid-fg">
                You&apos;ve paid ✓ <TxLink hash={myDeposit.txHash} className="text-paid-fg" />
              </div>
            )}
            {status === "waiting" && address?.toLowerCase() === split?.creator.toLowerCase() && split && split.participants.every((p) => p.paid) && (
              <button onClick={() => action("distribute")} disabled={txBusy !== null} className="btn-primary h-12 w-full">
                {txBusy === "distribute" ? "Distributing…" : "Distribute funds"}
              </button>
            )}
            {(status === "expired") && address && (
              <button onClick={() => action("refund")} disabled={txBusy !== null} className="btn-ghost h-12 w-full">
                {txBusy === "refund" ? "Requesting refund…" : "Claim refund"}
              </button>
            )}
            {!address && (
              <button onClick={connect} disabled={!hasWallet} className="btn-primary h-12 w-full">
                Connect wallet to participate
              </button>
            )}
          </div>

          {txHash && (
            <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm">
              Tx submitted: <TxLink hash={txHash} />
            </div>
          )}
          {err && (
            <div className="mt-3 rounded-lg bg-error-bg p-3 text-sm text-error-fg">
              The transaction didn&apos;t go through: {err.slice(0, 180)}. Your funds are safe — nothing was charged.
            </div>
          )}
          {gasBalance === 0n && address && (
            <div className="mt-3 rounded-lg bg-waiting-bg p-3 text-sm text-waiting-fg">
              Your wallet needs gas. Claim 5 free tQDAY at the faucet →{" "}
              <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="underline">Open QDay Faucet</a>
            </div>
          )}

          {/* Participants */}
          <div className="card mt-6 overflow-hidden">
            <div className="border-b border-line px-4 py-3 text-sm font-medium">Participants</div>
            {(split?.participants ?? []).map((p) => {
              const dep = trail?.deposits.find((d) => d.payer.toLowerCase() === p.address.toLowerCase());
              return (
                <div key={p.address} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ background: `#${p.address.slice(2, 8)}` }}>
                    {p.address.slice(2, 4).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <AddressChip address={p.address} me={p.address.toLowerCase() === address?.toLowerCase()} />
                    <div className="text-xs text-subtle">{(p.weightBps / 100).toFixed(1)}% share</div>
                  </div>
                  {dep ? (
                    <span className="flex items-center gap-2 text-sm text-paid-fg">
                      Paid ✓ <TxLink hash={dep.txHash} className="text-paid-fg" />
                    </span>
                  ) : (
                    <span className="rounded-full bg-waiting-bg px-2.5 py-0.5 text-xs font-medium text-waiting-fg">Waiting</span>
                  )}
                </div>
              );
            })}
            {!split && trail && (
              <div className="px-4 py-3 text-sm text-subtle">
                {trail.participantCount} participants · API offline — connect to apps/api for full participant list.
              </div>
            )}
          </div>

          {/* Info panel */}
          <div className="card mt-4 grid gap-4 p-4 md:grid-cols-2">
            <div>
              <div className="text-xs text-subtle">Expires in</div>
              <div className="mono mt-1 text-lg">
                {split ? <Countdown expiresAt={split.expiresAt} /> : "—"}
              </div>
              <div className="mt-1 text-xs text-subtle">Auto-refunds paid shares if unpaid at deadline.</div>
            </div>
            <div>
              <div className="text-xs text-subtle">Split link</div>
              <div className="mt-2 flex items-center gap-3">
                {mounted && (
                  <div className="rounded border border-line bg-white p-2">
                    <QRCodeSVG value={window.location.href} size={64} />
                  </div>
                )}
                <button onClick={() => navigator.clipboard.writeText(window.location.href)} className="btn-ghost btn-sm">
                  Copy split link
                </button>
              </div>
            </div>
          </div>

          {/* Deposit trail */}
          {trail && trail.deposits.length > 0 && (
            <div className="card mt-4 overflow-hidden">
              <div className="border-b border-line px-4 py-3 text-sm font-medium">Deposit trail (indexer)</div>
              {trail.deposits.map((d, i) => (
                <div key={i} className="flex items-center justify-between border-b border-line px-4 py-2.5 text-sm last:border-0">
                  <span className="mono">{d.payer.slice(0, 8)}…{d.payer.slice(-4)}</span>
                  <span className="mono">{fmtUsd(BigInt(d.amount))} tUSD8</span>
                  <TxLink hash={d.txHash} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">{children}</main>
  );
}
