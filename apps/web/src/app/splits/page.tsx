"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { useWallet, fmtUsd, short } from "@/lib/wallet";
import { fetchRecentSplits, type IndexerSplit } from "@/lib/api";

/** My splits — design export Screen 4. Reads indexed splits, filters by wallet. */
export default function MySplitsPage() {
  const { address, hasWallet, connect } = useWallet();
  const [splits, setSplits] = useState<IndexerSplit[]>([]);
  const [tab, setTab] = useState<"all" | "mine" | "part">("all");

  useEffect(() => {
    // Poll periodically so newly created splits appear without a manual reload.
    const load = () => fetchRecentSplits().then((s) => setSplits(s.reverse()));
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    if (!address) return [];
    const me = address.toLowerCase();
    return splits.filter((s) => {
      if (tab === "mine") return s.creator.toLowerCase() === me;
      if (tab === "part") return s.deposits.some((d) => d.payer.toLowerCase() === me);
      return true;
    });
  }, [splits, address, tab]);

  return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">My splits</h1>
            <p className="mt-1 text-sm text-subtle">
              {address ? `Splits created or joined by ${short(address)}` : "Connect your wallet to see your splits"}
            </p>
          </div>
          <Link href="/split/new" className="btn-primary">Start a split</Link>
        </div>

        {/* Filter tabs */}
        <div className="mt-5 flex gap-1 rounded-lg border border-line bg-surface p-1 w-fit">
          {(["all", "mine", "part"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === t ? "bg-ink text-white" : "text-subtle hover:text-ink"}`}
            >
              {t === "all" ? "All" : t === "mine" ? "Created by me" : "Participating"}
            </button>
          ))}
        </div>

        {!address ? (
          <div className="card mt-6 p-10 text-center">
            <p className="text-sm text-subtle">Connect your wallet to list splits you created or participated in.</p>
            <button onClick={connect} disabled={!hasWallet} className="btn-primary mt-4">Connect wallet</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card mt-6 p-10 text-center">
            <p className="text-lg font-medium">No splits yet</p>
            <p className="mt-1 text-sm text-subtle">Create your first split or open a shared link.</p>
            <Link href="/split/new" className="btn-primary mt-4">Start a split</Link>
          </div>
        ) : (
          <div className="card mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtle">
                  <th className="px-4 py-3 font-medium">Purpose</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Progress</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Expiry</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3 font-medium">Split #{s.id}</td>
                    <td className="mono px-4 py-3">{fmtUsd(s.totalAmount)} tUSD8</td>
                    <td className="mono px-4 py-3">{s.deposits.length} / {s.participantCount} paid</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="mono px-4 py-3 text-subtle">
                      {new Date(s.expiresAt * 1000).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/split/${s.id}`} className="btn-ghost btn-sm">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
  );
}
