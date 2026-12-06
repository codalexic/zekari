"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuditEntry, Order, RefundVerdict } from "@zekari/shared";
import { SubpageHeader } from "@/components/SubpageHeader";
import { GATEWAY_URL } from "@/lib/api";
import { formatLari, formatTime, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";

type Dispute = {
  order_id: string;
  reason: string;
  verdict: RefundVerdict | null;
  photo_base64?: string;
  media_type?: string;
  frozen: boolean;
  created_at: string;
  order: Order | null;
  audit: AuditEntry[];
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json" },
    signal: init?.signal ?? AbortSignal.timeout(25_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body as T;
}

function DisputeCard({ d, onDone }: { d: Dispute; onDone: (id: string, status: Order["status"]) => void }) {
  const { t } = useLang();
  const [busy, setBusy] = useState<"refund" | "release" | null>(null);
  const [error, setError] = useState(false);
  const lock = useRef(false);

  async function decide(decision: "refund" | "release") {
    if (lock.current) return;
    lock.current = true;
    setBusy(decision);
    setError(false);
    try {
      const result = await call<Pick<Order, "order_id" | "status">>(`/disputes/${encodeURIComponent(d.order_id)}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      onDone(result.order_id, result.status);
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  const o = d.order;
  return (
    <article aria-busy={busy !== null} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-xs text-muted">
            {t.disputes.orderLabel} #{d.order_id}
          </div>
          <div className="mt-1 font-display text-xl font-bold">
            {o ? `${t.shops[o.shop]} · ${formatLari(o.total)}` : t.disputes.orderNotFound}
          </div>
          {o && (
            <div className="mt-0.5 text-xs text-muted">
              {SHOP_META[o.shop].railLabel} · {t.orderStatus[o.status]} ·{" "}
              {o.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
            </div>
          )}
        </div>
        {d.frozen && (
          <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-inverse">
            {t.disputes.frozenBadge}
          </span>
        )}
      </div>

      <div className={"mt-4 grid gap-4 " + (d.photo_base64 ? "md:grid-cols-[220px_1fr]" : "")}>
        {d.photo_base64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:${d.media_type ?? "image/jpeg"};base64,${d.photo_base64}`}
            alt={t.disputes.photoAlt}
            className="h-48 w-full rounded-xl border border-ink/10 object-cover"
          />
        ) : null}
        <div className="space-y-3 text-sm">
          <div>
            <div className="text-xs font-medium text-muted">{t.disputes.reasonLabel}</div>
            <div className="mt-0.5">{t.disputes.reasons[d.reason] ?? d.reason}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-muted">{t.disputes.verdictLabel}</div>
            {d.verdict ? (
              <div className="mt-0.5">
                <span className={d.verdict.damaged ? "font-semibold text-danger" : "font-semibold"}>
                  {d.verdict.damaged ? t.drawer.verdictDamaged : t.drawer.verdictIntact}
                </span>{" "}
                <span className="text-muted">
                  {t.disputes.confidence(Math.round(d.verdict.confidence * 100))}
                </span>
                <div className="text-secondary">{d.verdict.reason}</div>
              </div>
            ) : (
              <div className="mt-0.5 text-muted">{t.disputes.none}</div>
            )}
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-muted hover:text-ink">
              {t.disputes.auditRows(d.audit.length)}
            </summary>
            <ul className="mt-2 space-y-1 font-mono text-[11px] text-secondary">
              {d.audit.map((r) => (
                <li key={r.seq}>
                  #{r.seq} {formatTime(r.ts)} {r.decision} {r.action} {r.reason ?? ""}
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => decide("refund")}
          disabled={busy !== null}
          className="ui-button ui-primary"
        >
          {busy === "refund" ? t.disputes.deciding : t.disputes.approveRefund}
        </button>
        <button
          type="button"
          onClick={() => decide("release")}
          disabled={busy !== null}
          className="ui-button ui-outline"
        >
          {busy === "release" ? t.disputes.deciding : t.disputes.releaseToMerchant}
        </button>
        {error && <p role="alert" className="text-sm text-danger">{t.disputes.decisionFailed}</p>}
      </div>
    </article>
  );
}

export default function DisputesPage() {
  const { t } = useLang();
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState<{ id: string; status: Order["status"] } | null>(null);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
      const result = await call<Dispute[]>("/disputes", { signal });
      if (!controller.signal.aborted) {
        setDisputes(result);
        setError(false);
      }
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (!request.current && document.visibilityState === "visible") void load();
    }, 15_000);
    return () => {
      window.clearInterval(timer);
      request.current?.abort();
    };
  }, [load]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SubpageHeader active="disputes" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">{t.disputes.title}</h1>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="ui-button ui-outline"
            disabled={loading}
          >
            {t.disputes.refresh}
          </button>
        </div>

        {done && (
          <p role="status" className="mt-4 rounded-xl border border-line bg-recess px-4 py-3 text-sm">
            #{done.id} · {t.orderStatus[done.status]}
          </p>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-danger">{t.disputes.loadFailed}</p>}

        <div className="mt-6 space-y-4">
          {disputes === null && loading && <p role="status" className="text-sm text-secondary">{t.disputes.loading}</p>}
          {disputes?.length === 0 && !error && <p className="text-sm text-secondary">{t.disputes.emptyTitle}</p>}
          {disputes?.map((d) => (
            <DisputeCard
              key={d.order_id}
              d={d}
              onDone={(id, status) => {
                setDone({ id, status });
                setDisputes((current) => current?.filter((dispute) => dispute.order_id !== id) ?? null);
                void load();
              }}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
