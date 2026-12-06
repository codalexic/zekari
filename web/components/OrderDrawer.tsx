"use client";

import { useEffect, useState } from "react";
import type { EscrowState, Order } from "@zekari/shared";
import { getEscrow, requestManualRefund } from "@/lib/api";
import {
  CATEGORY_LABELS,
  explorerTxUrl,
  formatCountdown,
  formatLari,
  isRealSolanaTx,
  ORDER_STATUS_LABELS,
  SHOP_META,
} from "@/lib/format";

const REFUND_WINDOW_MS = 120_000;

const TIMELINE_STEPS = [
  { key: "funded", label: "დაფინანსდა", sub: "თანხა დაბლოკილია ესქროუში" },
  { key: "shipped", label: "გაგზავნილია", sub: "კურიერმა ჩაიბარა შეკვეთა" },
  { key: "delivered", label: "მიწოდებულია", sub: "დაიწყო დაბრუნების 120 წმ ფანჯარა" },
  { key: "final", label: "დასრულება", sub: "გადარიცხვა მაღაზიაზე ან დაბრუნება" },
] as const;

function stepState(order: Order, key: (typeof TIMELINE_STEPS)[number]["key"]): "done" | "current" | "todo" {
  const rank: Record<Order["status"], number> = {
    created: 0,
    awaiting_approval: 0,
    declined: -1,
    funded: 1,
    shipped: 2,
    delivered: 3,
    released: 4,
    refunded: 4,
    disputed: 4,
  };
  const r = rank[order.status];
  if (r < 0) return "todo";
  if (key === "funded") return r > 1 ? "done" : r === 1 ? "current" : "todo";
  if (key === "shipped") return r > 2 ? "done" : r === 2 ? "current" : "todo";
  if (key === "delivered") return r > 3 ? "done" : r === 3 ? "current" : "todo";
  return r >= 4 ? "done" : "todo";
}

