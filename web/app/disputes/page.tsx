"use client";

import { useCallback, useEffect, useState } from "react";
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
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body as T;
}

function DisputeCard({ d, onDone }: { d: Dispute; onDone: (msg: string) => void }) {
  const { t } = useLang();
  const [busy, setBusy] = useState<"refund" | "release" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "refund" | "release") {
    setBusy(decision);
    setError(null);
    try {
      const r = await call<{ status: string; tx?: string }>(`/disputes/${encodeURIComponent(d.order_id)}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      const base = decision === "refund" ? t.disputes.refundedSuccess : t.disputes.releasedSuccess;
      onDone(`${d.order_id}: ${base}${r.tx ? ` (tx ${r.tx})` : ""}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const o = d.order;
  return (
    <div className="rounded-2xl border border-ink/15 bg-surface p-5">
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

      <div className="mt-4 grid gap-4 md:grid-cols-[220px_1fr]">
        {d.photo_base64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:${d.media_type ?? "image/jpeg"};base64,${d.photo_base64}`}
            alt={t.disputes.photoAlt}
            className="h-48 w-full rounded-xl border border-ink/10 object-cover"
          />
        ) : (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-ink/20 text-xs text-muted">
            {t.disputes.noPhoto}
          </div>
        )}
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
          onClick={() => decide("refund")}
          disabled={busy !== null}
          className="rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-on-danger transition hover:bg-danger/85 disabled:opacity-50"
        >
          {busy === "refund" ? t.disputes.deciding : t.disputes.approveRefund}
        </button>
        <button
          onClick={() => decide("release")}
          disabled={busy !== null}
          className="rounded-xl border border-ink/20 bg-surface px-4 py-2 text-sm font-semibold transition hover:bg-ink/5 disabled:opacity-50"
        >
          {busy === "release" ? t.disputes.deciding : t.disputes.releaseToMerchant}
        </button>
        {error && <span className="text-sm text-danger">{error}</span>}
      </div>
    </div>
  );
}

export default function DisputesPage() {
  const { t } = useLang();
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      setDisputes(await call<Dispute[]>("/disputes"));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(load, 5_000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SubpageHeader active="disputes" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">{t.disputes.title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-secondary">{t.disputes.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-recess"
          >
            {t.disputes.refresh}
          </button>
        </div>

        {done.map((m) => (
          <div key={m} className="mt-3 rounded-xl border border-approved bg-recess/40 px-4 py-2 text-sm">
            ✓ {m}
          </div>
        ))}
        {error && <p className="mt-4 text-sm text-danger">{t.disputes.gatewayError(error)}</p>}

        <div className="mt-6 space-y-4">
          {disputes === null && !error && (
            <div className="h-32 animate-pulse rounded-2xl border border-ink/10 bg-surface" />
          )}
          {disputes?.length === 0 && (
            <div className="rounded-2xl border border-ink/15 bg-surface p-8 text-center">
              <div className="font-display text-base font-semibold text-ink">{t.disputes.emptyTitle}</div>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted">{t.disputes.emptyDesc}</p>
            </div>
          )}
          {disputes?.map((d) => (
            <DisputeCard
              key={d.order_id}
              d={d}
              onDone={(m) => {
                setDone((x) => [m, ...x]);
                void load();
              }}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
