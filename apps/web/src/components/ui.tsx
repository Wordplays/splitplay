"use client";

import { short } from "@/lib/wallet";
import { useNow } from "./useNow";

const BADGES: Record<string, { label: string; cls: string }> = {
  waiting: { label: "Waiting", cls: "bg-waiting-bg text-waiting-fg" },
  settled: { label: "Settled", cls: "bg-paid-bg text-paid-fg" },
  refunded: { label: "Refunded", cls: "bg-canvas text-subtle border border-line" },
  expired: { label: "Expired", cls: "bg-error-bg text-error-fg" },
};

export function StatusBadge({ status }: { status: string | undefined | null }) {
  const b = BADGES[status ?? ""] ?? { label: status ?? "—", cls: "bg-canvas text-subtle border border-line" };
  return <span className={`inline-flex items-center rounded-[4px] px-[10px] py-[4px] text-[12px] font-semibold ${b.cls}`}>{b.label}</span>;
}

/** Address chip: truncated, copyable, explorer-linked. */
export function AddressChip({ address, me }: { address: string; me?: boolean }) {
  return (
    <span className="mono inline-flex items-center gap-1.5 text-ink">
      {short(address)}
      {me && <span className="rounded bg-canvas px-1 text-[11px] text-subtle">(You)</span>}
      <button
        onClick={() => navigator.clipboard.writeText(address)}
        title="Copy address"
        className="text-subtle transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="4.5" y="4.5" width="7" height="7" rx="1.5" />
          <path d="M9.5 4.5v-1.5a1.5 1.5 0 0 0-1.5-1.5h-4A1.5 1.5 0 0 0 2.5 3v4A1.5 1.5 0 0 0 4 8.5h.5" />
        </svg>
      </button>
    </span>
  );
}

/** Tx hash truncated with explorer link. */
export function TxLink({ hash, className = "" }: { hash: string; className?: string }) {
  if (!hash || hash === "0x0") return null;
  return (
    <a
      href={`https://explorer-test.qday.info/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
      className={`mono inline-flex items-center gap-1 text-action hover:underline ${className}`}
    >
      {short(hash, 6)}
      <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M4.5 2H2v8h8V7.5M7 2h3v3M10 2 5.5 6.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}

/** Live-ticking countdown "18h 42m left". Turns red under 1h. */
export function Countdown({ expiresAt }: { expiresAt: number }) {
  const now = useNow(1000);
  const left = expiresAt * 1000 - now;
  if (left <= 0) return <span className="text-error-fg">expired</span>;
  const h = Math.floor(left / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  const txt = h > 0 ? `${h}h ${m}m left` : `${m}m ${s}s left`;
  return <span className={h < 1 ? "text-error-fg" : "text-subtle"}>{txt}</span>;
}
