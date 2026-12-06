"use client";

import { useState } from "react";
import type { Order } from "@zekari/shared";
import {
  demoDeclineNext,
  demoHijack,
  demoNoShip,
  demoReset,
  demoSetShield,
  requestManualRefund,
  triggerCourier,
  type DemoSettings,
} from "@/lib/api";
import { formatLari } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function DemoPanel({
  open,
  settings,
  orders,
  onClose,
  onSettingsChange,
  onResetDone,
  onRefreshState,
}: {
  open: boolean;
  settings: DemoSettings;
  orders: Order[];
  onClose: () => void;
  onSettingsChange: (next: DemoSettings) => void;
  onResetDone: () => void;
  onRefreshState: () => void;
}) {
  const { t } = useLang();
  const [selectedOrderId, setSelectedOrderId] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  if (!open) return null;

  const activeOrderId =
    selectedOrderId && orders.some((o) => o.order_id === selectedOrderId)
      ? selectedOrderId
      : orders.length > 0
        ? orders[orders.length - 1].order_id
        : "";

  async function run(name: string, fn: () => Promise<string>) {
    setBusy(name);
    setFeedback(null);
    try {
      const msg = await fn();
      setFeedback({ kind: "ok", text: msg });
      onRefreshState();
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <aside className="workspace-enter fixed bottom-4 right-4 z-50 max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),390px)] overflow-y-auto overscroll-contain rounded-panel border border-line-strong bg-surface p-4 text-ink shadow-xl">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-recess px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink">
            D
          </span>
          <h3 className="font-display text-sm font-bold text-ink">{t.demo.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.drawer.close}
          className="ui-button ui-quiet !p-2"
        >
          <WorkspaceIcon name="close" size={18} />
        </button>
      </div>

      <div className="mt-3 space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              run("shield", async () => {
                const next = await demoSetShield(!settings.shield);
                onSettingsChange(next);
                return next.shield ? t.demo.shieldOnMsg : t.demo.shieldOffMsg;
              })
            }
            className={`rounded-xl border px-3 py-2 font-display font-bold transition ${
              settings.shield
                ? "border-line-strong bg-recess text-ink"
                : "border-danger bg-danger text-on-danger"
            }`}
          >
            Shield: {settings.shield ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              run("decline", async () => {
                const next = await demoDeclineNext();
                onSettingsChange(next);
                return t.demo.declineDoneMsg;
              })
            }
            className={`rounded-xl border px-3 py-2 font-display font-bold transition ${
              settings.declineNextTbc
                ? "border-warning bg-warning-tint text-warning"
                : "border-line-strong bg-recess text-ink hover:bg-line"
            }`}
          >
            {settings.declineNextTbc ? t.demo.declineReady : t.demo.declineBtn}
          </button>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() =>
            run("hijack", async () => {
              const res = await demoHijack(activeOrderId || undefined);
              if (!res.ok) {
                const exp = t.blocks[res.blocked.code];
                return `${res.blocked.code}: ${exp?.title ?? res.blocked.reason}`;
              }
              return JSON.stringify(res.data);
            })
          }
          className="w-full rounded-xl border border-danger/80 bg-danger/20 px-3 py-2 font-display font-bold text-ink transition hover:bg-danger hover:text-on-danger"
        >
          {busy === "hijack" ? t.demo.hijackRunning : t.demo.hijackBtn}
        </button>

        <div className="space-y-2 rounded-xl border border-line bg-paper p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-secondary">{t.demo.orderActions}</span>
            {orders.length > 0 ? (
              <select
                value={activeOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="rounded-md border border-line-strong bg-recess px-2 py-1.5 font-mono text-xs text-ink"
              >
                {orders.map((o) => (
                  <option key={o.order_id} value={o.order_id}>
                    #{o.order_id} ({formatLari(o.total)})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[10px] text-secondary">{t.demo.noOrder}</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("shipped", async () => {
                  const r = await triggerCourier(activeOrderId, "shipped");
                  return `#${r.order_id}: ${t.orderStatus.shipped}`;
                })
              }
              className="rounded-lg border border-line-strong bg-recess px-2 py-1.5 font-medium hover:bg-line disabled:opacity-35"
            >
              {t.demo.shippedBtn}
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("delivered", async () => {
                  const r = await triggerCourier(activeOrderId, "delivered");
                  return `#${r.order_id}: ${t.orderStatus.delivered}`;
                })
              }
              className="rounded-lg border border-line-strong bg-recess px-2 py-1.5 font-medium hover:bg-line disabled:opacity-35"
            >
              {t.demo.deliveredBtn}
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("damaged", async () => {
                  const r = await requestManualRefund(activeOrderId);
                  return `#${r.order_id}: ${t.orderStatus[r.status] || r.status}`;
                })
              }
              className="rounded-lg border border-line-strong bg-recess px-2 py-1.5 font-medium hover:bg-line disabled:opacity-35"
            >
              {t.demo.damagedBtn}
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("noship", async () => {
                  const r = await demoNoShip(activeOrderId);
                  return `#${r.order_id}: ${r.courier}`;
                })
              }
              className="rounded-lg border border-line-strong bg-recess px-2 py-1.5 font-medium hover:bg-line disabled:opacity-35"
            >
              {t.demo.noShipBtn}
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() =>
            run("reset", async () => {
              const next = await demoReset();
              onSettingsChange(next);
              onResetDone();
              return t.demo.resetDoneMsg;
            })
          }
          className="w-full rounded-xl border border-line-strong bg-recess px-3 py-2 font-display font-bold text-ink transition hover:border-line-strong hover:text-ink disabled:opacity-50"
        >
          {busy === "reset" ? t.demo.resetting : t.demo.resetBtn}
        </button>

        {feedback && (
          <div
            className={`rounded-lg px-2.5 py-2 text-[11px] leading-snug ${
              feedback.kind === "ok" ? "bg-recess text-ink" : "bg-danger-tint text-danger"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </aside>
  );
}
