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
    <div className="utility-page">
      <SubpageHeader active="verify" />
      <main className="utility-content">
        <h1>{t.verify.title}</h1>
        <div className="utility-panel mt-6">
          <form className="proof-form" aria-busy={busy} onSubmit={(event) => {
            event.preventDefault();
            void check(orderId);
          }}>
            <label>
              {t.verify.placeholder}
              <input value={orderId} spellCheck={false} autoCapitalize="none" disabled={busy}
                onChange={(event) => { setOrderId(event.target.value); setResult(null); setError(null); }} />
            </label>
            <button type="submit" disabled={busy || !orderId.trim()} className="studio-primary">
              {busy ? t.verify.checking : t.verify.checkBtn}
            </button>
          </form>
        </div>
        {error && <p role="alert" className="studio-message mt-4">{error === "missing" ? t.verify.notFound : t.verify.unavailable}</p>}

        {result && (
          <section className="utility-panel mt-4" aria-labelledby="proof-result">
            <div role="status" className="pb-4">
              <h2 id="proof-result" className="proof-headline">
                {result.ok ? (hasVerifiedAnchor ? t.verify.verified : t.verify.integrityOnly) : t.verify.brokenAt(result.broken_at)}
              </h2>
              <p className="mt-1 text-sm text-secondary">
                {result.ok ? (hasVerifiedAnchor ? t.verify.verifiedDesc(result.rows.length) : t.verify.integrityDesc) : t.verify.brokenDesc}
              </p>
            </div>
            <ol className="proof-timeline border-t border-line">
              {result.rows.map((row) => (
                <li key={row.seq} className={"proof-event " + (row.seq === result.broken_at ? "bg-danger-tint" : "")}>
                  <div className="grid gap-1 text-xs text-secondary">
                    <span className="font-mono">#{row.seq}</span>
                    <time dateTime={row.ts}>{formatTime(row.ts)}</time>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="break-words text-sm font-semibold">{t.tools[row.action] || row.action}</strong>
                      <StatusChip decision={row.decision} />
                    </div>
                    {row.reason && <p className="mt-1 break-words text-xs text-secondary">{row.reason}</p>}
                  </div>
                  <div className="text-xs text-secondary">
                    {row.anchor_tx && isRealSolanaTx(row.anchor_tx) ? (
                      <a href={explorerTxUrl(row.anchor_tx)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                        {row.anchored_seq != null ? t.verify.memoMatch(row.anchored_seq) : t.verify.memoMismatch}
                      </a>
                    ) : <span>{t.verify.noAnchor}</span>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  );
}
