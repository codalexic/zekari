"use client";

import { useEffect, useRef, useState } from "react";
import type { CartMandate, Mandate, Order, SafeProduct, ToolResult } from "@zekari/shared";
import { BLOCK_EXPLANATIONS, TOOL_LABELS } from "@/lib/format";
import { PlanChecklist, type PlanStep } from "./PlanChecklist";
import { PickCard, ProductCard } from "./ProductCard";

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
  text: string;
  toolCalls?: ChatToolCall[];
  products?: SafeProduct[];
  picks?: CartMandate[];
  error?: string;
  stopped?: boolean;
};

const QUICK_PROMPTS = [
  "მჭირდება ლეპტოპი პროგრამირებისთვის, i7, 16GB, 1TB, და ლეპტოპის ჩანთა.",
  "ზამთრის ქურთუკიც მინდა",
];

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
}) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, plan, streaming]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    setInput("");
    onSend(trimmed);
  }

  return (
    <section className="flex h-full min-h-[520px] flex-col rounded-2xl border border-ink/15 bg-white shadow-sm lg:min-h-0">
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
        <div>
          <h2 className="font-display text-sm font-bold tracking-tight text-ink">
            სავაჭრო აგენტი
          </h2>
          <p className="text-[11px] text-ink/55">
            Claude Sonnet 5.5 · მხოლოდ Zekari Shield MCP-ის გავლით
          </p>
        </div>
        {streaming ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-1 text-[11px] font-semibold text-ink">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-ink" />
            მუშაობს...
          </span>
        ) : (
          <span className="rounded-full border border-ink/15 bg-paper px-2.5 py-1 text-[11px] font-medium text-ink/70">
            მზადაა
          </span>
        )}
      </div>

      {plan.length > 0 && (
        <div className="border-b border-ink/10 px-4 py-3">
          <PlanChecklist steps={plan} streaming={streaming} />
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {turns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink font-display text-lg font-bold text-lime">
              Z
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-ink">
              უთხარი აგენტს რა იყიდოს
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink/60">
              {mandate
                ? "აგენტი შეადარებს TechHub-სა და Saxli-ს, შეამოწმებს ლიმიტებს და საჭიროებისას მოგთხოვს დადასტურებას."
                : "ჯერ მარცხენა პანელში მოაწერე ხელი მანდატს, შემდეგ მისწერე აგენტს სასურველი ნივთი."}
            </p>

            <div className="mt-5 flex w-full max-w-md flex-col gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={streaming}
                  onClick={() => onSend(prompt)}
                  className="rounded-xl border border-ink/15 bg-paper px-3.5 py-2.5 text-left text-xs text-ink transition hover:border-ink hover:bg-lime/35 disabled:opacity-50"
                >
                  „{prompt}“
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn, turnIdx) => {
            if (turn.role === "user") {
              return (
                <div key={turn.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3.5 py-2.5 text-sm leading-relaxed text-paper">
                    {turn.text}
                  </div>
                </div>
              );
            }

            const isLatestAssistant = turnIdx === turns.length - 1;
            const isThinking =
              streaming &&
              isLatestAssistant &&
              !turn.text &&
              (turn.toolCalls?.length ?? 0) === 0 &&
              !turn.error;

            const blockedCalls = (turn.toolCalls ?? []).filter(
              (tc): tc is ChatToolCall & { result: { ok: false; blocked: { code: keyof typeof BLOCK_EXPLANATIONS; reason: string } } } =>
                Boolean(tc.result && !tc.result.ok),
            );

            return (
              <div key={turn.id} className="space-y-2.5">
                {isThinking && (
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-ink/12 bg-paper/80 px-3.5 py-2.5 text-xs text-ink/70">
                    <span className="flex gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink [animation-delay:-0.2s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink [animation-delay:-0.1s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink" />
                    </span>
                    <span>აგენტი ფიქრობს და ამოწმებს მანდატს...</span>
                  </div>
                )}

                {turn.toolCalls && turn.toolCalls.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {turn.toolCalls.map((tc) => {
                      const label = TOOL_LABELS[tc.name] || tc.name;
                      const pending = !tc.result && !tc.cancelled;
                      const blocked = tc.result && !tc.result.ok ? tc.result.blocked : null;
                      const explained = blocked ? BLOCK_EXPLANATIONS[blocked.code] : null;
                      return (
                        <div
                          key={tc.id}
                          title={blocked ? `${blocked.code}: ${blocked.reason}` : tc.name}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                            tc.cancelled
                              ? "border-ink/20 bg-paper text-ink/50"
                              : pending
                                ? "border-ink/20 bg-paper text-ink"
                                : blocked
                                  ? blocked.code === "NEEDS_APPROVAL"
                                    ? "border-warning bg-warning/15 text-ink"
                                    : "border-danger/40 bg-danger/10 text-danger"
                                  : "border-ink/15 bg-lime/35 text-ink"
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
                                    : "bg-lime-strong"
                            }`}
                          />
                          <span>{label}</span>
                          {tc.cancelled && <span>· შეწყდა</span>}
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
                      const explained = BLOCK_EXPLANATIONS[code];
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
                            <span className={`font-display font-bold ${isApproval ? "text-ink" : "text-danger"}`}>
                              {explained.title}
                            </span>
                            <span className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] text-ink/75">
                              {code}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-ink/75">
                            {explained.detail}
                          </p>
                          {code === "PAYMENT_DECLINED" && (
                            <p className="mt-1 text-[11px] font-medium text-ink/80">
                              ბიუჯეტი ავტომატურად დაბრუნდა — აგენტი ალტერნატიულ მაღაზიას სცდის.
                            </p>
                          )}
                          {reason && (
                            <p className="mt-1 font-mono text-[10px] text-ink/50">{reason}</p>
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
                  <div className="rounded-2xl rounded-tl-sm border border-ink/12 bg-paper/75 px-3.5 py-3 text-sm leading-relaxed text-ink whitespace-pre-wrap">
                    {turn.text}
                    {streaming && isLatestAssistant && (
                      <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-ink align-middle" />
                    )}
                  </div>
                )}

                {turn.stopped && (
                  <div className="rounded-xl border border-ink/15 bg-paper px-3 py-2 text-xs text-ink/65">
                    პასუხი მომხმარებლის მიერ შეჩერდა.
                  </div>
                )}

                {turn.error && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-xs font-medium text-danger">
                    <span>{turn.error}</span>
                    {onRetryLast && isLatestAssistant && !streaming && (
                      <button
                        type="button"
                        onClick={onRetryLast}
                        className="shrink-0 rounded-lg border border-danger/40 bg-white px-2.5 py-1 font-display text-[11px] font-bold text-danger transition hover:bg-danger hover:text-white"
                      >
                        ხელახლა ცდა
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
                className="shrink-0 rounded-lg border border-danger/40 bg-white px-2.5 py-1 font-display text-[11px] font-bold text-danger transition hover:bg-danger hover:text-white"
              >
                ხელახლა ცდა
              </button>
            )}
          </div>
        )}

        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="border-t border-ink/10 p-3">
        {!mandate && (
          <p className="mb-2 text-[11px] font-medium text-warning">
            რჩევა: მანდატი ჯერ არ არის გააქტიურებული — შექმენი მარცხენა პანელში.
          </p>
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
            disabled={streaming}
            placeholder="მაგ: მჭირდება ლეპტოპი პროგრამირებისთვის, i7, 16GB, 1TB..."
            className="flex-1 resize-none rounded-xl border border-ink/20 bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-ink focus:bg-white focus:outline-none disabled:opacity-60"
          />
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              className="h-10 shrink-0 rounded-xl border border-danger bg-danger px-4 font-display text-xs font-bold text-white transition hover:opacity-90"
            >
              შეჩერება
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="h-10 shrink-0 rounded-xl bg-ink px-4 font-display text-xs font-bold text-lime transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              გაგზავნა
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
