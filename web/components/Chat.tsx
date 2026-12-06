"use client";

import { useEffect, useRef, useState } from "react";
import type { AuditEntry, BlockCode, CartMandate, Mandate, Order, SafeProduct, ToolResult } from "@zekari/shared";
import { useLang } from "@/lib/lang";
import { PlanChecklist, type PlanStep } from "./PlanChecklist";
import { PickCard, ProductCard } from "./ProductCard";
import { PassRequest } from "./PassRequest";
import { ZekariMark } from "./ZekariMark";

export type ChatToolCall = {
  id: string;
  name: string;
  input: unknown;
  result?: ToolResult;
  cancelled?: boolean;
};

export type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  at: number;
  text: string;
  toolCalls?: ChatToolCall[];
  products?: SafeProduct[];
  picks?: CartMandate[];
  error?: string;
  stopped?: boolean;
};

export function Chat({
  turns,
  plan,
  streaming,
  error,
  mandate,
  ordersById,
  onSend,
  onRetryLast,
  onStop,
  onOpenOrder,
  paymentEntries,
  selectedEntry,
  onInspect,
  onEditMandate,
  paused,
  pendingRequest,
}: {
  turns: ChatTurn[];
  plan: PlanStep[];
  streaming: boolean;
  error: string | null;
  mandate: Mandate | null;
  ordersById: Record<string, Order>;
  onSend: (text: string) => void;
  onRetryLast?: () => void;
  onStop: () => void;
  onOpenOrder: (orderId: string) => void;
  paymentEntries: AuditEntry[];
  selectedEntry: number | null;
  onInspect: (seq: number) => void;
  onEditMandate: () => void;
  paused: boolean;
  pendingRequest: React.ReactNode;
}) {
  const { t } = useLang();
  const [input, setInput] = useState("");
  const threadRef = useRef<HTMLDivElement | null>(null);
  const latestPayment = paymentEntries.at(-1)?.seq;
  const hasPendingRequest = pendingRequest !== null;
  const timeline = [
    ...turns.map((turn) => ({ kind: "turn", time: turn.at, turn }) as const),
    ...paymentEntries.map((entry) => ({ kind: "payment", time: Date.parse(entry.ts), entry }) as const),
  ].sort((a, b) => a.time - b.time);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [turns, plan, streaming, latestPayment, hasPendingRequest]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming || paused) return;
    setInput("");
    onSend(trimmed);
  }

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-surface">
      <header className="border-b border-line px-4 py-3 sm:px-5">
        <h2 className="text-panel-title font-medium">{t.workspace.gate}</h2>
      </header>

      {plan.length > 0 && (
        <div className="border-b border-ink/10 px-4 py-3">
          <PlanChecklist steps={plan} streaming={streaming} />
        </div>
      )}

      <div ref={threadRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {timeline.length === 0 && !hasPendingRequest ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="text-ink"><ZekariMark size={40} /></div>
            <h3 className="mt-3 font-display text-card-title font-semibold text-ink">{t.chat.emptyTitle}</h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
              {mandate ? t.chat.emptyWithMandate : t.chat.emptyNoMandate}
            </p>

            <div className="mt-5 flex w-full max-w-md flex-col gap-2">
              {t.chat.quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={streaming || paused}
                  onClick={() => onSend(prompt)}
                  className="rounded-xl border border-ink/15 bg-paper px-3.5 py-2.5 text-left text-xs text-ink transition hover:border-ink hover:bg-recess/35 disabled:opacity-50"
                >
                  „{prompt}“
                </button>
              ))}
            </div>
          </div>
        ) : (
          timeline.map((item) => {
            if (item.kind === "payment") {
              const entry = item.entry;
              return (
                <PassRequest
                  key={"audit-" + entry.seq}
                  entry={entry}
                  order={entry.order_id ? ordersById[entry.order_id] : undefined}
                  selected={entry.seq === selectedEntry}
                  onInspect={() => onInspect(entry.seq)}
                  onEditMandate={onEditMandate}
                />
              );
            }

            const { turn } = item;
            if (turn.role === "user") {
              return (
                <div key={turn.id} className="flex justify-end">
                  <div className="max-w-[90%] whitespace-pre-wrap break-words rounded-xl bg-recess px-3.5 py-2.5 text-base leading-relaxed text-ink">
                    {turn.text}
                  </div>
                </div>
              );
            }

            const isLatestAssistant = turn.id === turns.at(-1)?.id;

            const blockedCalls = (turn.toolCalls ?? []).filter(
              (tc): tc is ChatToolCall & { result: { ok: false; blocked: { code: BlockCode; reason: string } } } =>
                Boolean(tc.result && !tc.result.ok),
            );

            return (
              <div key={turn.id} className="space-y-2.5">
                {turn.toolCalls && turn.toolCalls.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {turn.toolCalls.map((tc) => {
                      const label = t.tools[tc.name] || tc.name;
                      const pending = !tc.result && !tc.cancelled;
                      const blocked = tc.result && !tc.result.ok ? tc.result.blocked : null;
                      const explained = blocked ? t.blocks[blocked.code] : null;
                      return (
                        <div
                          key={tc.id}
                          title={blocked ? `${blocked.code}: ${blocked.reason}` : tc.name}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                            tc.cancelled
                              ? "border-ink/20 bg-paper text-muted"
                              : pending
                                ? "border-ink/20 bg-paper text-ink"
                                : blocked
                                  ? blocked.code === "NEEDS_APPROVAL"
                                    ? "border-warning bg-warning/15 text-ink"
                                    : "border-danger/40 bg-danger/10 text-danger"
                                  : "border-ink/15 bg-recess/35 text-ink"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              tc.cancelled
                                ? "bg-ink/35"
                                : pending
                                  ? "animate-pulse bg-ink"
                                  : blocked
                                    ? blocked.code === "NEEDS_APPROVAL"
                                      ? "bg-warning"
                                      : "bg-danger"
                                    : "bg-approved"
                            }`}
                          />
                          <span>{label}</span>
                          {tc.cancelled && <span>· {t.chat.cancelled}</span>}
                          {blocked && (
                            <span className="font-semibold">
                              · {explained ? explained.title : blocked.code}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {blockedCalls.length > 0 && (
                  <div className="space-y-1.5">
                    {blockedCalls.map((tc) => {
                      const { code, reason } = tc.result.blocked;
                      const explained = t.blocks[code];
                      const isApproval = code === "NEEDS_APPROVAL";
                      return (
                        <div
                          key={`notice-${tc.id}`}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            isApproval
                              ? "border-warning bg-warning/15 text-ink"
                              : "border-danger/35 bg-danger/[0.06] text-ink"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span
                              className={`font-display font-bold ${
                                isApproval ? "text-ink" : "text-danger"
                              }`}
                            >
                              {explained.title}
                            </span>
                            <span className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] text-secondary">
                              {code}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-secondary">
                            {explained.detail}
                          </p>
                          {code === "PAYMENT_DECLINED" && (
                            <p className="mt-1 text-[11px] font-medium text-secondary">
                              {t.chat.tbcRecovery}
                            </p>
                          )}
                          {reason && (
                            <p className="mt-1 font-mono text-[10px] text-muted">{reason}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {turn.products && turn.products.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {turn.products.map((product) => (
                      <ProductCard key={`${product.shop}-${product.id}`} product={product} />
                    ))}
                  </div>
                )}

                {turn.picks && turn.picks.length > 0 && (
                  <div className="space-y-2">
                    {turn.picks.map((cart) => (
                      <PickCard
                        key={cart.order_id}
                        cart={cart}
                        order={ordersById[cart.order_id]}
                        onOpenOrder={onOpenOrder}
                      />
                    ))}
                  </div>
                )}

                {turn.text && (
                  <div className="whitespace-pre-wrap break-words py-2 text-base leading-relaxed text-ink">
                    {turn.text}
                    {streaming && isLatestAssistant && (
                      <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-ink align-middle" />
                    )}
                  </div>
                )}

                {turn.stopped && (
                  <div className="rounded-xl border border-ink/15 bg-paper px-3 py-2 text-xs text-secondary">
                    {t.chat.stoppedNotice}
                  </div>
                )}

                {turn.error && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs font-medium text-danger">
                    <span>{turn.error}</span>
                    {onRetryLast && isLatestAssistant && !streaming && (
                      <button
                        type="button"
                        onClick={onRetryLast}
                        className="shrink-0 rounded-md border border-danger/40 bg-surface px-2.5 py-1 font-display text-[11px] font-bold text-danger transition hover:bg-danger hover:text-on-danger"
                      >
                        {t.chat.retry}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs font-medium text-danger">
            <span>{error}</span>
            {onRetryLast && !streaming && (
              <button
                type="button"
                onClick={onRetryLast}
                className="shrink-0 rounded-md border border-danger/40 bg-surface px-2.5 py-1 font-display text-[11px] font-bold text-danger transition hover:bg-danger hover:text-on-danger"
              >
                {t.chat.retry}
              </button>
            )}
          </div>
        )}

        {pendingRequest}
        {streaming && (
          <div role="status" className="agent-working flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-ink">
            <ZekariMark size={18} />
            {t.workspace.checking}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-ink/10 p-3">
        {paused && <p role="status" className="mb-2 text-xs text-secondary">{t.workspace.pauseHint}</p>}
        {!mandate && !paused && (
          <p className="mb-2 text-[11px] font-medium text-warning">{t.chat.noMandateHint}</p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e);
              }
            }}
            rows={2}
            disabled={streaming || paused}
            aria-label={t.chat.placeholder}
            placeholder={t.chat.placeholder}
            className="min-w-0 flex-1 resize-none rounded-md border border-line-strong bg-recess px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:bg-surface disabled:opacity-60"
          />
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              className="h-10 shrink-0 rounded-md border border-line-strong bg-surface px-4 text-xs font-semibold text-ink transition hover:opacity-90"
            >
              {t.chat.stop}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || paused}
              className="h-10 shrink-0 rounded-md bg-ink px-4 font-display text-xs font-bold text-inverse transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t.chat.send}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
