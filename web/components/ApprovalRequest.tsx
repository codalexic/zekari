"use client";

import type { Approval, Order } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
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
}) {
  const { t } = useLang();
  const isBank = approval.shop === "saxli";
  const usePhantom = !MOCK_CHAIN && !isBank;

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-line-strong bg-surface">
      <header className="px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h3 className="break-words text-card-title font-semibold">{t.shops[approval.shop]}</h3>
            <p className="mt-1 text-sm text-secondary">{SHOP_META[approval.shop].railLabel}</p>
          </div>
          <p className="text-amount font-medium tabular-nums">{formatLari(approval.total)}</p>
        </div>
        {order && order.items.length > 0 && (
          <p className="mt-2 break-words text-sm text-secondary">
            {order.items.map((item) => item.sku + " × " + item.qty).join(", ")}
          </p>
        )}
      </header>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-y border-line bg-recess/45 px-4 py-1.5 sm:px-5">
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
          {!order && (
            <button type="button" onClick={() => onOpenOrder(approval.order_id)} className="ui-button ui-quiet mb-2">
              {t.approval.viewOrder}
            </button>
          )}
        </details>

        {active && statusText && <p role="status" className="mb-3 text-sm text-secondary">{statusText}</p>}
        {error && <p role="alert" className="mb-3 break-words text-sm text-danger">{error}</p>}

        <div aria-busy={active} className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={submitting} onClick={() => onDecide(approval.approval_id, false, false)} className="ui-button ui-outline">
            {t.approval.reject}
          </button>
          <button type="button" disabled={submitting} onClick={() => onDecide(approval.approval_id, true, usePhantom)} className="ui-button ui-primary">
            {usePhantom ? t.approval.approvePhantom : t.approval.approve}
          </button>
        </div>
        {usePhantom && demoOwner && (
          <button type="button" disabled={submitting} onClick={() => onDecide(approval.approval_id, true, false)} className="ui-button ui-quiet mt-2">
            {t.approval.fallbackDemoOwner}
          </button>
        )}
      </div>
    </article>
  );
}
