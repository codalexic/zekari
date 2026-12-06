"use client";

import { useEffect, useState } from "react";
import type { Approval, Order } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import { formatCountdown, formatLari, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { shortAddress } from "@/lib/phantom";
import { StatusChip } from "./StatusChip";

const APPROVAL_TTL_MS = 5 * 60_000;

export function ApprovalRequest({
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
    <article className="overflow-hidden rounded-xl border border-warning bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <p className="text-xs font-medium text-secondary">{t.workspace.passRequest}</p>
          <h3 className="text-card-title font-semibold">{t.shops[approval.shop]}</h3>
        </div>
        <span className="text-base font-semibold tabular-nums">{formatLari(approval.total)}</span>
      </header>
      <div className="space-y-3 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusChip decision="approval" />
          <span className="text-sm font-medium tabular-nums text-warning">
            {timedOut ? "00:00" : formatCountdown(remainingMs)}
          </span>
        </div>
        <div className="space-y-3">

          <p className="text-xs leading-relaxed text-secondary">{t.approval.desc}</p>

          <details className="rounded-md bg-recess px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">{t.workspace.inspector}</summary>
            <div className="mt-2 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">{t.approval.shop}</span>
                <span className="font-semibold text-ink">
                  {t.shops[approval.shop]} · {shop.railLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">{t.approval.order}</span>
                <span className="font-mono text-ink">#{approval.order_id}</span>
              </div>
              {order?.items && order.items.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted">{t.approval.items}</span>
                  <span className="font-mono text-ink">
                    {order.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted">{t.approval.mode}</span>
                <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                  {preferPhantom
                    ? walletAddress
                      ? `Phantom (${shortAddress(walletAddress)})`
                      : "Phantom (Devnet)"
                    : "MOCK / DEMO_OWNER"}
                </span>
              </div>
            </div>
          </details>

          {statusText && (
            <div className="flex items-center gap-2 rounded-xl border border-ink/15 bg-recess/35 px-3 py-2 text-xs font-medium text-ink">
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
              className="rounded-xl border border-danger bg-surface px-4 py-2.5 font-display text-sm font-bold text-danger transition hover:bg-danger hover:text-on-danger disabled:opacity-50"
            >
              {t.approval.reject}
            </button>
            <button
              type="button"
              disabled={submitting || timedOut}
              onClick={() => onDecide(approval.approval_id, true, preferPhantom)}
              className="rounded-xl bg-ink px-4 py-2.5 font-display text-sm font-bold text-inverse transition hover:bg-ink/90 disabled:opacity-50"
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
              className="w-full rounded-xl border border-ink/20 bg-surface px-3 py-1.5 text-[11px] font-medium text-secondary transition hover:border-ink hover:text-ink disabled:opacity-40"
            >
              {t.approval.fallbackDemoOwner}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
