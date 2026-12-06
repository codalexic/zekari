"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Order } from "@zekari/shared";
import { getOrder } from "@/lib/api";
import { formatLari, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

const PAGE_SIZE = 8;

export function OrdersBoard({
  orderIds, orders, active, loading, auditUnavailable, blockedAfterApproval, auditOpen, activity,
  onToggleAudit, onOrderLoaded, onOpenOrder, onReconnect,
}: {
  orderIds: string[];
  orders: Record<string, Order>;
  active: boolean;
  loading: boolean;
  auditUnavailable: boolean;
  blockedAfterApproval: ReadonlySet<string>;
  auditOpen: boolean;
  activity: ReactNode;
  onToggleAudit: () => void;
  onReconnect: () => void;
  onOrderLoaded: (order: Order) => void;
  onOpenOrder: (id: string) => void;
}) {
  const { t } = useLang();
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const ids = [...orderIds].reverse().slice(0, pageSize);
  const visibleKey = ids.join(",");
  const orderSnapshot = useRef(orders);
  useEffect(() => { orderSnapshot.current = orders; }, [orders]);
  const missingOrders = useRef(new Set<string>());

  useEffect(() => {
    if (!active || !visibleKey) return;
    const controller = new AbortController();
    const ids = visibleKey.split(",").filter((id) => !orderSnapshot.current[id] && !missingOrders.current.has(id));
    async function hydrateOrders() {
      for (let index = 0; index < ids.length && !controller.signal.aborted; index += 3) {
        const replies = await Promise.allSettled(ids.slice(index, index + 3).map((id) => getOrder(id, controller.signal)));
        if (controller.signal.aborted) return;
        replies.forEach((reply, offset) => {
          if (reply.status !== "fulfilled") return;
          if (reply.value) onOrderLoaded(reply.value);
          else missingOrders.current.add(ids[index + offset]);
        });
      }
    }
    void hydrateOrders();
    return () => controller.abort();
  }, [active, visibleKey, onOrderLoaded]);

  return (
    <>
      <div className="studio-page-head">
        <h1 id="orders-title">{t.studio.orders}</h1>
        <button type="button" className="studio-secondary" aria-expanded={auditOpen} aria-controls="studio-audit" onClick={onToggleAudit}>
          <WorkspaceIcon name="proof" size={18} />{t.workspace.auditHistory}
        </button>
      </div>

      <div className="orders-board" data-show-audit={auditOpen || undefined}>
        <div className="orders-list">
          {ids.length ? <ol className="order-ledger">
            {ids.map((id) => {
              const order = orders[id];
              return (
                <li key={id}>
                  <button type="button" className="order-ledger-row" onClick={() => onOpenOrder(id)}>
                    <span className="order-ledger-icon"><WorkspaceIcon name="receipts" size={21} /></span>
                    <span className="order-ledger-name">
                      <strong>{order ? t.shops[order.shop] : t.approval.order + " #" + id}</strong>
                      {order && <span>{SHOP_META[order.shop].railLabel} · #{id}</span>}
                    </span>
                    {order && (
                      <span className="order-ledger-value" data-status={order.status}>
                        <strong>{formatLari(order.total)}</strong>
                        <span>{order.status === "awaiting_approval" && blockedAfterApproval.has(id) ? t.approval.blockedStatus : t.orderStatus[order.status]}</span>
                      </span>
                    )}
                    <WorkspaceIcon name="chevron" size={16} />
                  </button>
                </li>
              );
            })}
          </ol> : loading ? (
            <p className="studio-empty" role="status">{t.shield.connecting}</p>
          ) : auditUnavailable ? (
            <div className="studio-message" role="alert">
              <span>{t.drawer.loadFailed}</span>
              <button type="button" className="studio-secondary" onClick={onReconnect}>{t.leftPanel.retry}</button>
            </div>
          ) : (
            <div className="studio-empty"><WorkspaceIcon name="receipts" size={26} /><p>{t.studio.noOrders}</p></div>
          )}
          {orderIds.length > ids.length && (
            <button type="button" className="studio-secondary mt-4" onClick={() => setPageSize(pageSize + PAGE_SIZE)}>
              {t.studio.moreOrders}<WorkspaceIcon name="chevronDown" size={16} />
            </button>
          )}
        </div>
        <aside id="studio-audit" className="studio-audit" hidden={!auditOpen}>{activity}</aside>
      </div>
    </>
  );
}