export function OrderDrawer({
  open,
  orders,
  selectedOrderId,
  onSelectOrder,
  onClose,
  onOrderUpdated,
}: {
  open: boolean;
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onClose: () => void;
  onOrderUpdated: (orderId: string, patch: Partial<Order>) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [escrow, setEscrow] = useState<{ state: EscrowState; amount: number } | null>(null);
  const [escrowLoading, setEscrowLoading] = useState(false);
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundMessage, setRefundMessage] = useState<string | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);

  const selected =
    orders.find((o) => o.order_id === selectedOrderId) ?? (orders.length > 0 ? orders[orders.length - 1] : null);

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open || !selected) {
      setEscrow(null);
      return;
    }
    let cancelled = false;
    setEscrowLoading(true);
    setRefundMessage(null);
    setRefundError(null);
    getEscrow(selected.order_id)
      .then((res) => {
        if (!cancelled) setEscrow(res);
      })
      .catch(() => {
        if (!cancelled) setEscrow(null);
      })
      .finally(() => {
        if (!cancelled) setEscrowLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selected?.order_id, selected?.status]);

  if (!open) return null;

  async function handleReportDamaged() {
    if (!selected) return;
    setRefundLoading(true);
    setRefundError(null);
    setRefundMessage(null);
    try {
      const res = await requestManualRefund(selected.order_id);
      const nextStatus = (res.status as Order["status"]) || "refunded";
      onOrderUpdated(selected.order_id, { status: nextStatus, ...(res.tx ? { tx: res.tx } : {}) });
      setRefundMessage(
        nextStatus === "refunded"
          ? "თანხა დაბრუნდა მანდატის საცავში და ბიუჯეტი აღდგა."
          : `შეკვეთა გადავიდა სტატუსზე: ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}`,
      );
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : "დაბრუნება ვერ შესრულდა");
    } finally {
      setRefundLoading(false);
    }
  }

  const windowLeftMs =
    selected?.status === "delivered" && selected.delivered_at
      ? Date.parse(selected.delivered_at) + REFUND_WINDOW_MS - now
      : null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/45 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-ink/20 bg-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink/15 bg-white px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-ink">შეკვეთები და ესქროუ</h2>
            <p className="text-[11px] text-ink/55">მიწოდების სტატუსი და დაბრუნების ფანჯარა</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-ink/15 bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-ink"
          >
            დახურვა ✕
          </button>
        </div>

        {orders.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto border-b border-ink/10 bg-white/70 px-4 py-2">
            {orders.map((o) => (
              <button
                key={o.order_id}
                type="button"
                onClick={() => onSelectOrder(o.order_id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  selected?.order_id === o.order_id
                    ? "border-ink bg-ink text-lime"
                    : "border-ink/15 bg-paper text-ink/70 hover:border-ink/40"
                }`}
              >
                #{o.order_id} · {formatLari(o.total)}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {!selected ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="font-display text-sm font-semibold text-ink/75">
                შეკვეთები ჯერ არ არის
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink/50">
                როგორც კი აგენტი შექმნის კალათას და გადაიხდის, შეკვეთის სტატუსი აქ გამოჩნდება.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-ink/15 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-ink/50">
                      შეკვეთა #{selected.order_id}
                    </span>
                    <h3 className="font-display text-base font-bold text-ink">
                      {SHOP_META[selected.shop].name}
                    </h3>
                    <p className="text-[11px] text-ink/60">
                      {SHOP_META[selected.shop].railLabel} · {CATEGORY_LABELS[selected.category]}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block font-display text-xl font-bold tabular-nums text-ink">
                      {formatLari(selected.total)}
                    </span>
                    <span className="mt-1 inline-block rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold text-ink">
                      {ORDER_STATUS_LABELS[selected.status]}
                    </span>
                  </div>
                </div>

                {selected.items.length > 0 && (
                  <div className="mt-3 border-t border-ink/10 pt-2.5 text-xs">
                    {selected.items.map((item) => (
                      <div key={item.sku} className="flex items-center justify-between py-0.5">
                        <span className="font-mono text-ink/75">
                          {item.sku} ×{item.qty}
                        </span>
                        <span className="font-display font-semibold tabular-nums text-ink">
                          {formatLari(item.unit_price * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2.5 text-[11px]">
                  <span className="text-ink/55">
                    ესქროუ:{" "}
                    <strong className="font-mono text-ink">
                      {escrowLoading ? "..." : escrow ? escrow.state : "—"}
                    </strong>
                  </span>
                  {selected.tx &&
                    (isRealSolanaTx(selected.tx) ? (
                      <a
                        href={explorerTxUrl(selected.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded bg-ink px-2 py-0.5 font-mono text-[10px] text-lime hover:opacity-85"
                      >
                        Solana Explorer ↗
                      </a>
                    ) : (
                      <span className="rounded bg-paper px-2 py-0.5 font-mono text-[10px] text-ink/65">
                        {selected.tx}
                      </span>
                    ))}
                </div>
              </div>

              <div className="rounded-2xl border border-ink/15 bg-white p-4">
                <h4 className="mb-3 font-display text-xs font-bold uppercase tracking-wide text-ink/70">
                  ესქროუს ეტაპები
                </h4>
                <ol className="space-y-3">
                  {TIMELINE_STEPS.map((step) => {
                    const state = stepState(selected, step.key);
                    const finalLabel =
                      step.key === "final"
                        ? selected.status === "refunded"
                          ? "დაბრუნებულია (Refunded)"
                          : selected.status === "released"
                            ? "გადარიცხულია (Released)"
                            : selected.status === "disputed"
                              ? "დავის რეჟიმშია (Disputed)"
                              : step.label
                        : step.label;
                    return (
                      <li key={step.key} className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                            state === "done"
                              ? "border-ink bg-ink text-lime"
                              : state === "current"
                                ? "border-ink bg-lime text-ink"
                                : "border-ink/20 bg-paper text-ink/35"
                          }`}
                        >
                          {state === "done" ? "✓" : state === "current" ? "•" : ""}
                        </span>
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              state === "todo" ? "text-ink/45" : "text-ink"
                            }`}
                          >
                            {finalLabel}
                          </p>
                          <p className="text-[11px] text-ink/55">{step.sub}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {selected.status === "delivered" && (
                <div className="rounded-2xl border-2 border-ink bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-ink">
                      პრობლემის შეტყობინება
                    </h4>
                    {windowLeftMs !== null && (
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          windowLeftMs > 0 ? "bg-lime text-ink" : "bg-danger/15 text-danger"
                        }`}
                      >
                        {windowLeftMs > 0 ? formatCountdown(windowLeftMs) : "ფანჯარა დაიხურა"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-ink/65">
                    თუ ნივთი დაზიანებულია მიწოდებისას, მოითხოვე დაბრუნება 120-წამიან ფანჯარაში და თანხა მანდატში დაბრუნდება.
                  </p>

                  <button
                    type="button"
                    disabled={refundLoading}
                    onClick={handleReportDamaged}
                    className="mt-3 w-full rounded-xl bg-danger px-4 py-2.5 font-display text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {refundLoading ? "დამუშავება..." : "ნივთი დაზიანებულია — თანხის დაბრუნება"}
                  </button>
                </div>
              )}

              {refundMessage && (
                <div className="rounded-xl border border-ink/20 bg-lime/45 px-3.5 py-2.5 text-xs font-semibold text-ink">
                  {refundMessage}
                </div>
              )}

              {refundError && (
                <div className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs font-medium text-danger">
                  {refundError}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
