"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useWallet, short } from "@/lib/wallet";

const NAV_LINKS = [
  { href: "/split/new", label: "Start a split" },
  { href: "/splits", label: "My splits" },
  { href: "/api-playground", label: "API Playground" },
  { href: "/settings/safety", label: "Safety" },
];

/** Top navigation — mirrors "MI TopNav" from docs/splitpay-ui-export.html. */
export function TopNav() {
  const pathname = usePathname();
  const { address, connect, connecting, hasWallet } = useWallet();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 md:px-16">
        <div className="flex items-center gap-10">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[4px] bg-ink">
              <svg viewBox="0 0 14 14" className="h-[14px] w-[14px] overflow-visible" fill="none">
                <path
                  d="M1.555 1.203q-.212 .072-.338 .294-.028 .058-.028 .28l-.013 2.998 .027 .096q.086 .212 .294 .324 .099 .041 .253 .041 .154 0 .253-.041 .208-.112 .294-.324 .027-.069 .027-.195 0-.127 0-.715v-.796l1.819 1.818q1.835 1.822 1.921 1.918 .293 .407 .348 .94 .014 .195 .014 2.659v2.157q0 .321 .034 .407 .038 .082 .12 .167 .085 .082 .188 .133 .106 .048 .232 .048 .126 0 .229-.048 .106-.051 .188-.133 .085-.085 .12-.167 .037-.086 .037-.435v-4.272q0-.574-.027-.769 0-.14-.058-.321v-.014q-.11-.434-.321-.773-.113-.181-.223-.321-.14-.181-.56-.601l-3.22-3.234h.796q.588 0 .715 0 .126 0 .195-.027 .212-.086 .324-.294 .041-.099 .041-.253 0-.099-.006-.14-.007-.041-.035-.113-.044-.082-.136-.164-.089-.085-.175-.12-.082-.037-.307-.037h-1.385q-1.568 0-1.637 .027zM9.129 1.203q-.099 .045-.191 .13-.089 .082-.126 .161-.035 .075-.041 .116-.007 .041-.007 .14 0 .154 .041 .253 .113 .208 .324 .294 .069 .027 .195 .027 .127 0 .715 0h.796l-1.289 1.289q-1.285 1.302-1.329 1.387-.041 .083-.041 .236 0 .154 .034 .24 .038 .082 .133 .181 .099 .095 .181 .133 .086 .034 .24 .034 .154 0 .236-.041 .085-.044 1.387-1.329l1.289-1.289v.796q0 .588 0 .715 0 .126 .027 .195 .086 .212 .294 .324 .099 .041 .253 .041 .154 0 .253-.041 .208-.112 .294-.324l.027-.096v-3.206l-.041-.086q-.044-.068-.123-.143-.075-.079-.143-.123l-.086-.041h-3.008q-.239 .013-.294 .027z"
                  fill="#ffffff"
                />
              </svg>
            </span>
            <span className="text-[17px] font-black tracking-tight text-ink">SplitPay</span>
          </Link>

          <nav className="hidden items-center gap-[28px] text-[14px] font-semibold md:flex">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "text-action" : "text-subtle transition-colors hover:text-ink"}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-[12px] font-semibold text-subtle lg:inline">
            QDay Aevum · 44005
          </span>
          {mounted && address ? (
            <span className="rounded-[4px] border border-line bg-canvas px-[14px] py-[8px] text-[13px] font-semibold text-ink">
              {short(address)}
            </span>
          ) : (
            <button
              onClick={connect}
              disabled={!hasWallet || connecting}
              className="btn-action h-auto px-[14px] py-[8px] text-[13px]"
              title={hasWallet ? undefined : "Install MetaMask or any injected wallet"}
            >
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
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-[13px] font-semibold md:px-16">
        <span className="text-subtle">Chain 44005 · QDay Aevum Testnet</span>
        <div className="flex items-center gap-6 text-ink">
          <a href="https://explorer-test.qday.info" target="_blank" rel="noreferrer" className="hover:text-action">
            Explorer
          </a>
          <a href="https://faucet.qday.info" target="_blank" rel="noreferrer" className="hover:text-action">
            Faucet
          </a>
        </div>
      </div>
    </footer>
  );
}
