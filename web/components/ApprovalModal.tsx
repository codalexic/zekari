"use client";

import { useEffect, useState } from "react";
import type { Approval, Order } from "@zekari/shared";
import { formatCountdown, formatLari, SHOP_META } from "@/lib/format";
import { MOCK_CHAIN } from "@/lib/api";

const APPROVAL_TTL_MS = 5 * 60_000;

export function ApprovalModal({
  approval,
  order,
  submitting,
  error,
  onDecide,
}: {
  approval: Approval | null;
  order?: Order;
  submitting: boolean;
  error: string | null;
  onDecide: (approvalId: string, approve: boolean) => Promise<void>;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!approval) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [approval]);

  if (!approval) return null;

  const shop = SHOP_META[approval.shop];
  const remainingMs = Date.parse(approval.created_at) + APPROVAL_TTL_MS - now;
  const timedOut = remainingMs <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-2xl">
        <div className="flex items-center justify-between bg-warning px-5 py-3 text-ink">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink font-display text-xs font-bold text-warning">
              !
            </span>
            <h2 id="approval-modal-title" className="font-display text-sm font-bold">
              მფლობელის დადასტურება საჭიროა
            </h2>
          </div>
          <span className="rounded-md bg-ink/15 px-2 py-0.5 font-mono text-xs font-bold tabular-nums">
            {timedOut ? "00:00" : formatCountdown(remainingMs)}
          </span>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-ink/75">
            ეს შესყიდვა აღემატება შენს მიერ დაყენებულ ავტომატურ ზღვარს. აგენტი იცდის შენს გადაწყვეტილებას.
          </p>

          <div className="rounded-xl border border-ink/15 bg-white p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink/60">გადასახდელი თანხა</span>
              <span className="font-display text-3xl font-bold tabular-nums text-ink">
                {formatLari(approval.total)}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-ink/10 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink/55">მაღაზია</span>
                <span className="font-semibold text-ink">
                  {shop.name} · {shop.railLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink/55">შეკვეთა</span>
                <span className="font-mono text-ink">#{approval.order_id}</span>
              </div>
              {order?.items && order.items.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-ink/55">ნივთები</span>
                  <span className="font-mono text-ink">
                    {order.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-ink/55">ხელმოწერის რეჟიმი</span>
                <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink/75">
                  {MOCK_CHAIN ? "MOCK / DEMO_OWNER" : "Solana Devnet"}
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onDecide(approval.approval_id, false)}
              className="rounded-xl border border-danger bg-white px-4 py-2.5 font-display text-sm font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-50"
            >
              უარყოფა
            </button>
            <button
              type="button"
              disabled={submitting || timedOut}
              onClick={() => onDecide(approval.approval_id, true)}
              className="rounded-xl bg-ink px-4 py-2.5 font-display text-sm font-bold text-lime transition hover:bg-ink/90 disabled:opacity-50"
            >
              {submitting ? "ხელმოწერა..." : "დადასტურება"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
