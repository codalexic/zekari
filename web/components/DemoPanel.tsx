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
import { BLOCK_EXPLANATIONS, formatLari } from "@/lib/format";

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
        text: err instanceof Error ? err.message : "დემო ოპერაცია ვერ შესრულდა",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <aside className="fixed bottom-4 right-4 z-50 w-[min(92vw,390px)] rounded-2xl border-2 border-lime bg-ink p-4 text-paper shadow-2xl">
      <div className="flex items-center justify-between gap-2 border-b border-paper/15 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-lime px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink">
            D
          </span>
          <h3 className="font-display text-sm font-bold text-paper">დემო მართვის პანელი</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-0.5 text-xs text-paper/70 hover:bg-paper/10 hover:text-paper"
        >
          ✕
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
                return next.shield
                  ? "Zekari Shield ჩართულია"
                  : "Zekari Shield გამორთულია — ახლა მხოლოდ პროგრამა იცავს";
              })
            }
            className={`rounded-xl border px-3 py-2 font-display font-bold transition ${
              settings.shield
                ? "border-lime bg-lime text-ink"
                : "border-danger bg-danger text-white"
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
                return "შემდეგი TBC გადახდა უარყოფილი იქნება";
              })
            }
            className={`rounded-xl border px-3 py-2 font-display font-bold transition ${
              settings.declineNextTbc
                ? "border-warning bg-warning text-ink"
                : "border-paper/25 bg-paper/10 text-paper hover:bg-paper/20"
            }`}
          >
            {settings.declineNextTbc ? "TBC უარი მზადაა" : "TBC უარი (შემდეგი)"}
          </button>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() =>
            run("hijack", async () => {
              const res = await demoHijack(activeOrderId || undefined);
              if (!res.ok) {
                const exp = BLOCK_EXPLANATIONS[res.blocked.code];
                return `დაბლოკა (${res.blocked.code}): ${exp?.title ?? res.blocked.reason}`;
              }
              return `გადახდა გავიდა: ${JSON.stringify(res.data)}`;
            })
          }
          className="w-full rounded-xl border border-danger/80 bg-danger/20 px-3 py-2 font-display font-bold text-paper transition hover:bg-danger"
        >
          {busy === "hijack" ? "გაშვება..." : "გატაცების სიმულაცია (Hijack → attacker wallet)"}
        </button>

        <div className="space-y-2 rounded-xl border border-paper/15 bg-paper/5 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-paper/70">შეკვეთის ქმედებები</span>
            {orders.length > 0 ? (
              <select
                value={activeOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="rounded-md border border-paper/20 bg-ink px-2 py-0.5 font-mono text-[11px] text-lime focus:outline-none"
              >
                {orders.map((o) => (
                  <option key={o.order_id} value={o.order_id}>
                    #{o.order_id} ({formatLari(o.total)})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[10px] text-paper/45">შეკვეთა არ არის</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("shipped", async () => {
                  const r = await triggerCourier(activeOrderId, "shipped");
                  return `შეკვეთა #${r.order_id}: გაგზავნილია`;
                })
              }
              className="rounded-lg border border-paper/20 bg-paper/10 px-2 py-1.5 font-medium hover:bg-paper/20 disabled:opacity-35"
            >
              კურიერი: გაგზავნა
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("delivered", async () => {
                  const r = await triggerCourier(activeOrderId, "delivered");
                  return `შეკვეთა #${r.order_id}: მიწოდებულია`;
                })
              }
              className="rounded-lg border border-paper/20 bg-paper/10 px-2 py-1.5 font-medium hover:bg-paper/20 disabled:opacity-35"
            >
              კურიერი: მიწოდება
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("damaged", async () => {
                  const r = await requestManualRefund(activeOrderId);
                  return `შეკვეთა #${r.order_id}: ${r.status}`;
                })
              }
              className="rounded-lg border border-paper/20 bg-paper/10 px-2 py-1.5 font-medium hover:bg-paper/20 disabled:opacity-35"
            >
              დაზიანებულად მონიშვნა
            </button>
            <button
              type="button"
              disabled={!activeOrderId || busy !== null}
              onClick={() =>
                run("noship", async () => {
                  const r = await demoNoShip(activeOrderId);
                  return `შეკვეთა #${r.order_id}: კურიერი გაუქმდა`;
                })
              }
              className="rounded-lg border border-paper/20 bg-paper/10 px-2 py-1.5 font-medium hover:bg-paper/20 disabled:opacity-35"
            >
              არ გამოგზავნა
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
              return "სისტემა განულდა (აუდიტის ჯაჭვი შენარჩუნებულია)";
            })
          }
          className="w-full rounded-xl border border-paper/25 bg-paper/10 px-3 py-2 font-display font-bold text-paper transition hover:border-lime hover:text-lime disabled:opacity-50"
        >
          {busy === "reset" ? "ნულდება..." : "დემოს განულება (Reset)"}
        </button>

        {feedback && (
          <div
            className={`rounded-lg px-2.5 py-2 text-[11px] leading-snug ${
              feedback.kind === "ok"
                ? "bg-lime/20 text-lime"
                : "bg-danger/25 text-white"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </aside>
  );
}
