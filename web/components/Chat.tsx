"use client";

import { useEffect, useRef, useState } from "react";
import type { AuditEntry, CartMandate, Mandate, Order, SafeProduct, ToolResult } from "@zekari/shared";
import { useLang } from "@/lib/lang";
import { PlanChecklist, type PlanStep } from "./PlanChecklist";
import { PickCard, ProductCard } from "./ProductCard";
import { PassRequest } from "./PassRequest";
import { GateRoute } from "./GateMotion";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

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
  mandate,
  ordersById,
  blockedAfterApproval,
  onSend,
  onRetryLast,
  onStop,
  onOpenOrder,
  paymentEntries,
  selectedEntry,
  animatedDecisionSeq,
  onInspect,
  onEditMandate,
  onShowMandate,
  mandateReady,
  paused,
  pendingCount,
  pendingRequest,
}: {
  turns: ChatTurn[];
  plan: PlanStep[];
  streaming: boolean;
  mandate: Mandate | null;
  ordersById: Record<string, Order>;
  blockedAfterApproval: ReadonlySet<string>;
  onSend: (text: string) => void;
  onRetryLast?: () => void;
  onStop: () => void;
  onOpenOrder: (orderId: string) => void;
  paymentEntries: AuditEntry[];
  selectedEntry: number | null;
  animatedDecisionSeq: number | null;
  onInspect: (seq: number) => void;
  onEditMandate: () => void;
  onShowMandate: () => void;
  mandateReady: boolean;
  paused: boolean;
  pendingCount: number;
  pendingRequest: React.ReactNode;
}) {
  const { t } = useLang();
  const [input, setInput] = useState("");
  const [atLatest, setAtLatest] = useState(true);
  const followLatest = useRef(true);
  const threadRef = useRef<HTMLDivElement>(null);
  const approvalRegionRef = useRef<HTMLDivElement>(null);
  const latestPayment = paymentEntries.at(-1)?.seq;
  const hasPendingRequest = pendingRequest !== null;
  const hasTimeline = turns.length > 0 || paymentEntries.length > 0 || hasPendingRequest;
  const needsMandate = !mandate || mandate.revoked || Date.parse(mandate.expires_at) <= Date.now();
  const timeline = [
    ...turns.map((turn) => ({ kind: "turn", time: turn.at, turn }) as const),
    ...paymentEntries.map((entry) => ({ kind: "payment", time: Date.parse(entry.ts), entry }) as const),
  ].sort((a, b) => a.time - b.time);
  const lastTurn = turns.at(-1);
  const activeCall = streaming ? lastTurn?.toolCalls?.findLast((call) => !call.result && !call.cancelled) : undefined;
  const checkingPayment = activeCall?.name === "pay";
  const waitingForOwner = activeCall?.name === "wait_for_approval";
  const workingText = checkingPayment ? t.chat.checkingPayment
    : waitingForOwner ? t.chat.waitingForApproval
    : activeCall ? t.tools[activeCall.name] || t.chat.working : t.chat.working;

  useEffect(() => {
    const thread = threadRef.current;
    if (thread && hasTimeline && followLatest.current) thread.scrollTop = thread.scrollHeight;
  }, [turns, plan, streaming, latestPayment, hasTimeline, hasPendingRequest, pendingCount]);

  function updateScrollPosition() {
    const thread = threadRef.current;
    if (!thread?.clientHeight) return;
    const nearEnd = thread.scrollHeight - thread.clientHeight - thread.scrollTop < 72;
    followLatest.current = nearEnd;
    setAtLatest(nearEnd);
  }

  function send(message: string) {
    followLatest.current = true;
    setAtLatest(true);
    onSend(message);
  }

  function jumpToLatest() {
    const thread = threadRef.current;
    if (!thread) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    thread.scrollTo({ top: thread.scrollHeight, behavior: reducedMotion ? "auto" : "smooth" });
  }

  function reviewApproval() {
    const request = approvalRegionRef.current?.querySelector<HTMLElement>("[data-approval-request]");
    if (!request) return;
    request.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    request.focus({ preventScroll: true });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming || paused) return;
    setInput("");
    send(trimmed);
  }

  function errorRow(message: string, retry: boolean) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger">
        <span className="min-w-0 break-words">{message}</span>
        {retry && onRetryLast && !streaming && !paused && (
          <button type="button" onClick={onRetryLast} className="ui-button ui-outline !min-h-8 !border-danger !px-2.5 !py-1 !text-xs !text-danger">
            {t.chat.retry}
          </button>
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby="gate-title" className="workspace-stage flex h-full min-h-0 flex-col overflow-hidden">
      <header className="workspace-stage-header flex min-h-[3.75rem] shrink-0 items-center justify-between gap-2 border-b border-line px-4 sm:px-7">
        <h2 id="gate-title" className="min-w-0 text-panel-title font-medium">{t.workspace.gate}</h2>
        {pendingCount > 0 && (
          <button type="button" onClick={reviewApproval} aria-controls="pending-approvals" className="review-approval ui-button ui-outline shrink-0 !min-h-9 !px-2.5 !text-xs">
            {t.approval.review(pendingCount)}
            <WorkspaceIcon name="arrow" size={14} />
          </button>
        )}
      </header>

      <div
        ref={threadRef}
        onScroll={updateScrollPosition}
        tabIndex={0}
        aria-label={t.workspace.gate}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-2px]"
      >
        {!hasTimeline ? (
          <div className="mx-auto flex min-h-full max-w-[37rem] flex-col items-start justify-center px-5 py-7 sm:px-8">
            <h3 className="max-w-[17ch] text-balance text-[clamp(2rem,4vw,3.625rem)] font-medium leading-[1.08] tracking-tight text-ink">
              {t.chat.emptyTitle}
            </h3>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-secondary sm:text-base">
              {mandateReady && needsMandate ? t.chat.emptyNoMandate : t.chat.emptyWithMandate}
            </p>
            {needsMandate && mandateReady && (
              <button type="button" onClick={onShowMandate} className="ui-button ui-primary material-action mt-5">
                {t.workspace.startMandate}
                <WorkspaceIcon name="arrow" size={17} />
              </button>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-[48rem] space-y-6 px-4 py-5 sm:px-7 sm:py-7">
            {plan.length > 0 && <PlanChecklist steps={plan} streaming={streaming} />}
            {timeline.map((item) => {
              if (item.kind === "payment") {
                const entry = item.entry;
                return (
                  <PassRequest
                    key={"audit-" + entry.seq}
                    entry={entry}
                    order={entry.order_id ? ordersById[entry.order_id] : undefined}
                    selected={entry.seq === selectedEntry}
                    animateDecision={entry.seq === animatedDecisionSeq}
                    onInspect={() => onInspect(entry.seq)}
                    onEditMandate={onEditMandate}
                  />
                );
              }

              const { turn } = item;
              if (turn.role === "user") {
                return (
                  <div key={turn.id} className="flex justify-end">
                    <p className="max-w-[94%] whitespace-pre-wrap break-words rounded-xl bg-recess px-4 py-3 text-base leading-relaxed sm:max-w-[83%]">{turn.text}</p>
                  </div>
                );
              }

              const blockedCalls = turn.toolCalls?.flatMap((call) =>
                call.result && !call.result.ok ? [{ id: call.id, ...call.result.blocked }] : [],
              ) ?? [];
              const isLatest = turn.id === lastTurn?.id;
              const visibleBlocks = blockedCalls.filter(({ code }) => !isLatest || code !== "NEEDS_APPROVAL" || pendingCount === 0);

              return (
                <div key={turn.id} className="space-y-3">
                  {turn.text && <p className="whitespace-pre-wrap break-words text-base leading-relaxed">{turn.text}</p>}

                  {visibleBlocks.map(({ id, code }) => (
                    <div key={id} className="space-y-2 rounded-xl border border-line px-4 py-3">
                      <StatusChip decision={code === "NEEDS_APPROVAL" ? "approval" : "block"} />
                      <p className="text-sm font-medium">{t.blocks[code].title}</p>
                      <p className="text-sm text-secondary">{t.blocks[code].detail}</p>
                      {code === "PAYMENT_DECLINED" && <p className="text-sm text-secondary">{t.chat.tbcRecovery}</p>}
                    </div>
                  ))}

                  {turn.products && turn.products.length > 0 && (
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
                      {turn.products.map((product) => <ProductCard key={product.shop + "-" + product.id} product={product} />)}
                    </div>
                  )}

                  {turn.picks && turn.picks.length > 0 && (
                    <div className="space-y-2">
                      {turn.picks.map((cart) => (
                        <PickCard
                          key={cart.order_id}
                          cart={cart}
                          order={ordersById[cart.order_id]}
                          blockedAfterApproval={blockedAfterApproval.has(cart.order_id)}
                          onOpenOrder={onOpenOrder}
                        />
                      ))}
                    </div>
                  )}

                  {turn.toolCalls && turn.toolCalls.length > 0 && (
                    <details className="ui-disclosure text-secondary">
                      <summary>
                        <span>{t.workspace.activity} <span className="ml-1 text-xs tabular-nums text-secondary">{turn.toolCalls.length}</span></span>
                        <WorkspaceIcon name="chevron" size={16} />
                      </summary>
                      <ul className="divide-y divide-line">
                        {turn.toolCalls.map((call) => {
                          const blocked = call.result && !call.result.ok ? call.result.blocked : null;
                          return (
                            <li key={call.id} className="space-y-1 py-2 text-sm">
                              <p>
                                {t.tools[call.name] || call.name}
                                {call.cancelled && <> · {t.chat.cancelled}</>}
                                {!call.result && !call.cancelled && <> · {t.workspace.checking}</>}
                              </p>
                              {blocked && <p className="break-words text-xs">{blocked.code}: {blocked.reason}</p>}
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  )}
                  {turn.stopped && <p className="text-sm text-secondary">{t.chat.stoppedNotice}</p>}
                  {turn.error && errorRow(turn.error, isLatest)}
                </div>
              );
            })}
            {pendingRequest && <div id="pending-approvals" ref={approvalRegionRef}>{pendingRequest}</div>}
            {streaming && (!waitingForOwner || pendingCount === 0) && (
              <div role="status" className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-1 text-sm font-medium text-secondary">
                {checkingPayment && <GateRoute key={activeCall?.id} state="checking" animate />}
                <span>{workingText}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="shrink-0 border-t border-line px-3 py-3 sm:px-6 sm:py-4">
        <div className="relative mx-auto max-w-[44rem]">
          {!atLatest && (
            <button
              type="button"
              onClick={jumpToLatest}
              className="ui-button ui-outline absolute bottom-[calc(100%+1.625rem)] right-0 z-10 bg-surface shadow-sm"
            >
              {t.workspace.pinLatest}
              <span className="rotate-180"><WorkspaceIcon name="send" size={16} /></span>
            </button>
          )}
          {paused && <p role="status" className="mb-2 text-xs text-secondary">{t.workspace.pauseHint}</p>}
          {hasTimeline && needsMandate && !paused && (
            <p className="mb-2 text-xs text-secondary">{t.chat.noMandateHint}</p>
          )}
          <div className="gate-composer flex items-end gap-2 border border-line-strong bg-paper p-1.5">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
              }}
              rows={2}
              disabled={streaming || paused}
              aria-label={t.chat.placeholder}
              placeholder={t.chat.placeholder}
              className="min-w-0 flex-1 resize-none rounded-md border-0 bg-transparent px-2.5 py-2 text-base leading-snug text-ink placeholder:text-secondary focus-visible:outline-none disabled:opacity-60"
            />
            {streaming ? (
              <button type="button" onClick={onStop} aria-label={t.chat.stop} title={t.chat.stop} className="ui-button ui-outline mb-0.5 mr-0.5 !p-2.5">
                <WorkspaceIcon name="stop" size={19} />
                <span className="hidden sm:inline">{t.chat.stop}</span>
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() || paused} aria-label={t.chat.send} title={t.chat.send} className="ui-button ui-primary material-action mb-0.5 mr-0.5 !p-2.5">
                <WorkspaceIcon name="send" size={19} />
                <span className="hidden sm:inline">{t.chat.send}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
