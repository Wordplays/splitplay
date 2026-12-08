"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge, TxLink } from "@/components/ui";
import { short, fmtUsd } from "@/lib/wallet";
import { fetchStats, fetchRecentSplits, fetchIdIndex, type IndexerStats, type IndexerSplit } from "@/lib/api";

/** Landing — hero + stats strip + two surfaces + recent on-chain activity (design export Screen 1). */
export default function Home() {
  const [stats, setStats] = useState<IndexerStats | null>(null);
  const [recent, setRecent] = useState<IndexerSplit[]>([]);
  const [idIndex, setIdIndex] = useState<{ mappings: Record<string, string>; purposes: Record<string, string> }>({ mappings: {}, purposes: {} });

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetchStats().then((s) => alive && setStats(s));
      fetchRecentSplits().then((r) => alive && setRecent(r));
      fetchIdIndex().then((i) => alive && setIdIndex(i));
    };
    load();
    // Stats live on-chain — poll so the landing page updates without a reload.
    const id = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const live = !!stats && stats.splitsCreated > 0;

  return (
    <div className="bg-surface">
      {/* Halftone Hero Stage */}
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-right bg-no-repeat opacity-90"
          style={{ backgroundImage: "url('/hero-halftone.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface via-surface/90 to-surface/20 md:via-surface/80 md:to-transparent"
        />
        <div className="relative z-10 mx-auto flex min-h-[460px] max-w-[1440px] flex-col justify-center px-4 py-16 md:min-h-[620px] md:px-16">
          <div className="max-w-[620px] space-y-6">
            <h1 className="text-[44px] font-black leading-[1.02] tracking-[-1.8px] text-ink md:text-[72px] md:leading-[73px]">
              One payment.
              <br />
              Split on-chain.
            </h1>
            <p className="max-w-[520px] text-[16px] leading-[26px] text-subtle md:text-[18px] md:leading-[27px]">
              Collect group shares in tUSD8 on QDay Aevum Testnet. Share one link, settle
              automatically when everyone pays, or refund on timeout.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/split/new"
                className="inline-flex items-center justify-center rounded-[4px] bg-action px-6 py-3.5 text-[15px] font-semibold text-white shadow-card transition-colors hover:bg-blue-600"
              >
                Start a split
              </Link>
              <Link
                href="/api-playground"
                className="inline-flex items-center justify-center rounded-[4px] border border-line bg-surface px-[22px] py-3.5 text-[15px] font-semibold text-ink transition-colors hover:bg-canvas"
              >
                Open API Playground
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto max-w-[1440px] px-4 py-7 md:px-16">
          <div className="grid grid-cols-2 gap-6 md:flex md:items-center md:justify-between">
            <StatItem label="Splits created" value={stats ? stats.splitsCreated.toLocaleString() : "…"} live={live} />
            <StatItem label="tUSD8 distributed" value={stats ? `${fmtUsd(stats.totalDistributed)} tUSD8` : "…"} live={live} />
            <StatItem label="Active splits" value={stats ? String(stats.activeSplits) : "…"} live={live} />
            <StatItem label="Settlement finality" value="~1.4s · QDay Aevum" />
          </div>
          {!live && (
            <p className="mt-3 text-xs text-subtle">
              {stats
                ? "Indexer connected — stats go live with the first on-chain split."
                : "Indexer offline — live stats unavailable right now."}
            </p>
          )}
        </div>
      </section>

      {/* Two Surfaces */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-[1440px] px-4 py-14 md:px-16">
          <h2 className="text-[26px] font-black tracking-[-0.8px] text-ink md:text-[32px]">
            Built for shared bills and autonomous agents.
          </h2>
          <div className="mt-7 grid gap-6 md:grid-cols-2">
            <div className="flex flex-col items-start gap-3.5 rounded-[8px] border border-line bg-canvas p-7 shadow-card">
              <span className="text-[12px] font-semibold text-action">
                Free UI · 2 to 10 participants
              </span>
              <h3 className="text-[22px] font-extrabold text-ink">Shared bills for people</h3>
              <p className="text-[15px] leading-[23px] text-subtle">
                Set equal or custom percentage shares, share a QR or link, and let SplitVault
                distribute funds once every share lands.
              </p>
              <Link
                href="/split/new"
                className="mt-1 inline-flex items-center rounded-[4px] border border-line bg-surface px-4 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-canvas"
              >
                Create a split
              </Link>
            </div>

            <div className="flex flex-col items-start gap-3.5 rounded-[8px] border border-line bg-ink p-7 shadow-card">
              <span className="text-[12px] font-semibold text-[#9CA3AF]">
                0.01 tUSD8 per request · 0.50 cap
              </span>
              <h3 className="text-[22px] font-extrabold text-white">x402 API for AI agents</h3>
              <p className="text-[15px] leading-[23px] text-[#D1D5DB]">
                Call POST /splits, handle HTTP 402 payment automatically with scoped session keys,
                and revoke access anytime.
              </p>
              <Link
                href="/api-playground"
                className="mt-1 inline-flex items-center rounded-[4px] bg-action px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-600"
              >
                Try API Playground
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto max-w-[1440px] px-4 py-14 md:px-16">
          <span className="text-[12px] font-semibold text-action">How it works</span>
          <h2 className="mt-2 text-[26px] font-black tracking-[-0.8px] text-ink md:text-[32px]">
            Three steps from bill to settled.
          </h2>
          <div className="mt-7 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Create the split",
                body: "Pick participants and percentage shares, and optionally a receiver — like a merchant who gets the whole pot while friends chip in. SplitPay submits the createSplit call to SplitVault for you.",
              },
              {
                step: "02",
                title: "Everyone deposits",
                body: "Share the link or QR. Each participant deposits their share in tUSD8 straight into escrow — the vault holds the funds, nobody (not even SplitPay) can touch them mid-split.",
              },
              {
                step: "03",
                title: "Auto-settle or refund",
                body: "When all deposits land, the creator distributes in one transaction — everyone gets their share instantly (~1.4s finality). If the deadline passes with unpaid shares, remaining funds are refunded on-chain.",
              },
            ].map((s) => (
              <div key={s.step} className="flex flex-col gap-3 rounded-[8px] border border-line bg-surface p-7 shadow-card">
                <span className="text-[13px] font-black tracking-[2px] text-action">{s.step}</span>
                <h3 className="text-[19px] font-extrabold text-ink">{s.title}</h3>
                <p className="text-[14px] leading-[22px] text-subtle">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Splits Ledger */}
      <section className="bg-surface">
        <div className="mx-auto max-w-[1440px] px-4 py-12 md:px-16">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[22px] font-extrabold text-ink">
              Recent on-chain activity
              {recent.length > 0 && (
                <span className="rounded-[4px] bg-paid-bg px-2 py-0.5 text-[11px] font-semibold text-paid-fg">
                  live
                </span>
              )}
            </h2>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-line bg-surface">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-[12px] font-semibold text-subtle">
                  <th className="px-5 py-3 font-semibold">Purpose</th>
                  <th className="px-5 py-3 font-semibold">Participants</th>
                  <th className="px-5 py-3 font-semibold">Amount</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Tx Hash</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-subtle">
                      No splits indexed yet — create the first one.
                    </td>
                  </tr>
                ) : (
                  recent.map((s) => {
                    const publicId = idIndex.mappings[s.id] ?? s.id;
                    return (
                    <tr key={s.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-3.5">
                        <Link href={`/split/${publicId}`} className="text-[14px] font-semibold text-ink hover:text-action">
                          {idIndex.purposes[s.id] || `Split #${s.id}`}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 text-[14px] text-subtle">{s.participantCount} participants</td>
                      <td className="px-5 py-3.5 text-[14px] font-semibold text-ink">{fmtUsd(s.totalAmount)} tUSD8</td>
                      <td className="px-5 py-3.5"><StatusBadge status={s.status} /></td>
                      <td className="px-5 py-3.5">
                        <TxLink hash={s.deposits[0]?.txHash ?? ""} />
                        <span className="ml-2 text-xs text-subtle">by {short(s.creator)}</span>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatItem({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-[12px] font-semibold text-subtle">
        {live && (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-paid-fg opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-paid-fg" />
          </span>
        )}
        {label}
      </div>
      <div className="text-[22px] font-extrabold tracking-tight text-ink">{value}</div>
    </div>
  );
}
