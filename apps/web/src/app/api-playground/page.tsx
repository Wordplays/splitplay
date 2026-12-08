"use client";

import { useState } from "react";
import { API_URL } from "@/lib/api";

/**
 * x402 API Playground — design export Screen 5.
 * Live console visualizes the pay-per-use x402 sequence against the real API.
 */

type Line = { text: string; tone: "warn" | "info" | "ok" | "err" };

export default function PlaygroundPage() {
  const [log, setLog] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [spent, setSpent] = useState(0.03);
  const [mode, setMode] = useState<"live" | "schema">("live");

  const FEE = 0.01;
  const CAP = 0.5;

  function add(text: string, tone: Line["tone"] = "info") {
    setLog((l) => [...l, { text, tone }]);
  }

  async function run() {
    setRunning(true);
    setLog([]);
    try {
      add(`POST /splits (via server proxy) -> ...`);
      const res = await fetch(`/api/splits`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          purpose: "Agent GPU Batch",
          totalAmount: "15.50",
          participants: [
            { address: "0x0000000000000000000000000000000000000000", weightBps: 5000 },
            { address: "0x0000000000000000000000000000000000000001", weightBps: 5000 },
          ],
          expirySeconds: 86400,
        }),
      });

      if (res.status === 402) {
        const challenge = await res.json().catch(() => ({}));
        add(`POST /splits -> 402 Payment Required (${challenge.accepts?.[0]?.maxAmountRequired ?? FEE} tUSD8)`, "warn");
        add(`Paying ${FEE} tUSD8 via x402 session key...`, "info");
        add("x402 facilitator not wired yet (starter-kit endpoint pending).", "warn");
        add("When enabled, the X-PAYMENT header is attached and the request is retried automatically.", "info");
        add("Would retry POST /splits with X-PAYMENT header...", "info");
      } else if (res.ok) {
        const data = await res.json();
        add(`201 Created: split ${data.splitId ?? "?"} (tx ${String(data.txHash ?? "").slice(0, 10)}…)`, "ok");
        setSpent((s) => Math.min(CAP, Number((s + FEE).toFixed(2))));
      } else {
        const data = await res.json().catch(() => ({}));
        add(`${res.status}: ${data.error ?? data.detail ?? "error"}`, "err");
        if (data.detail) add(String(data.detail).slice(0, 140), "err");
      }
    } catch {
      add(`API unreachable at ${API_URL} — start apps/api (bun run dev).`, "err");
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-12 md:px-[120px] md:pb-16">
      <div className="flex flex-col gap-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[32px] font-black tracking-[-0.8px] text-ink md:text-[36px]">
              x402 API Playground
            </h1>
            <p className="text-[15px] text-subtle">
              Call SplitPay endpoints live. Watch an agent pay 0.01 tUSD8 per request via HTTP 402.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-[4px] border border-line bg-surface px-3.5 py-2">
            <KeyIcon />
            <span className="text-[13px] font-semibold text-ink">Session cap: 0.50 tUSD8</span>
          </div>
        </div>

        {/* Columns */}
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
          {/* Docs */}
          <div className="flex w-full flex-col gap-4 lg:w-[560px] lg:shrink-0">
            <div className="flex flex-col gap-3 rounded-[8px] border border-line bg-surface p-[22px]">
              <div className="flex items-center gap-[10px]">
                <span className="rounded-[4px] bg-action px-2 py-1 text-[11px] font-bold text-white">POST</span>
                <span className="text-[15px] font-extrabold text-ink">/splits</span>
              </div>
              <p className="text-[13px] leading-[19px] text-subtle">
                Create an on-chain split. Returns 402 Payment Required until x402 header is attached.
              </p>
              <div className="rounded-[4px] border border-line bg-canvas p-3.5">
                <pre className="mono whitespace-pre text-[12px] leading-[17px] text-ink">{`{
  "purpose": "Agent GPU Batch",
  "totalAmount": "15.50",
  "expiryHours": 24
}`}</pre>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-[8px] border border-line bg-surface p-[22px]">
              <div className="flex items-center gap-[10px]">
                <span className="rounded-[4px] bg-ink px-2 py-1 text-[11px] font-bold text-white">GET</span>
                <span className="text-[15px] font-extrabold text-ink">/splits/:id</span>
              </div>
              <p className="text-[13px] leading-[19px] text-subtle">
                Fetch live split state, participant payment status, and settlement tx hash.
              </p>
              <div className="rounded-[4px] border border-line bg-canvas p-3.5">
                <pre className="mono whitespace-pre text-[12px] leading-[17px] text-ink">{`{
  "id": "0x4a91…e302",
  "status": "settled",
  "txHash": "0x8a4f…21c9"
}`}</pre>
              </div>
            </div>
          </div>

          {/* Run panel */}
          <div className="card flex flex-1 flex-col gap-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] font-extrabold text-ink">Run live request</h2>
              <div className="flex gap-1 rounded-[4px] border border-line bg-canvas p-1">
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`rounded-[4px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    mode === "live" ? "bg-ink text-white" : "text-subtle hover:text-ink"
                  }`}
                >
                  With wallet (x402)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("schema")}
                  className={`rounded-[4px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    mode === "schema" ? "bg-ink text-white" : "text-subtle hover:text-ink"
                  }`}
                >
                  Schema only
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={run}
              disabled={running || mode === "schema"}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-action px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PlayIcon />
              {running
                ? "Running…"
                : mode === "live"
                  ? "Send POST /splits (pays 0.01 tUSD8)"
                  : "Schema only — no run"}
            </button>

            <div className="flex flex-col gap-2 rounded-[4px] bg-ink p-[18px]">
              <div className="text-[12px] font-semibold text-[#9CA3AF]">x402 Sequence Log</div>
              {log.length === 0 ? (
                <div className="mono text-[12px] text-[#666666]">
                  // run a request to see the 402 → payment → retry sequence
                </div>
              ) : (
                log.map((l, i) => (
                  <div
                    key={i}
                    className={`mono text-[12px] ${
                      l.tone === "warn"
                        ? "text-[#FBBF24]"
                        : l.tone === "ok"
                          ? "text-[#34D399]"
                          : l.tone === "err"
                            ? "text-[#F87171]"
                            : "text-[#93C5FD]"
                    }`}
                  >
                    {l.text}
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col gap-2 rounded-[4px] border border-line bg-canvas p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink">
                  You&apos;ve spent {spent.toFixed(2)} tUSD8 this session
                </span>
                <span className="text-[12px] font-semibold text-subtle">Cap: {CAP.toFixed(2)} tUSD8</span>
              </div>
              <div className="h-[6px] w-full overflow-hidden rounded-[3px] bg-line">
                <div
                  className="h-[6px] rounded-[3px] bg-action transition-all"
                  style={{ width: `${Math.min(100, (spent / CAP) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function KeyIcon() {
  return (
    <svg viewBox="0 0 14 14" className="h-[14px] w-[14px] shrink-0 overflow-visible" fill="none">
      <path
        d="M12.151 .602q-.096 .013-.168 .051-.068 .034-2.717 2.673-2.645 2.638-2.659 2.638-.014 0-.14-.085-.28-.181-.643-.335-.687-.294-1.449-.294-.762 0-1.449 .294-.797 .335-1.364 .96-.567 .622-.813 1.429-.247 .803-.12 1.658 .072 .502 .287 .994 .219 .489 .54 .869 .909 1.076 2.311 1.329 .181 .041 .608 .041 .427 0 .608-.041 1.402-.253 2.311-1.329 .267-.311 .461-.701 .199-.393 .308-.814 .185-.741 .051-1.531-.133-.793-.567-1.435l-.113-.168 1.61-1.61 1.063 1.063 .167 .082q.171 .072 .274 .099 .106 .028 .267 .021 .16-.007 .287-.034 .153-.041 .239-.086 .096-.068 .294-.249 .14-.127 .588-.588 .574-.561 .676-.673 .106-.113 .147-.223 .141-.294 .127-.594-.014-.305-.181-.568-.069-.085-.574-.605l-.503-.516 .421-.42q.276-.294 .355-.376 .079-.086 .106-.157 .068-.209-.003-.397-.069-.191-.243-.301-.174-.112-.4-.071zM11.549 3.626l.448 .462-1.203 1.217-.937-.937 .616-.601q.601-.602 .608-.602 .007 0 .468 .461zM4.748 6.453q.57 .086 1.032 .38 .465 .293 .772 .755 .462 .701 .441 1.541-.02 .838-.526 1.497-.448 .575-1.101 .841-.649 .263-1.343 .175-.69-.093-1.265-.54-.488-.376-.748-.923-.26-.547-.26-1.149 0-.601 .28-1.162 .281-.56 .797-.936 .519-.38 1.148-.479 .154-.027 .393-.027 .239 0 .38 .027z"
        fill="#0066ff"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 14 14" className="h-[14px] w-[14px] shrink-0 overflow-visible" fill="none">
      <path
        d="M3.753 1.203q-.533 .099-.919 .492-.383 .39-.469 .909-.027 .154-.027 4.396 0 4.242 .027 4.396 .086 .519 .475 .909 .534 .547 1.32 .519 .195-.013 .341-.048 .147-.037 .315-.106 .126-.058 3.589-2.078 3.466-2.023 3.637-2.136 .235-.154 .417-.383 .184-.232 .273-.506 .092-.273 .092-.567 0-.294-.085-.574-.195-.533-.656-.855-.113-.082-3.6-2.112-3.486-2.03-3.612-2.102-.25-.127-.551-.168-.3-.041-.567 .014zM4.313 2.393q.124 .044 3.63 2.095 3.511 2.051 3.559 2.102 .047 .048 .105 .157 .028 .072 .041 .12 .014 .048 .014 .133 0 .085-.014 .133-.013 .048-.041 .12-.058 .109-.116 .167-.054 .055-3.616 2.13-3.562 2.071-3.667 2.098-.106 .028-.206 .014-.321-.072-.447-.335l-.041-.099v-8.456l.041-.099q.099-.209 .321-.291 .226-.085 .437 .011z"
        fill="#ffffff"
      />
    </svg>
  );
}
