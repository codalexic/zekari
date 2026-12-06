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
  approval, order, demoOwner, animateRoute, submitting, active, handoff, statusText, error,
  onDecide, onOpenOrder, onOrderLoaded,
}: {
  approval: Approval;
  order?: Order;
  demoOwner: boolean;
  animateRoute: boolean;
  submitting: boolean;
  active: boolean;
  handoff: boolean;
  statusText: string | null;
  error: string | null;
  onDecide: (approvalId: string, approve: boolean, usePhantom: boolean) => Promise<void>;
  onOpenOrder: (orderId: string) => void;
  onOrderLoaded: (order: Order) => void;
}) {
  const { t } = useLang();
  const [lookup, setLookup] = useState<"missing" | "error" | null>(null);
  const [retry, setRetry] = useState(0);
  const orderId = approval.order_id;
  const usePhantom = !MOCK_CHAIN && approval.shop !== "saxli";
  const matching = Boolean(order && order.shop === approval.shop && order.total === approval.total && order.items.length);
  const canApprove = matching && !submitting;

  useEffect(() => {
    if (order) return;
    const controller = new AbortController();
    setLookup(null);
    getOrder(orderId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result) onOrderLoaded(result);
      else setLookup("missing");
    }).catch(() => {
      if (!controller.signal.aborted) setLookup("error");
    });
    return () => controller.abort();
  }, [order, orderId, onOrderLoaded, retry]);

  return (
    <article className="authorization-sheet" aria-label={t.approval.title}>
      <div className="authorization-face">
        <StatusChip decision="approval" />
        <h2>{t.shops[approval.shop]}</h2>
        <p className="authorization-total">{formatLari(approval.total)}</p>
        <p className="authorization-rail">{SHOP_META[approval.shop].railLabel}</p>
        <div className="authorization-optic">
          <span className="payment-optic" data-payment-handoff={handoff || undefined}>
            <GateRoute state="approval" animate={animateRoute} />
          </span>
        </div>
      </div>
      <div className="authorization-evidence">
        <h3>{t.approval.items}</h3>
        {order ? (
          <ul className="authorization-items">
            {order.items.map((item, index) => (
              <li key={item.sku + "-" + index}>
                <span>{item.sku} × {item.qty}</span>
                <span>{formatLari(item.unit_price * item.qty)}</span>
              </li>
            ))}
          </ul>
        ) : lookup ? (
          <p role="status" className="text-sm text-secondary">
            {lookup === "missing" ? t.drawer.orderUnavailable : t.drawer.loadFailed}
            {lookup === "error" && <button type="button" className="ui-button ui-quiet" onClick={() => setRetry(retry + 1)}>{t.leftPanel.retry}</button>}
          </p>
        ) : <p role="status" className="text-sm text-secondary">{t.drawer.loadingOrder}</p>}
        {order && !matching && <p role="alert" className="text-sm text-danger">{t.studio.orderMismatch}</p>}
        <div className="authorization-meta">
          <time dateTime={approval.created_at}>{formatTime(approval.created_at)}</time>
          <button type="button" className="ui-button ui-quiet !min-h-9 !px-1" onClick={() => onOpenOrder(orderId)}>
            {t.studio.orderDecision}<WorkspaceIcon name="arrow" size={14} />
          </button>
        </div>
        {active && statusText && <p role="status" className="text-sm text-secondary">{statusText}</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="authorization-actions" aria-busy={active}>
          <button type="button" className="ui-button ui-outline" disabled={submitting}
            onClick={() => onDecide(approval.approval_id, false, false)}>{t.approval.reject}</button>
          <button type="button" className="studio-primary" disabled={!canApprove}
            onClick={() => onDecide(approval.approval_id, true, usePhantom)}>
            {usePhantom ? t.approval.approvePhantom : t.approval.approve}<WorkspaceIcon name="arrow" size={17} />
          </button>
        </div>
        {usePhantom && demoOwner && (
          <button type="button" className="ui-button ui-quiet" disabled={!canApprove}
            onClick={() => onDecide(approval.approval_id, true, false)}>{t.approval.fallbackDemoOwner}</button>
        )}
      </div>
    </article>
  );
}
