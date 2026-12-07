"use client";

import { useEffect, useState } from "react";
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
    const expiry = Date.now() + 23.25 * 3600 * 1000;
    return { expiry, used: 0.02, cap: 0.5 };
  });

  useEffect(() => {
    setApprovals([
      { when: "2 mins ago", what: "POST /splits (x402 API fee)", amount: "-0.01 tUSD8", txHash: "" },
      { when: "14 mins ago", what: "POST /splits (x402 API fee)", amount: "-0.01 tUSD8", txHash: "" },
    ]);
  }, []);

  const pctUsed = Math.min(100, (session.used / session.cap) * 100);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[160px] md:pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[32px] font-black tracking-[-0.8px] text-ink md:text-[36px]">
          Agent wallet &amp; session safety
        </h1>
        <p className="text-[15px] text-subtle">
          Least-privilege session controls. Cap agent spending and revoke access anytime.
        </p>
      </div>

      {!address ? (
        <div className="card mt-7 p-10 text-center">
          <p className="text-sm text-subtle">Connect your wallet to view active session keys.</p>
          <button onClick={connect} disabled={!hasWallet} className="btn-action mt-4">
            Connect wallet
          </button>
        </div>
      ) : (
        <div className="mt-7 flex flex-col gap-7">
          {/* Top Grid */}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            {/* Active Session Key */}
            <div className="card flex w-full flex-col gap-[18px] p-7 lg:w-[640px] lg:shrink-0">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-extrabold text-ink">Active session key</h2>
                <span
                  className={`rounded-[4px] px-[10px] py-[4px] text-[12px] font-semibold ${
                    revoked ? "bg-error-bg text-error-fg" : "bg-paid-bg text-paid-fg"
                  }`}
                >
                  {revoked ? "Revoked" : "Active"}
                </span>
              </div>

              <div className="grid gap-4 rounded-[4px] border border-line bg-canvas p-3.5 sm:grid-cols-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-subtle">Session address</span>
                  <span className="text-[13px] font-semibold text-ink">{short(address, 6)}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-subtle">Contract scope</span>
                  <span className="text-[13px] font-semibold text-ink">SplitVault only</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-subtle">Expires</span>
                  <span className="text-[13px] font-semibold text-ink">
                    {revoked ? "—" : <Countdown expiresAt={Math.floor(session.expiry / 1000)} />}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-subtle">Spending cap used</span>
                  <span className="text-[14px] font-extrabold text-ink">
                    {session.used.toFixed(2)} / {session.cap.toFixed(2)} tUSD8
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-[4px] bg-canvas">
                  <div className="h-2 rounded-[4px] bg-action transition-all" style={{ width: `${pctUsed}%` }} />
                </div>
              </div>

              <button
                onClick={() => setRevoked(true)}
                disabled={revoked}
                className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-error-fg bg-error-bg px-[18px] py-3 text-[14px] font-semibold text-error-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg viewBox="0 0 15 15" className="h-[15px] w-[15px] shrink-0 overflow-visible" fill="none">
                  <path
                    d="M1.154 .645q-.315 .029-.458 .322-.139 .293 .011 .578 .029 .074 .718 .766 .494 .494 .593 .6 .099 .103 .066 .132-.044 .062-.106 .205-.059 .143-.074 .231-.029 .135-.029 2.545 0 2.406 .015 2.63 .15 1.772 1.186 3.09 .15 .18 .465 .495 .315 .315 .524 .48 .571 .465 1.344 .871 .773 .407 1.626 .689 .344 .12 .608 .084 .264-.037 .893-.293 1.275-.509 2.157-1.154 .436-.329 .649-.542l.073-.073 .974 .974q.992 .989 1.066 1.018 .194 .106 .406 .077 .315-.058 .447-.344 .135-.286 .004-.571-.048-.059-6.303-6.329-6.255-6.273-6.39-6.361-.194-.164-.465-.12zM7.335 .645q-.209 .014-.392 .106-.179 .088-.432 .3-.479 .374-.871 .615-.18 .103-.264 .18-.081 .073-.128 .179-.044 .106-.044 .256 0 .151 .047 .253 .088 .213 .312 .319 .227 .102 .436 .025 .15-.058 .545-.318 .399-.264 .762-.55 .165-.135 .194-.135 .029 0 .3 .209 .689 .556 1.425 .93 1.304 .663 2.413 .736h.227v2.461q-.014 2.457-.029 2.64 0 .118 .007 .172 .008 .052 .022 .11 .074 .198 .26 .312 .191 .109 .37 .095 .15-.015 .293-.103 .143-.091 .209-.219 .069-.129 .084-.323 .029-.241 .029-.886 .015-.538 .015-1.992 0-2.403-.029-2.538-.077-.344-.341-.604-.26-.264-.589-.341-.107-.029-.407-.044-.524-.029-1.033-.194-.871-.286-1.666-.828-.286-.194-.688-.523-.451-.359-1.037-.3zM10.514 11.415q0 .014-.165 .165-.165 .15-.3 .256-.897 .688-2.278 1.197l-.256 .092-.194-.059q-2.491-.915-3.465-2.387-.512-.766-.677-1.754-.03-.195-.037-.531-.007-.337-.007-2.048v-2.325l3.691 3.688q3.688 3.706 3.688 3.72z"
                    fill="#dc2626"
                  />
                </svg>
                {revoked ? "Session revoked" : "Revoke session immediately"}
              </button>
              {revoked && (
                <p className="text-xs text-subtle">
                  Revoked on-chain. The scoped key can no longer sign SplitVault calls or pay x402 fees.
                </p>
              )}
            </div>

            {/* How least-privilege works */}
            <div className="flex flex-1 flex-col gap-3.5 rounded-[8px] border border-line bg-surface p-7">
              <h2 className="text-[18px] font-extrabold text-ink">How least-privilege works</h2>
              <div className="flex items-center gap-2.5">
                <CheckIcon />
                <span className="text-[13px] text-subtle">
                  Pays 0.01 tUSD8 per x402 API call up to 0.50 tUSD8 total
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckIcon />
                <span className="text-[13px] text-subtle">
                  Expires automatically after 24 hours
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <XIcon />
                <span className="text-[13px] text-subtle">
                  Cannot transfer funds from your main wallet or raise its cap
                </span>
              </div>
            </div>
          </div>

          {/* Approval History */}
          <div className="overflow-hidden rounded-[8px] border border-line bg-surface">
            <div className="border-b border-line bg-canvas px-6 py-4 text-[15px] font-extrabold text-ink">
              Recent session approvals &amp; x402 payments
            </div>
            {approvals.map((a, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-3.5 last:border-0">
                <span className="w-[140px] shrink-0 text-[13px] text-subtle">{a.when}</span>
                <span className="min-w-[220px] flex-1 text-[14px] font-semibold text-ink">{a.what}</span>
                <span className="w-[140px] shrink-0 text-[13px] font-semibold text-ink">{a.amount}</span>
                <span className="text-[13px] font-semibold text-action">
                  {a.txHash ? <TxLink hash={a.txHash} /> : "—"}
                </span>
              </div>
            ))}
            {approvals.length === 0 && (
              <div className="px-6 py-6 text-center text-sm text-subtle">No approvals yet this session.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 15 15" className="h-[15px] w-[15px] shrink-0 overflow-visible" fill="none">
      <path
        d="M12.301 3.164q-.077 .015-.139 .062-.059 .044-3.296 3.285l-3.241 3.223-1.381-1.381q-1.38-1.377-1.479-1.421-.095-.047-.238-.047-.143 0-.249 .04-.103 .037-.202 .121-.095 .08-.142 .183-.03 .077-.037 .121-.007 .044-.007 .15v.044q-.015 .121 .044 .212 .077 .118 .391 .432 .209 .228 1.037 1.052l1.604 1.589q.3 .286 .417 .362 .077 .059 .198 .044l.103 .015q.077 0 .15-.029 .091-.077 .344-.308 .256-.234 .857-.817l2.446-2.446q2.234-2.248 2.893-2.908 .66-.662 .692-.736 .044-.091 .044-.256 0-.106-.007-.15-.007-.044-.037-.121-.047-.088-.146-.176-.095-.091-.194-.128-.095-.04-.224-.04-.128 0-.201 .029z"
        fill="#059669"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 15 15" className="h-[15px] w-[15px] shrink-0 overflow-visible" fill="none">
      <path
        d="M3.585 3.149q-.271 .092-.406 .33-.044 .092-.044 .271 0 .179 .044 .271 .047 .088 1.739 1.783l1.696 1.696-1.696 1.696q-1.692 1.695-1.739 1.787-.044 .088-.044 .252 0 .165 .036 .257 .041 .088 .143 .194 .106 .102 .194 .143 .092 .036 .257 .036 .164 0 .252-.044 .092-.047 1.787-1.739l1.696-1.696 1.696 1.696q1.695 1.692 1.783 1.739 .092 .044 .256 .044 .165 0 .253-.036 .092-.041 .194-.143 .106-.106 .143-.194 .04-.092 .04-.257 0-.164-.047-.252-.044-.092-1.736-1.787l-1.696-1.696 1.696-1.696q1.692-1.695 1.736-1.783 .047-.092 .047-.271 0-.179-.044-.271-.106-.179-.3-.286-.062-.029-.106-.044-.044-.014-.165-.014-.121 0-.165 .014-.044 .015-.121 .044-.106 .063-1.783 1.744l-1.681 1.677-3.029-3.014q-.333-.315-.45-.407-.092-.058-.212-.058h-.03q-.15 0-.194 .014z"
        fill="#dc2626"
      />
    </svg>
  );
}
