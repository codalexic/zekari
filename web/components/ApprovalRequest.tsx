"use client";

import { useEffect, useState } from "react";
import type { Approval, Order } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import { formatCountdown, formatLari, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { shortAddress } from "@/lib/phantom";
import { WorkspaceIcon } from "./WorkspaceIcon";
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
  const { lang, t } = useLang();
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
    <article className="workspace-enter rounded-xl border border-line-strong bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-secondary">{t.workspace.passRequest}</p>
          <h3 className="mt-1 text-card-title font-medium">{t.shops[approval.shop]}</h3>
        </div>
        <p className="text-amount font-medium tabular-nums">{formatLari(approval.total)}</p>
      </header>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <StatusChip decision="approval" />
        <span className="text-sm font-medium tabular-nums text-warning">
          <span className="sr-only">{t.mandateCard.expiresIn} </span>
          {formatCountdown(remainingMs, lang)}
        </span>
      </div>
      <p className="my-3 text-sm leading-relaxed text-secondary">{t.approval.desc}</p>

      <details className="ui-disclosure">
        <summary>
          {t.product.details}
          <WorkspaceIcon name="chevron" size={16} />
        </summary>
        <dl className="space-y-2 pb-3 text-sm">
          <div className="flex flex-wrap justify-between gap-x-2">
            <dt className="text-secondary">{t.approval.shop}</dt>
            <dd>{t.shops[approval.shop]} · {shop.railLabel}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-2">
            <dt className="text-secondary">{t.approval.order}</dt>
            <dd className="break-all font-mono text-xs">#{approval.order_id}</dd>
          </div>
          {order && order.items.length > 0 && (
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-secondary">{t.approval.items}</dt>
              <dd className="break-words">{order.items.map((item) => item.sku + " ×" + item.qty).join(", ")}</dd>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-x-2">
            <dt className="text-secondary">{t.approval.mode}</dt>
            <dd>{preferPhantom ? walletAddress ? "Phantom (" + shortAddress(walletAddress) + ")" : "Phantom (Devnet)" : "Mock"}</dd>
          </div>
        </dl>
      </details>

      {statusText && <p role="status" className="mb-3 text-sm text-secondary">{statusText}</p>}
      {error && <p role="alert" className="mb-3 break-words text-sm text-danger">{error}</p>}

      <div className="mt-1 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={submitting} onClick={() => onDecide(approval.approval_id, false, false)} className="ui-button ui-outline">
          {t.approval.reject}
        </button>
        <button type="button" disabled={submitting || timedOut} onClick={() => onDecide(approval.approval_id, true, preferPhantom)} className="ui-button ui-primary">
          {submitting ? t.approval.signing : preferPhantom ? t.approval.approvePhantom : t.approval.approve}
        </button>
      </div>
      {preferPhantom && (
        <button type="button" disabled={submitting || timedOut} onClick={() => onDecide(approval.approval_id, true, false)} className="ui-button ui-quiet mt-2">
          {t.approval.fallbackDemoOwner}
        </button>
      )}
    </article>
  );
}
