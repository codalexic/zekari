"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AuditEntry } from "@zekari/shared";
import { GATEWAY_URL } from "@/lib/api";
import { explorerTxUrl, formatTime, isRealSolanaTx } from "@/lib/format";

type Row = AuditEntry & { anchored_seq?: number | null };
type Verify = { ok: boolean; rows: Row[]; broken_at?: number };

async function verifyOrder(orderId: string): Promise<Verify> {
  const res = await fetch(`${GATEWAY_URL}/verify/${encodeURIComponent(orderId)}`, {
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body as Verify;
}

const DECISION_STYLE: Record<AuditEntry["decision"], string> = {
  allow: "bg-lime text-ink",
  block: "bg-danger text-white",
  approval: "bg-warning text-ink",
  info: "bg-ink/10 text-ink/70",
};

export default function VerifyPage() {
  const [orderId, setOrderId] = useState("");
  const [result, setResult] = useState<Verify | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check(id: string) {
    if (!id.trim()) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await verifyOrder(id.trim()));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // /verify?order=123 opens straight on that order
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order");
    if (id) {
      setOrderId(id);
      void check(id);
    }
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/" className="text-sm text-ink/55 hover:text-ink">
        ← უკან აგენტთან
      </Link>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">შეკვეთის გადამოწმება</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/65">
        Gateway თავიდან ითვლის აუდიტის ჯაჭვის ყველა hash-ს და ადარებს ბლოკჩეინზე ჩაწერილ Memo-ებს. თუ რომელიმე
        ჩანაწერი შეცვლილია, აქ გამოჩნდება.
      </p>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void check(orderId);
        }}
      >
        <input
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          placeholder="შეკვეთის ნომერი"
          className="w-72 rounded-xl border border-ink/20 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-ink"
        />
        <button
          disabled={busy || !orderId.trim()}
          className="rounded-xl bg-ink px-5 py-2 font-semibold text-lime transition hover:bg-ink/85 disabled:opacity-50"
        >
          {busy ? "მოწმდება…" : "გადამოწმება"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {result && (
        <>
          <div
            className={`mt-6 rounded-2xl border p-5 shadow-sm ${
              result.ok ? "border-lime-strong bg-lime/40" : "border-danger/40 bg-danger/10"
            }`}
          >
            <div className="font-display text-2xl font-bold">
              {result.ok ? "✓ დადასტურებულია" : `✗ ჯაჭვი გაწყვეტილია ჩანაწერზე #${result.broken_at}`}
            </div>
            <div className="mt-1 text-sm text-ink/65">
              {result.ok
                ? `ამ შეკვეთის ${result.rows.length} ჩანაწერი ხელუხლებელია.`
                : "ამ ჩანაწერიდან მოყოლებული აუდიტის ჟურნალი შეცვლილია ან ბლოკჩეინს არ ემთხვევა."}
            </div>
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/15 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
                <tr>
                  <th className="px-4 py-3 font-medium">#</th>
                  <th className="px-4 py-3 font-medium">დრო</th>
                  <th className="px-4 py-3 font-medium">ქმედება</th>
                  <th className="px-4 py-3 font-medium">მიზეზი</th>
                  <th className="px-4 py-3 font-medium">ბლოკჩეინზე</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr
                    key={r.seq}
                    className={`border-b border-ink/5 last:border-0 ${r.seq === result.broken_at ? "bg-danger/10" : ""}`}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-ink/55">{r.seq}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink/55">{formatTime(r.ts)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${DECISION_STYLE[r.decision]}`}>
                        {r.decision}
                      </span>
                      {r.action}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-xs text-ink/65" title={r.reason ?? ""}>
                      {r.reason ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {isRealSolanaTx(r.anchor_tx) ? (
                        <a
                          href={explorerTxUrl(r.anchor_tx!)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono underline decoration-ink/30 hover:decoration-ink"
                        >
                          {r.anchored_seq != null ? `Memo = #${r.anchored_seq}-ის hash ↗` : "Memo არ ემთხვევა ↗"}
                        </a>
                      ) : (
                        <span className="text-ink/35">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
