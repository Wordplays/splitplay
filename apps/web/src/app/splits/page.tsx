"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { useWallet, fmtUsd, short } from "@/lib/wallet";
import { fetchRecentSplits, fetchIdIndex, type IndexerSplit } from "@/lib/api";

/** My splits — design export Screen 4. Reads indexed splits, filters by wallet. */

/**
 * A split "belongs" to the wallet when the wallet created it, is a listed
 * payer (participant) or a payee (merchant split) — i.e. the wallet has any
 * stake in it. Falls back to deposits/distributions when the indexer record
 * predates participant enrichment.
 */
function isRelated(
  s: Pick<IndexerSplit, "creator" | "participants" | "payees" | "deposits" | "distributions">,
  me: string,
): boolean {
  if (s.creator.toLowerCase() === me) return true;
  if (s.participants?.some((a) => a.toLowerCase() === me)) return true;
  if (s.payees?.some((a) => a.toLowerCase() === me)) return true;
  if (s.deposits.some((d) => d.payer.toLowerCase() === me)) return true;
  if (s.distributions.some((d) => d.recipient.toLowerCase() === me)) return true;
  return false;
}
export default function MySplitsPage() {
  const { address, hasWallet, connect } = useWallet();
  const [splits, setSplits] = useState<IndexerSplit[]>([]);
  const [idIndex, setIdIndex] = useState<{ mappings: Record<string, string>; purposes: Record<string, string> }>({ mappings: {}, purposes: {} });
  const [tab, setTab] = useState<"all" | "mine" | "part">("all");

  useEffect(() => {
    // Poll periodically so newly created splits appear without a manual reload.
    const load = () => {
      fetchRecentSplits().then((s) => setSplits([...s].reverse()));
      fetchIdIndex().then(setIdIndex);
    };
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, []);

  const counts = useMemo(() => {
    if (!address) return { all: 0, mine: 0, part: 0 };
    const me = address.toLowerCase();
    const related = splits.filter((s) => isRelated(s, me));
    const mine = related.filter((s) => s.creator.toLowerCase() === me).length;
    const part = related.filter((s) => s.creator.toLowerCase() !== me).length;
    return { all: related.length, mine, part };
  }, [splits, address]);

  const filtered = useMemo(() => {
    if (!address) return [];
    const me = address.toLowerCase();
    return splits.filter((s) => {
      if (!isRelated(s, me)) return false;
      if (tab === "mine") return s.creator.toLowerCase() === me;
      if (tab === "part") return s.creator.toLowerCase() !== me;
      return true;
    });
  }, [splits, address, tab]);

  const portfolio = useMemo(() => {
    let activeEscrow = 0n;
    let totalSettled = 0n;
    if (!address) return { activeEscrow, totalSettled };
    const me = address.toLowerCase();
    for (const s of splits) {
      if (!isRelated(s, me)) continue;
      const amt = BigInt(s.totalAmount || "0");
      if (s.status === "waiting") activeEscrow += amt;
      if (s.status === "settled") totalSettled += amt;
    }
    return { activeEscrow, totalSettled };
  }, [splits, address]);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[120px] md:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-black tracking-[-0.8px] text-ink md:text-[36px]">
            My splits
          </h1>
          <p className="text-[14px] text-subtle">
            {address ? `Splits created or joined by ${short(address)}` : "Connect your wallet to see your splits"}
          </p>
        </div>
        <Link
          href="/split/new"
          className="inline-flex items-center justify-center rounded-[4px] bg-action px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-600"
        >
          Start a split
        </Link>
      </div>

      {/* Portfolio Strip */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">Active escrow</span>
          <span className="text-[20px] font-extrabold text-ink">
            {fmtUsd(portfolio.activeEscrow)} tUSD8
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">Total settled on-chain</span>
          <span className="text-[20px] font-extrabold text-ink">
            {fmtUsd(portfolio.totalSettled)} tUSD8
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">Avg settlement finality</span>
          <span className="text-[20px] font-extrabold text-ink">1.4s · QDay Aevum</span>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: `All (${counts.all})` },
            { id: "mine", label: `Created by me (${counts.mine})` },
            { id: "part", label: `Participating (${counts.part})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-[4px] border border-line px-4 py-2 text-[13px] font-semibold transition-colors ${
              tab === t.id ? "bg-ink text-white" : "bg-surface text-subtle hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!address ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-sm text-subtle">Connect your wallet to list splits you created or participated in.</p>
          <button onClick={connect} disabled={!hasWallet} className="btn-action mt-4">
            Connect wallet
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-lg font-extrabold text-ink">No splits yet</p>
          <p className="mt-1 text-sm text-subtle">Create your first split or open a shared link.</p>
          <Link href="/split/new" className="btn-action mt-4">
            Start a split
          </Link>
        </div>
      ) : (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas text-left text-[12px] font-semibold text-subtle">
                <th className="px-6 py-3.5 font-semibold">Purpose</th>
                <th className="px-6 py-3.5 font-semibold">Amount</th>
                <th className="px-6 py-3.5 font-semibold">Progress</th>
                <th className="px-6 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 font-semibold">Expiry</th>
                <th className="px-6 py-3.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const publicId = idIndex.mappings[s.id] ?? s.id;
                const purpose = idIndex.purposes[s.id];
                return (
                <tr key={s.id} className="border-b border-line last:border-0">
                  <td className="px-6 py-4 text-[14px] font-semibold text-ink">
                    {purpose || `Split #${s.id}`}
                  </td>
                  <td className="px-6 py-4 text-[14px] font-semibold text-ink">{fmtUsd(s.totalAmount)} tUSD8</td>
                  <td className="px-6 py-4 text-[13px] text-subtle">
                    {s.deposits.length} / {s.participantCount} paid
                  </td>
                  <td className="px-6 py-4"><StatusBadge status={s.status} /></td>
                  <td className="px-6 py-4 text-[13px] text-subtle">
                    {s.status === "settled" ? "Settled" : new Date(s.expiresAt * 1000).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    <Link href={`/split/${publicId}`} className="text-[13px] font-semibold text-action hover:underline">
                      View
                    </Link>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
