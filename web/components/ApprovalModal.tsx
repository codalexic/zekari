"use client";

import { useEffect, useState } from "react";
import type { Approval, Order } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import { formatCountdown, formatLari, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { shortAddress } from "@/lib/phantom";

const APPROVAL_TTL_MS = 5 * 60_000;

export function ApprovalModal({
  approval,
  order,
  walletAddress,
  submitting,
  statusText,
  error,
  onDecide,
}: {
  approval: Approval | null;
  order?: Order;
  walletAddress: string | null;
  submitting: boolean;
  statusText: string | null;
  error: string | null;
  onDecide: (approvalId: string, approve: boolean, usePhantom: boolean) => Promise<void>;
}) {
  const { t } = useLang();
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
  const preferPhantom = !MOCK_CHAIN;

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
              {t.approval.title}
            </h2>
          </div>
          <span className="rounded-md bg-ink/15 px-2 py-0.5 font-mono text-xs font-bold tabular-nums">
            {timedOut ? "00:00" : formatCountdown(remainingMs)}
          </span>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-ink/75">{t.approval.desc}</p>

          <div className="rounded-xl border border-ink/15 bg-white p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink/60">{t.approval.amount}</span>
              <span className="font-display text-3xl font-bold tabular-nums text-ink">
                {formatLari(approval.total)}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-ink/10 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink/55">{t.approval.shop}</span>
                <span className="font-semibold text-ink">
                  {t.shops[approval.shop]} · {shop.railLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink/55">{t.approval.order}</span>
                <span className="font-mono text-ink">#{approval.order_id}</span>
              </div>
              {order?.items && order.items.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-ink/55">{t.approval.items}</span>
                  <span className="font-mono text-ink">
                    {order.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-ink/55">{t.approval.mode}</span>
                <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink/80">
                  {preferPhantom
                    ? walletAddress
                      ? `Phantom (${shortAddress(walletAddress)})`
                      : "Phantom (Devnet)"
                    : "MOCK / DEMO_OWNER"}
                </span>
              </div>
            </div>
          </div>

          {statusText && (
            <div className="flex items-center gap-2 rounded-xl border border-ink/15 bg-lime/35 px-3 py-2 text-xs font-medium text-ink">
              <span className="h-2 w-2 animate-pulse rounded-full bg-ink" />
              <span>{statusText}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onDecide(approval.approval_id, false, false)}
              className="rounded-xl border border-danger bg-white px-4 py-2.5 font-display text-sm font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-50"
            >
              {t.approval.reject}
            </button>
            <button
              type="button"
              disabled={submitting || timedOut}
              onClick={() => onDecide(approval.approval_id, true, preferPhantom)}
              className="rounded-xl bg-ink px-4 py-2.5 font-display text-sm font-bold text-lime transition hover:bg-ink/90 disabled:opacity-50"
            >
              {submitting
                ? t.approval.signing
                : preferPhantom
                  ? t.approval.approvePhantom
                  : t.approval.approve}
            </button>
          </div>

          {preferPhantom && (
            <button
              type="button"
              disabled={submitting || timedOut}
              onClick={() => onDecide(approval.approval_id, true, false)}
              className="w-full rounded-xl border border-ink/20 bg-white px-3 py-1.5 text-[11px] font-medium text-ink/70 transition hover:border-ink hover:text-ink disabled:opacity-40"
            >
              {t.approval.fallbackDemoOwner}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
