"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet, short } from "@/lib/wallet";

/** Top navigation — mirrors "MI TopNav" from the design export. */
export function TopNav() {
  const { address, connect, connecting, hasWallet } = useWallet();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-[52px] max-w-6xl items-center justify-between px-4 md:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-md bg-ink">
            <svg viewBox="0 0 14 14" className="h-[14px] w-[14px]" fill="none">
              <path d="M2 3.5H7.5L10 7L7.5 10.5H2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M9.5 3.5H12M9.5 7H12M9.5 10.5H12" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-tight">SplitPay</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-subtle md:flex">
          <Link href="/split/new" className="hover:text-ink">Start a split</Link>
          <Link href="/splits" className="hover:text-ink">My splits</Link>
          <Link href="/api-playground" className="hover:text-ink">API Playground</Link>
          <Link href="/settings/safety" className="hover:text-ink">Safety</Link>
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden rounded-md border border-line px-2 py-1 text-[11px] font-medium text-subtle lg:inline">
            QDay Aevum · 44005
          </span>
          {mounted && address ? (
            <span className="mono rounded-md border border-line px-2.5 py-1.5">{short(address)}</span>
          ) : (
            <button onClick={connect} disabled={!hasWallet || connecting} className="btn-primary btn-sm" title={hasWallet ? undefined : "Install MetaMask or any injected wallet"}>
              {connecting ? "Connecting…" : mounted && !hasWallet ? "No wallet" : "Connect"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line py-6 text-center text-xs text-subtle">
      Chain 44005 · QDay Aevum Testnet ·{" "}
      <a href="https://explorer-test.qday.info" target="_blank" rel="noreferrer" className="underline hover:text-ink">Explorer</a>
      {" · "}
      <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="underline hover:text-ink">Faucet</a>
    </footer>
  );
}
