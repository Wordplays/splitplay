"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TopNav, Footer } from "@/components/nav";
import { StatusBadge, TxLink } from "@/components/ui";
import { short } from "@/lib/wallet";
import { fetchStats, fetchRecentSplits, type IndexerStats, type IndexerSplit } from "@/lib/api";import { fmtUsd } from "@/lib/wallet";

/** Landing — hero + live stats strip + recent on-chain activity (design export Screen 1). */
export default function Home() {
  const [stats, setStats] = useState<IndexerStats | null>(null);
  const [recent, setRecent] = useState<IndexerSplit[]>([]);
  const [apiUp, setApiUp] = useState<boolean | null>(null);

  useEffect(() => {
    fetchStats().then(setStats);
    fetchRecentSplits().then(setRecent);
    fetch("/api-health")
      .then((r) => setApiUp(r.ok))
      .catch(() => setApiUp(false));
  }, []);

  const live = !!stats && stats.splitsCreated > 0;

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 md:px-8">
        {/* Hero */}
        <section className="py-14 md:py-20">
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight md:text-6xl">
            One payment.
            <br />
            Split on-chain.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-subtle md:text-lg">
            Collect group shares in tUSD8 on QDay Aevum Testnet. Share one link, settle
            automatically when everyone pays, or refund on timeout.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/split/new" className="btn-primary h-11 px-6 text-[15px]">Start a split</Link>
            <Link href="/api-playground" className="btn-ghost h-11 px-6 text-[15px]">Open API Playground</Link>
          </div>
        </section>

        {/* Live stats strip */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Splits created" value={stats ? stats.splitsCreated.toLocaleString() : "…"} live={live} />
          <StatCard label="tUSD8 distributed" value={stats ? fmtUsd(stats.totalDistributed) : "…"} live={live} />
          <StatCard label="Active splits" value={stats ? String(stats.activeSplits) : "…"} live={live} />
          <StatCard label="Settlement finality" value="~1.4s · QDay Aevum" />
        </section>
        {!live && stats && (
          <p className="mt-2 text-xs text-subtle">
            Indexer connected{apiUp === false ? " · API offline (run `bun dev` for apps/api + apps/indexer)" : ""} — stats go live with the first on-chain split.
          </p>
        )}

        {/* Two surfaces */}
        <section className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <h3 className="text-lg font-semibold">Shared bills for people</h3>
            <p className="mt-2 text-sm leading-relaxed text-subtle">
              Set equal or custom percentage shares, share a QR or link, and let SplitVault
              distribute funds once every share lands.
            </p>
            <Link href="/split/new" className="btn-ghost btn-sm mt-4">Create a split</Link>
          </div>
          <div className="card p-6">
            <h3 className="text-lg font-semibold">
              x402 API for AI agents
              <span className="ml-2 rounded bg-action/10 px-1.5 py-0.5 text-[11px] font-medium text-action">x402</span>
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-subtle">
              Call POST /splits, handle HTTP 402 payment automatically with scoped session keys,
              and revoke access anytime. 0.01 tUSD8 per request.
            </p>
            <Link href="/api-playground" className="btn-ghost btn-sm mt-4">Try API Playground</Link>
          </div>
        </section>

        {/* Recent on-chain activity */}
        <section className="mt-12 pb-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-semibold">
              Recent on-chain activity
              {recent.length > 0 && <span className="ml-2 rounded-full bg-paid-bg px-2 py-0.5 text-[11px] font-medium text-paid-fg">live</span>}
            </h3>
          </div>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtle">
                  <th className="px-4 py-3 font-medium">Purpose</th>
                  <th className="px-4 py-3 font-medium">Participants</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Tx Hash</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-subtle">
                      No splits indexed yet — create the first one.
                    </td>
                  </tr>
                ) : (
                  recent.map((s) => (
                    <tr key={s.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/split/${s.id}`} className="font-medium text-action hover:underline">
                          Split #{s.id}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-subtle">{s.participantCount} participants</td>
                      <td className="hidden mono px-4 py-3 md:table-cell">{fmtUsd(s.totalAmount)} tUSD8</td>
                      <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                      <td className="px-4 py-3">
                        <TxLink hash={s.deposits[0]?.txHash ?? ""} />
                        <span className="ml-2 text-xs text-subtle">by {short(s.creator)}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function StatCard({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="card p-4 md:p-5">
      <div className="flex items-center gap-2 text-xs text-subtle">
        {live && <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-paid-fg opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-paid-fg" />
        </span>}
        {label}
      </div>
      <div className="mono mt-2 text-xl font-semibold tracking-tight md:text-2xl">{value}</div>
    </div>
  );
}
