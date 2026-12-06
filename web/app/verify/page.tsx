"use client";

import { useEffect, useState } from "react";
import type { AuditEntry } from "@zekari/shared";
import { StatusChip } from "@/components/StatusChip";
import { SubpageHeader } from "@/components/SubpageHeader";
import { GATEWAY_URL } from "@/lib/api";
import { explorerTxUrl, formatTime, isRealSolanaTx } from "@/lib/format";
import { useLang } from "@/lib/lang";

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

export default function VerifyPage() {
  const { t } = useLang();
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
    <div className="min-h-screen bg-paper text-ink">
      <SubpageHeader active="verify" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">{t.verify.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-secondary">{t.verify.subtitle}</p>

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
            placeholder={t.verify.placeholder}
            className="min-w-0 max-w-72 flex-1 rounded-md border border-line-strong bg-recess px-3 py-2 font-mono text-sm focus:border-ink"
          />
          <button
            disabled={busy || !orderId.trim()}
            className="rounded-md bg-ink px-5 py-2 font-semibold text-inverse transition hover:bg-ink/85 disabled:opacity-50"
          >
            {busy ? t.verify.checking : t.verify.checkBtn}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        {result && (
          <>
            <div
              className={`mt-6 rounded-2xl border p-5 ${
                result.ok ? "border-approved bg-recess/40" : "border-danger/40 bg-danger/10"
              }`}
            >
              <div className="font-display text-2xl font-bold">
                {result.ok ? t.verify.verified : t.verify.brokenAt(result.broken_at)}
              </div>
              <div className="mt-1 text-sm text-secondary">
                {result.ok ? t.verify.verifiedDesc(result.rows.length) : t.verify.brokenDesc}
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/15 bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 text-xs text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t.verify.colSeq}</th>
                    <th className="px-4 py-3 font-medium">{t.verify.colTime}</th>
                    <th className="px-4 py-3 font-medium">{t.verify.colAction}</th>
                    <th className="px-4 py-3 font-medium">{t.verify.colReason}</th>
                    <th className="px-4 py-3 font-medium">{t.verify.colChain}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr
                      key={r.seq}
                      className={`border-b border-ink/5 last:border-0 ${r.seq === result.broken_at ? "bg-danger/10" : ""}`}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-muted">{r.seq}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted">{formatTime(r.ts)}</td>
                      <td className="px-4 py-2.5">
                        <span className="mr-2">
                          <StatusChip decision={r.decision} />
                        </span>
                        {t.tools[r.action] || r.action}
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-xs text-secondary" title={r.reason ?? ""}>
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
                            {r.anchored_seq != null ? t.verify.memoMatch(r.anchored_seq) : t.verify.memoMismatch}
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
    </div>
  );
}
