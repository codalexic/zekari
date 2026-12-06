"use client";

import { useEffect, useRef, useState } from "react";
import type { AuditEntry, CartMandate, Mandate, Order, SafeProduct, ToolResult } from "@zekari/shared";
import { useLang } from "@/lib/lang";
import { AuthorityCard } from "./AuthorityCard";
import { GateRoute } from "./GateMotion";
import { PassRequest } from "./PassRequest";
import { PlanChecklist, type PlanStep } from "./PlanChecklist";
import { PickCard, ProductCard } from "./ProductCard";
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
  visible, turns, plan, streaming, mandate, ordersById, blockedAfterApproval, paymentEntries,
  animatedDecisionSeq, paused, pendingCount, mandateState,
  onSend, onRetryLast, onStop, onOpenOrder, onInspect, onShowMandate, onReviewApprovals,
}: {
  visible: boolean;
  turns: ChatTurn[];
  plan: PlanStep[];
  streaming: boolean;
  mandate: Mandate | null;
  ordersById: Record<string, Order>;
  blockedAfterApproval: ReadonlySet<string>;
  paymentEntries: AuditEntry[];
  animatedDecisionSeq: number | null;
  paused: boolean;
  pendingCount: number;
  mandateState: "ready" | "loading" | "unavailable";
  onSend: (text: string) => void;
  onRetryLast?: () => void;
  onStop: () => void;
  onOpenOrder: (orderId: string) => void;
  onInspect: (seq: number) => void;
  onShowMandate: () => void;
  onReviewApprovals: () => void;
}) {
  const { t } = useLang();
  const [input, setInput] = useState("");
  const [atLatest, setAtLatest] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const firstTurn = turns[0];
  const lastTurn = turns.at(-1);
  const activeCall = streaming ? lastTurn?.toolCalls?.findLast((call) => !call.result && !call.cancelled) : undefined;
  const checking = activeCall?.name === "pay";
  const waiting = activeCall?.name === "wait_for_approval";
  const firstTurnTime = firstTurn?.at;
  const recentDecisions = firstTurnTime === undefined ? [] : paymentEntries.filter((entry) => Date.parse(entry.ts) >= firstTurnTime);
  const latestPayment = recentDecisions.at(-1)?.seq;
  const timeline = [
    ...turns.map((turn) => ({ time: turn.at, type: "turn", turn }) as const),
    ...recentDecisions.map((entry) => ({ time: Date.parse(entry.ts), type: "decision", entry }) as const),
  ].sort((a, b) => a.time - b.time);

  useEffect(() => {
    const pane = scroller.current;
    if (visible && pane?.clientHeight && followLatest.current && firstTurnTime !== undefined) pane.scrollTop = pane.scrollHeight;
  }, [visible, turns, plan, latestPayment, streaming, firstTurnTime]);

  function jumpToLatest() {
    const pane = scroller.current;
    if (!pane) return;
    followLatest.current = true;
    setAtLatest(true);
    pane.scrollTo({
      top: pane.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!input.trim() || paused || streaming) return;
    followLatest.current = true;
    setAtLatest(true);
    onSend(input.trim());
    setInput("");
  }

  return (
    <section className="shop-space" aria-labelledby="shop-title" data-empty={!firstTurn || undefined}>
      <div
        className="shop-scroll"
        ref={scroller}
        onScroll={() => {
          const pane = scroller.current;
          if (!pane?.clientHeight) return;
          const newest = pane.scrollHeight - pane.clientHeight - pane.scrollTop < 72;
          followLatest.current = newest;
          setAtLatest(newest);
        }}
        tabIndex={0}
        aria-label={t.studio.shop}
      >
        {!firstTurn ? (
          <div className="shop-cover">
            <div className="shop-heading">
              <h1 id="shop-title">{t.chat.emptyTitle}</h1>
              <p>{t.chat.emptyWithMandate}</p>
            </div>
            <AuthorityCard mandate={mandate} state={mandateState} onOpen={onShowMandate} />
          </div>
        ) : (
          <div className="shop-conversation">
            <h1 id="shop-title" className="sr-only">{t.studio.shop}</h1>
            {timeline.map((item) => {
              if (item.type === "decision") {
                return (
                  <PassRequest key={"decision-" + item.entry.seq} entry={item.entry}
                    order={item.entry.order_id ? ordersById[item.entry.order_id] : undefined}
                    animateDecision={item.entry.seq === animatedDecisionSeq}
                    onInspect={() => onInspect(item.entry.seq)} onEditMandate={onShowMandate} />
                );
              }
              const { turn } = item;
              if (turn.role === "user") {
                return <div className="shop-user" key={turn.id}><p>{turn.text}</p></div>;
              }
              const blocked = turn.toolCalls?.filter((call) =>
                call.result?.ok === false && call.result.blocked.code !== "NEEDS_APPROVAL",
              ) ?? [];
              return (
                <section key={turn.id} className="shop-response">
                  {turn.text && <p className="shop-agent-text">{turn.text}</p>}
                  {blocked.map((call) => call.result && !call.result.ok && (
                    <p key={call.id} className="studio-message" role="status">
                      <strong>{t.blocks[call.result.blocked.code].title}</strong>
                      <span>{t.blocks[call.result.blocked.code].detail}</span>
                    </p>
                  ))}
                  {!!turn.products?.length && (
                    <div className="shop-products">
                      {turn.products.map((product) => <ProductCard key={product.shop + "-" + product.id} product={product} />)}
                    </div>
                  )}
                  {turn.picks?.map((cart) => (
                    <PickCard key={cart.order_id} cart={cart} order={ordersById[cart.order_id]}
                      blockedAfterApproval={blockedAfterApproval.has(cart.order_id)} onOpenOrder={onOpenOrder} />
                  ))}
                  {!!turn.toolCalls?.length && (
                    <details className="ui-disclosure">
                      <summary>{t.workspace.activity}<WorkspaceIcon name="chevron" size={16} /></summary>
                      <ul className="divide-y divide-line text-sm">
                        {turn.toolCalls.map((call) => (
                          <li key={call.id} className="py-2 break-words">
                            {t.tools[call.name] || call.name}
                            {call.cancelled && " · " + t.chat.cancelled}
                            {!call.result && !call.cancelled && " · " + t.workspace.checking}
                            {call.result && !call.result.ok && <p className="text-xs text-secondary">{call.result.blocked.reason}</p>}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {turn.stopped && <p className="text-sm text-secondary">{t.chat.stoppedNotice}</p>}
                  {turn.error && (
                    <div className="studio-message" role="alert">
                      <span>{turn.error}</span>
                      {turn.id === lastTurn?.id && onRetryLast && !streaming && !paused && (
                        <button type="button" className="ui-button ui-outline" onClick={onRetryLast}>{t.chat.retry}</button>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
            {streaming && (
              <div role="status" className="shop-working">
                {checking && <GateRoute key={activeCall?.id} state="checking" animate />}
                <span>{checking ? t.chat.checkingPayment : waiting ? t.chat.waitingForApproval : activeCall ? t.tools[activeCall.name] || t.chat.working : t.chat.working}</span>
              </div>
            )}
            {plan.length > 0 && <PlanChecklist steps={plan} streaming={streaming} />}
          </div>
        )}
      </div>
      <form onSubmit={submit} className="shop-form">
        <div className="shop-form-actions">
          {pendingCount > 0 && (
            <button type="button" onClick={onReviewApprovals} className="studio-review">
              <WorkspaceIcon name="approval" size={18} />{t.studio.review(pendingCount)}<WorkspaceIcon name="arrow" size={16} />
            </button>
          )}
          {!atLatest && firstTurn && <button type="button" onClick={jumpToLatest} className="ui-button ui-quiet">{t.workspace.pinLatest}</button>}
        </div>
        {paused && <p role="status" className="pb-2 text-sm text-secondary">{t.workspace.pauseHint}</p>}
        <div className="shop-composer">
          <WorkspaceIcon name="search" size={23} />
          <textarea
            rows={1}
            value={input}
            aria-label={t.chat.placeholder}
            placeholder={t.chat.placeholder}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
            }}
            disabled={streaming || paused}
          />
          {streaming ? (
            <button type="button" className="studio-submit" onClick={onStop} aria-label={t.chat.stop} title={t.chat.stop}><WorkspaceIcon name="stop" size={19} /></button>
          ) : (
            <button type="submit" className="studio-submit" disabled={!input.trim() || paused} aria-label={t.chat.send} title={t.chat.send}><WorkspaceIcon name="send" size={20} /></button>
          )}
        </div>
      </form>
    </section>
  );
}
