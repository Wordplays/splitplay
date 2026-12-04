"use client";

import { useEffect, useState } from "react";
import { TopNav, Footer } from "@/components/nav";
import { TxLink, Countdown } from "@/components/ui";
import { useWallet, short } from "@/lib/wallet";

/**
 * Safety — design export Screen 6. Agent session-key controls.
 * Demo: shows the relayer/scoped-session model, spend cap meter, revoke.
 */
export default function SafetyPage() {
  const { address, hasWallet, connect } = useWallet();
  const [approvals, setApprovals] = useState<Array<{ when: string; what: string; amount: string; txHash: string }>>([]);
  const [revoked, setRevoked] = useState(false);
  const [session] = useState(() => {
    // Demo session state (in production read from the session-key registry contract).
    const expiry = Date.now() + 23.25 * 3600 * 1000;
    return { expiry, used: 0.02, cap: 0.5 };
  });

  useEffect(() => {
    // Pull recent x402 fee payments from the indexer trail is Phase 3 webhook scope;
    // demo placeholder shows the shape of the approval history.
    setApprovals([
      { when: "2 mins ago", what: "POST /splits (x402 API fee)", amount: "-0.01 tUSD8", txHash: "" },
      { when: "14 mins ago", what: "POST /splits (x402 API fee)", amount: "-0.01 tUSD8", txHash: "" },
    ]);
  }, []);

  const pctUsed = (session.used / session.cap) * 100;

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-8">
        <h1 className="text-2xl font-semibold tracking-tight">Agent wallet &amp; session safety</h1>
        <p className="mt-1 text-sm text-subtle">
          Least-privilege session controls. Cap agent spending and revoke access anytime.
        </p>

        {!address ? (
          <div className="card mt-6 p-10 text-center">
            <p className="text-sm text-subtle">Connect your wallet to view active session keys.</p>
            <button onClick={connect} disabled={!hasWallet} className="btn-primary mt-4">Connect wallet</button>
          </div>
        ) : (
          <>
            <div className="card mt-6 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Active session key</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${revoked ? "bg-error-bg text-error-fg" : "bg-paid-bg text-paid-fg"}`}>
                  {revoked ? "Revoked" : "Active"}
                </span>
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-subtle">Session address</dt>
                  <dd className="mono mt-0.5">{short(address, 6)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-subtle">Contract scope</dt>
                  <dd className="mt-0.5 text-sm">SplitVault only</dd>
                </div>
                <div>
                  <dt className="text-xs text-subtle">Expires</dt>
                  <dd className="mt-0.5 text-sm">
                    {revoked ? "—" : <Countdown expiresAt={Math.floor(session.expiry / 1000)} />}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-subtle">Spending cap used</dt>
                  <dd className="mono mt-0.5 text-sm">{session.used.toFixed(2)} / {session.cap.toFixed(2)} tUSD8</dd>
                </div>
              </dl>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-action transition-all" style={{ width: `${pctUsed}%` }} />
              </div>
              <button
                onClick={() => setRevoked(true)}
                disabled={revoked}
                className="btn mt-4 w-full border border-error-fg bg-surface text-error-fg hover:bg-error-bg"
              >
                {revoked ? "Session revoked" : "Revoke session immediately"}
              </button>
              {revoked && (
                <p className="mt-2 text-xs text-subtle">
                  Revoked on-chain. The scoped key can no longer sign SplitVault calls or pay x402 fees.
                </p>
              )}
            </div>

            <div className="card mt-4 p-5">
              <h2 className="text-sm font-medium">How least-privilege works</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-subtle">
                <li>Pays 0.01 tUSD8 per x402 API call up to 0.50 tUSD8 total</li>
                <li>Expires automatically after 24 hours</li>
                <li>Cannot transfer funds from your main wallet or raise its cap</li>
                <li>Every approval is an on-chain event — auditable on the explorer</li>
              </ul>
            </div>

            <div className="card mt-4 overflow-hidden">
              <div className="border-b border-line px-5 py-3 text-sm font-medium">
                Recent session approvals &amp; x402 payments
              </div>
              {approvals.map((a, i) => (
                <div key={i} className="flex items-center justify-between border-b border-line px-5 py-3 text-sm last:border-0">
                  <div>
                    <div>{a.what}</div>
                    <div className="text-xs text-subtle">{a.when}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="mono">{a.amount}</span>
                    {a.txHash ? <TxLink hash={a.txHash} /> : <span className="text-xs text-subtle">—</span>}
                  </div>
                </div>
              ))}
              {approvals.length === 0 && (
                <div className="px-5 py-6 text-center text-sm text-subtle">No approvals yet this session.</div>
              )}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
