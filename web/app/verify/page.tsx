"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuditEntry } from "@zekari/shared";
import { StatusChip } from "@/components/StatusChip";
import { SubpageHeader } from "@/components/SubpageHeader";
import { GATEWAY_URL } from "@/lib/api";
import { explorerTxUrl, formatTime, isRealSolanaTx } from "@/lib/format";
import { useLang } from "@/lib/lang";

type Row = AuditEntry & { anchored_seq?: number | null };
type Verify = { ok: boolean; rows: Row[]; broken_at?: number };

async function verifyOrder(orderId: string, signal: AbortSignal): Promise<Verify | null> {
  const res = await fetch(`${GATEWAY_URL}/verify/${encodeURIComponent(orderId)}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Verification failed");
  return await res.json() as Verify;
}

export default function VerifyPage() {
  const { t } = useLang();
  const [orderId, setOrderId] = useState("");
  const [result, setResult] = useState<Verify | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"missing" | "unavailable" | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  const check = useCallback(async (id: string) => {
    if (!id.trim()) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const proof = await verifyOrder(id.trim(), controller.signal);
      if (activeRequest.current !== controller) return;
      if (proof?.rows.length) setResult(proof);
      else setError("missing");
    } catch {
      if (activeRequest.current === controller) setError("unavailable");
    } finally {
      if (activeRequest.current === controller) {
        setBusy(false);
        activeRequest.current = null;
      }
    }
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order");
    if (id) {
      setOrderId(id);
      void check(id);
    }
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [check]);

  const hasVerifiedAnchor = result?.rows.some((row) =>
    isRealSolanaTx(row.anchor_tx) && row.anchored_seq != null,
  );

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SubpageHeader active="verify" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">{t.verify.title}</h1>

        <form
          className="mt-5 max-w-md"
          aria-busy={busy}
          onSubmit={(e) => {
            e.preventDefault();
            void check(orderId);
          }}
        >
          <label htmlFor="verify-order-id" className="block text-sm font-medium">{t.verify.placeholder}</label>
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <input
              id="verify-order-id"
              spellCheck={false}
              autoCapitalize="none"
              disabled={busy}
              value={orderId}
              onChange={(e) => {
                setOrderId(e.target.value);
                setResult(null);
                setError(null);
              }}
              className="min-h-11 min-w-[10rem] flex-1 rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-base focus:border-ink"
            />
            <button
              disabled={busy || !orderId.trim()}
              className="ui-button ui-primary"
            >
              {busy ? t.verify.checking : t.verify.checkBtn}
            </button>
          </div>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error === "missing" ? t.verify.notFound : t.verify.unavailable}</p>}

        {result && (
          <>
            <div
              role="status"
              className={`mt-6 rounded-2xl border p-5 ${
                result.ok ? "border-approved bg-recess/40" : "border-danger/40 bg-danger/10"
              }`}
            >
              <div className="font-display text-2xl font-bold">
                {result.ok ? (hasVerifiedAnchor ? t.verify.verified : t.verify.integrityOnly) : t.verify.brokenAt(result.broken_at)}
              </div>
              <div className="mt-1 text-sm text-secondary">
                {result.ok ? (hasVerifiedAnchor ? t.verify.verifiedDesc(result.rows.length) : t.verify.integrityDesc) : t.verify.brokenDesc}
              </div>
            </div>

            <div tabIndex={0} role="region" aria-label={t.verify.title} className="mt-6 overflow-x-auto rounded-xl border border-line bg-surface">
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
                      <td className="min-w-[11rem] max-w-xs break-words px-4 py-2.5 text-xs text-secondary">
                        {r.reason ?? "—"}
                      </td>
                      <td className="min-w-[9rem] px-4 py-2.5 text-xs">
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
                          <span className="text-secondary">{t.verify.noAnchor}</span>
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
