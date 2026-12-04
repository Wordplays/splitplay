"use client";

import { useState } from "react";
import { TopNav, Footer } from "@/components/nav";
import { API_URL, INDEXER_URL } from "@/lib/api";

/**
 * x402 API Playground — design export Screen 5.
 * Live console visualizes the pay-per-use x402 sequence against the real API.
 */
export default function PlaygroundPage() {
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [spent, setSpent] = useState(0);
  const [mode, setMode] = useState<"live" | "schema">("live");

  const FEE = 0.01;
  const CAP = 0.5;

  function add(line: string) {
    setLog((l) => [...l, line]);
  }

  async function run() {
    setRunning(true);
    setLog([]);
    try {
      add(`→ POST ${API_URL}/splits`);
      const res = await fetch(`${API_URL}/splits`, {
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
        const challenge = await res.json();
        add(`← 402 Payment Required (${challenge.accepts?.[0]?.maxAmountRequired ?? FEE} tUSD8)`);
        add(`→ paying ${FEE} tUSD8 via x402 session key…`);
        add("ℹ x402 facilitator not wired yet (starter-kit endpoint pending).");
        add("ℹ When enabled, the X-PAYMENT header is attached and the request retried automatically.");
        add(`← would retry POST /splits with X-PAYMENT header…`);
      } else if (res.ok) {
        const data = await res.json();
        add(`← 201 Created: split ${data.splitId ?? "?"} (tx ${data.txHash?.slice(0, 10)}…)`);
        setSpent((s) => Math.min(CAP, s + FEE));
      } else {
        const data = await res.json().catch(() => ({}));
        add(`← ${res.status}: ${data.error ?? data.detail ?? "error"}`);
        if (data.detail) add(`   ${String(data.detail).slice(0, 140)}`);
      }
    } catch (e) {
      add(`✗ API unreachable at ${API_URL} — start apps/api (bun run dev).`);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
        <h1 className="text-2xl font-semibold tracking-tight">x402 API Playground</h1>
        <p className="mt-1 max-w-xl text-sm text-subtle">
          Call SplitPay endpoints live. Watch an agent pay 0.01 tUSD8 per request via HTTP 402.
        </p>

        <div className="mt-5 flex gap-1 rounded-lg border border-line bg-surface p-1 w-fit">
          <button onClick={() => setMode("live")} className={`rounded-md px-3 py-1.5 text-sm ${mode === "live" ? "bg-ink text-white" : "text-subtle"}`}>
            With wallet (x402)
          </button>
          <button onClick={() => setMode("schema")} className={`rounded-md px-3 py-1.5 text-sm ${mode === "schema" ? "bg-ink text-white" : "text-subtle"}`}>
            Schema only
          </button>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {/* Endpoint docs */}
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-center gap-2">
                <span className="rounded bg-action/10 px-2 py-0.5 mono text-xs font-semibold text-action">POST</span>
                <span className="mono text-sm">/splits</span>
              </div>
              <p className="mt-2 text-sm text-subtle">
                Create an on-chain split. Returns 402 Payment Required until the x402 payment header is attached.
              </p>
              <pre className="mono mt-3 overflow-x-auto rounded-lg bg-canvas p-3 text-xs">{`{
  "purpose": "Agent GPU Batch",
  "totalAmount": "15.50",
  "participants": [
    { "address": "0x…", "weightBps": 5000 },
    { "address": "0x…", "weightBps": 5000 }
  ],
  "expirySeconds": 86400
}`}</pre>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2">
                <span className="rounded bg-paid-bg px-2 py-0.5 mono text-xs font-semibold text-paid-fg">GET</span>
                <span className="mono text-sm">/splits/:id</span>
              </div>
              <p className="mt-2 text-sm text-subtle">
                Fetch live split state, participant payment status, and settlement tx hash.
                Try it against the indexer at <span className="mono">{INDEXER_URL}/splits/1</span>.
              </p>
            </div>
          </div>

          {/* Run panel */}
          <div className="card flex flex-col p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Run panel</h3>
              <span className="rounded bg-canvas px-2 py-1 text-xs text-subtle">
                {API_URL.replace(/^https?:\/\//, "")}
              </span>
            </div>
            <button onClick={run} disabled={running || mode === "schema"} className="btn-primary mt-3">
              {running ? "Running…" : mode === "live" ? "Send POST /splits (pays 0.01 tUSD8)" : "Schema only — no run"}
            </button>

            <h4 className="mt-5 text-sm font-medium">x402 Sequence Log</h4>
            <div className="mono mt-2 min-h-[180px] flex-1 overflow-y-auto rounded-lg bg-ink p-3 text-xs leading-relaxed text-[#9FE8FF]">
              {log.length === 0 ? (
                <span className="text-[#666]">// run a request to see the 402 → payment → retry sequence</span>
              ) : (
                log.map((l, i) => <div key={i}>{l}</div>)
              )}
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-sm">
                <span className="text-subtle">Session spend</span>
                <span className="mono">{spent.toFixed(2)} / {CAP.toFixed(2)} tUSD8</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-action" style={{ width: `${(spent / CAP) * 100}%` }} />
              </div>
              <p className="mt-2 text-xs text-subtle">
                This playground is itself an agent client using session keys with a 0.5 tUSD8 cap.
              </p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
