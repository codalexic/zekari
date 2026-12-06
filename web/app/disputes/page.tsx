"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { AuditEntry, Order, RefundVerdict } from "@zekari/shared";
import { GATEWAY_URL } from "@/lib/api";
import { formatLari, formatTime, ORDER_STATUS_LABELS, SHOP_META } from "@/lib/format";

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

const REASONS: Record<string, string> = {
  "refund window closed": "დაბრუნების ვადა გავიდა",
  "no damage seen": "AI-მ დაზიანება ვერ დაინახა",
  "not sure enough": "AI საკმარისად დარწმუნებული არ არის",
  "over the auto-refund cap": "თანხა ავტომატური დაბრუნების ლიმიტს აღემატება",
};

function DisputeCard({ d, onDone }: { d: Dispute; onDone: (msg: string) => void }) {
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
      onDone(`${d.order_id}: ${decision === "refund" ? "თანხა დაუბრუნდა მყიდველს" : "თანხა გადაეცა მაღაზიას"}${r.tx ? ` (tx ${r.tx})` : ""}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const o = d.order;
  return (
    <div className="rounded-2xl border border-ink/15 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-xs text-ink/50">შეკვეთა {d.order_id}</div>
          <div className="mt-1 font-display text-xl font-bold">
            {o ? `${SHOP_META[o.shop].name} · ${formatLari(o.total)}` : "შეკვეთა ვერ მოიძებნა"}
          </div>
          {o && (
            <div className="mt-0.5 text-xs text-ink/55">
              {SHOP_META[o.shop].railLabel} · {ORDER_STATUS_LABELS[o.status]} · {o.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
            </div>
          )}
        </div>
        {d.frozen && (
          <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-lime">❄ ესქროუ გაყინულია ბლოკჩეინზე</span>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[220px_1fr]">
        {d.photo_base64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:${d.media_type ?? "image/jpeg"};base64,${d.photo_base64}`}
            alt="მყიდველის ფოტო"
            className="h-48 w-full rounded-xl border border-ink/10 object-cover"
          />
        ) : (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-ink/20 text-xs text-ink/40">
            ფოტო არ არის
          </div>
        )}
        <div className="space-y-3 text-sm">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-ink/50">რატომ სჭირდება ადამიანი</div>
            <div className="mt-0.5">{REASONS[d.reason] ?? d.reason}</div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-ink/50">AI-ს დასკვნა</div>
            {d.verdict ? (
              <div className="mt-0.5">
                <span className={d.verdict.damaged ? "font-semibold text-danger" : "font-semibold"}>
                  {d.verdict.damaged ? "დაზიანებულია" : "დაზიანება არ ჩანს"}
                </span>{" "}
                <span className="text-ink/55">({Math.round(d.verdict.confidence * 100)}% დარწმუნება)</span>
                <div className="text-ink/65">{d.verdict.reason}</div>
              </div>
            ) : (
              <div className="mt-0.5 text-ink/45">არ არის</div>
            )}
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-ink/55 hover:text-ink">აუდიტის ჩანაწერები ({d.audit.length})</summary>
            <ul className="mt-2 space-y-1 font-mono text-[11px] text-ink/65">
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
          className="rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger/85 disabled:opacity-50"
        >
          {busy === "refund" ? "მიმდინარეობს…" : "თანხის დაბრუნება მყიდველზე"}
        </button>
        <button
          onClick={() => decide("release")}
          disabled={busy !== null}
          className="rounded-xl border border-ink/20 bg-white px-4 py-2 text-sm font-semibold transition hover:bg-ink/5 disabled:opacity-50"
        >
          {busy === "release" ? "მიმდინარეობს…" : "თანხის გადაცემა მაღაზიაზე"}
        </button>
        {error && <span className="text-sm text-danger">{error}</span>}
      </div>
    </div>
  );
}

export default function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      setDisputes(await call<Dispute[]>("/disputes"));
      setError(null);
    } catch (err) {
      setError(`gateway არ პასუხობს: ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(load, 5_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/" className="text-sm text-ink/55 hover:text-ink">
        ← უკან აგენტთან
      </Link>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">დავების ცენტრი</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/65">
        დაბრუნების მოთხოვნები, რომლებზეც AI-მ ავტომატურად ვერ გადაწყვიტა. ნახე ფოტო, შეკვეთა და ჩანაწერები, მერე
        გადაწყვიტე: თანხა მყიდველს დაუბრუნდეს თუ მაღაზიამ მიიღოს.
      </p>

      {done.map((m) => (
        <div key={m} className="mt-3 rounded-xl border border-lime-strong bg-lime/40 px-4 py-2 text-sm">
          ✓ {m}
        </div>
      ))}
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <div className="mt-6 space-y-4">
        {disputes === null && !error && <div className="h-32 animate-pulse rounded-2xl border border-ink/10 bg-white" />}
        {disputes?.length === 0 && (
          <div className="rounded-2xl border border-ink/15 bg-white p-8 text-center text-sm text-ink/55">
            ღია დავა არ არის.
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
  );
}
