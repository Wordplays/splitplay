"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { fmtUsd } from "@/lib/wallet";
import { fetchRecentSplits, fetchIdIndex, type IndexerSplit } from "@/lib/api";

/**
 * Explore — public feed of all splits on the vault, with wallet addresses
 * masked for privacy. Read-only: no wallet connection required.
 */

/** Mask an address for public display: 0x4C••••fD507 — enough to correlate, not enough to target. */
function masked(address: string): string {
  const a = address;
  if (!a || a.length < 12) return "0x…";
  return `${a.slice(0, 4)}·····${a.slice(-5)}`;
}

export default function ExplorePage() {
  const [splits, setSplits] = useState<IndexerSplit[]>([]);
  const [idIndex, setIdIndex] = useState<{ mappings: Record<string, string>; purposes: Record<string, string> }>({ mappings: {}, purposes: {} });
  const [tab, setTab] = useState<"all" | "settled" | "waiting">("all");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const load = () => {
      fetchRecentSplits().then((s) => setSplits([...s].reverse()));
      fetchIdIndex().then(setIdIndex);
    };
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, []);

  const counts = useMemo(() => {
    const settled = splits.filter((s) => s.status === "settled").length;
    return { all: splits.length, settled, waiting: splits.filter((s) => s.status === "waiting").length };
  }, [splits]);

  const filtered = useMemo(() => {
    if (tab === "settled") return splits.filter((s) => s.status === "settled");
    if (tab === "waiting") return splits.filter((s) => s.status === "waiting");
    return splits;
  }, [splits, tab]);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[120px] md:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-black tracking-[-0.8px] text-ink md:text-[36px]">Explore</h1>
          <p className="text-[14px] text-subtle">
            Every split on SplitVault — addresses are masked for privacy. Connect to see your own in My splits.
          </p>
        </div>
        <Link
          href="/split/new"
          className="inline-flex items-center justify-center rounded-[4px] bg-action px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-600"
        >
          Start a split
        </Link>
      </div>

      {/* Activity strip */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">Splits created</span>
          <span className="text-[20px] font-extrabold text-ink">{counts.all}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">Settled on-chain</span>
          <span className="text-[20px] font-extrabold text-ink">{counts.settled}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-[8px] border border-line bg-surface px-5 py-4">
          <span className="text-[12px] font-semibold text-subtle">In escrow now</span>
          <span className="text-[20px] font-extrabold text-ink">{counts.waiting}</span>
        </div>
        <div className="hidden md:block" />
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-2">
        {[
          { id: "all", label: `All (${counts.all})` },
          { id: "settled", label: `Settled (${counts.settled})` },
          { id: "waiting", label: `In escrow (${counts.waiting})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-[4px] px-4 py-2 text-[13px] font-semibold transition-colors ${
              tab === t.id ? "bg-ink text-white" : "border border-line bg-surface text-subtle hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mounted && filtered.length === 0 ? (
        <div className="mt-6 rounded-[8px] border border-line bg-surface px-6 py-16 text-center">
          <p className="text-[15px] font-semibold text-ink">Nothing here yet</p>
          <p className="mt-1 text-[13px] text-subtle">Be the first — start a split and it shows up here (masked).</p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-[8px] border border-line bg-surface">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[12px] uppercase tracking-wide text-subtle">
                <th className="px-6 py-3.5 font-semibold">Purpose</th>
                <th className="px-6 py-3.5 font-semibold">Creator</th>
                <th className="px-6 py-3.5 font-semibold">Amount</th>
                <th className="px-6 py-3.5 font-semibold">Progress</th>
                <th className="px-6 py-3.5 font-semibold">Status</th>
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
                    <td className="px-6 py-4 text-[13px] text-subtle" title="Masked for privacy">
                      {masked(s.creator)}
                    </td>
                    <td className="px-6 py-4 text-[14px] font-semibold text-ink">{fmtUsd(s.totalAmount)} tUSD8</td>
                    <td className="px-6 py-4 text-[13px] text-subtle">
                      {s.deposits.length} / {s.participantCount} paid
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={s.status} /></td>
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
