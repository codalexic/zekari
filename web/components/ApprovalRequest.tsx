"use client";

import { useEffect, useState } from "react";
import type { Approval, Order } from "@zekari/shared";
import { getOrder, MOCK_CHAIN } from "@/lib/api";
import { formatLari, formatTime, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { GateRoute } from "./GateMotion";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function ApprovalRequest({
  approval,
  order,
  demoOwner,
  animateRoute,
  submitting,
  active,
  statusText,
  error,
  onDecide,
  onOpenOrder,
  onOrderLoaded,
}: {
  approval: Approval;
  order?: Order;
  demoOwner: boolean;
  animateRoute: boolean;
  submitting: boolean;
  active: boolean;
  statusText: string | null;
  error: string | null;
  onDecide: (approvalId: string, approve: boolean, usePhantom: boolean) => Promise<void>;
  onOpenOrder: (orderId: string) => void;
  onOrderLoaded: (order: Order) => void;
}) {
  const { t } = useLang();
  const isBank = approval.shop === "saxli";
  const usePhantom = !MOCK_CHAIN && !isBank;

  const [orderError, setOrderError] = useState<"missing" | "unavailable" | null>(null);
  const [retry, setRetry] = useState(0);
  const orderId = approval.order_id;
  const matchingOrder = order && order.shop === approval.shop && order.total === approval.total;
  const canApprove = !submitting && Boolean(matchingOrder);

  useEffect(() => {
    if (order) return;
    const controller = new AbortController();
    setOrderError(null);
    getOrder(orderId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result) onOrderLoaded(result);
      else setOrderError("missing");
    }).catch(() => {
      if (!controller.signal.aborted) setOrderError("unavailable");
    });
    return () => controller.abort();
  }, [order, orderId, onOrderLoaded, retry]);

  return (
    <article tabIndex={-1} data-approval-request aria-label={t.approval.title} className="authorization-card min-w-0 overflow-hidden rounded-2xl border border-line-strong bg-surface">
      <header className="px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h3 className="break-words text-card-title font-semibold">{t.shops[approval.shop]}</h3>
            <p className="mt-1 text-sm text-secondary">{SHOP_META[approval.shop].railLabel}</p>
          </div>
          <p className="text-amount font-medium tabular-nums">{formatLari(approval.total)}</p>
        </div>
        {order ? (
          <ul className="mt-3 space-y-1 border-t border-line pt-2 text-sm text-secondary">
            {order.items.map((item, index) => (
              <li key={item.sku + "-" + index} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                <span className="min-w-0 break-words">{item.sku} × {item.qty}</span>
                <span className="shrink-0 tabular-nums">{formatLari(item.unit_price * item.qty)}</span>
              </li>
            ))}
          </ul>
        ) : orderError ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p role="status" className="text-sm text-secondary">{orderError === "missing" ? t.drawer.orderUnavailable : t.drawer.loadFailed}</p>
            {orderError !== "missing" && (
              <button type="button" onClick={() => setRetry((value) => value + 1)} className="ui-button ui-outline !min-h-9">
                {t.leftPanel.retry}
              </button>
            )}
          </div>
        ) : (
          <p role="status" className="mt-3 text-sm text-secondary">{t.drawer.loadingOrder}</p>
        )}
        {order && !matchingOrder && <p role="alert" className="mt-3 text-sm text-danger">{t.approval.orderMismatch}</p>}
      </header>
      <div className="authorization-strip flex min-h-12 flex-wrap items-center justify-between gap-2 border-y border-line px-4 py-1.5 sm:px-5">
        <StatusChip decision="approval" />
        <GateRoute state="approval" animate={animateRoute} />
      </div>
      <div className="px-4 pb-4 pt-3 sm:px-5">
        <p className="mb-2 text-sm leading-relaxed text-secondary">{t.approval.desc}</p>
        <details className="ui-disclosure">
          <summary>
            {t.product.details}
            <WorkspaceIcon name="chevron" size={16} />
          </summary>
          <dl className="space-y-2 pb-3 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-secondary">{t.approval.order}</dt>
              <dd className="break-all font-mono text-xs">#{approval.order_id}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-secondary">{t.approval.requestedAt}</dt>
              <dd><time dateTime={approval.created_at}>{formatTime(approval.created_at)}</time></dd>
            </div>
          </dl>
          <button type="button" onClick={() => onOpenOrder(orderId)} className="ui-button ui-quiet mb-2">
            {t.approval.viewOrder}
          </button>
        </details>

        {active && statusText && <p role="status" className="mb-3 text-sm text-secondary">{statusText}</p>}
        {error && <p role="alert" className="mb-3 break-words text-sm text-danger">{error}</p>}

        <div aria-busy={active} className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={submitting} onClick={() => onDecide(approval.approval_id, false, false)} className="ui-button ui-outline">
            {t.approval.reject}
          </button>
          <button
            type="button"
            disabled={!canApprove}
            onClick={() => onDecide(approval.approval_id, true, usePhantom)}
            onPointerMove={(event) => {
              if (event.pointerType === "mouse" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                event.currentTarget.style.setProperty("--sheen-position", event.nativeEvent.offsetX + "px");
              }
            }}
            className="ui-button ui-primary material-action interactive-sheen"
          >
            {usePhantom ? t.approval.approvePhantom : t.approval.approve}
          </button>
        </div>
        {usePhantom && demoOwner && (
          <button type="button" disabled={!canApprove} onClick={() => onDecide(approval.approval_id, true, false)} className="ui-button ui-quiet mt-2">
            {t.approval.fallbackDemoOwner}
          </button>
        )}
      </div>
    </article>
  );
}
