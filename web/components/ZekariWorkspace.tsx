"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Approval,
  AuditEntry,
  CartMandate,
  Mandate,
  MandateParams,
  Order,
  SafeProduct,
} from "@zekari/shared";
import {
  createMandate,
  decideApproval,
  GATEWAY_URL,
  getCurrentMandate,
  getPendingApprovals,
  MOCK_CHAIN,
  revokeMandate,
  streamAgent,
  verifyAudit,
  type AgentMessageParam,
  type DemoSettings,
} from "@/lib/api";
import { extractTxSig, formatLari, ORDER_STATUS_LABELS, SHOP_META } from "@/lib/format";
import { ApprovalModal } from "./ApprovalModal";
import { Chat, type ChatTurn } from "./Chat";
import { DemoPanel } from "./DemoPanel";
import { MandateCard } from "./MandateCard";
import { MandateForm } from "./MandateForm";
import { OrderDrawer } from "./OrderDrawer";
import type { PlanStep } from "./PlanChecklist";
import { ShieldFeed } from "./ShieldFeed";

function isProductArray(v: unknown): v is SafeProduct[] {
  return (
    Array.isArray(v) &&
    v.every(
      (x) =>
        Boolean(x) &&
        typeof x === "object" &&
        typeof (x as SafeProduct).id === "string" &&
        typeof (x as SafeProduct).price === "number" &&
        typeof (x as SafeProduct).quarantined === "boolean",
    )
  );
}

function isSingleProduct(v: unknown): v is SafeProduct {
  return (
    Boolean(v) &&
    typeof v === "object" &&
    typeof (v as SafeProduct).id === "string" &&
    typeof (v as SafeProduct).price === "number" &&
    typeof (v as SafeProduct).quarantined === "boolean"
  );
}

function isCartMandate(v: unknown): v is CartMandate {
  return (
    Boolean(v) &&
    typeof v === "object" &&
    (v as CartMandate).type === "CartMandate" &&
    typeof (v as CartMandate).order_id === "string"
  );
}

export function ZekariWorkspace() {
  // Mandate state
  const [mandate, setMandate] = useState<Mandate | null>(null);
  const [mandateLoading, setMandateLoading] = useState(true);
  const [mandateError, setMandateError] = useState<string | null>(null);
  const [mandateActionBusy, setMandateActionBusy] = useState(false);
  const [mandateActionError, setMandateActionError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Chat + agent history state
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [history, setHistory] = useState<AgentMessageParam[]>([]);
  const [plan, setPlan] = useState<PlanStep[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastUserPrompt, setLastUserPrompt] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeTurnIdRef = useRef<string | null>(null);

  // Audit feed state
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [streamState, setStreamState] = useState<"connecting" | "live" | "error">("connecting");
  const [streamNonce, setStreamNonce] = useState(0);
  const [chainStatus, setChainStatus] = useState<{
    loading: boolean;
    ok: boolean | null;
    broken: number | null;
    error?: string;
  }>({ loading: true, ok: null, broken: null });

  // Orders, approvals & overlays
  const [ordersById, setOrdersById] = useState<Record<string, Order>>({});
  const [pendingApprovals, setPendingApprovals] = useState<Approval[]>([]);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoSettings, setDemoSettings] = useState<DemoSettings>({
    shield: true,
    declineNextTbc: false,
  });

  const refreshMandate = useCallback(async () => {
    try {
      const m = await getCurrentMandate();
      setMandate(m);
      setMandateError(null);
      if (m) setShowCreateForm(false);
    } catch (err) {
      setMandateError(err instanceof Error ? err.message : "მანდატის ჩატვირთვა ვერ მოხერხდა");
    } finally {
      setMandateLoading(false);
    }
  }, []);

  const refreshApprovals = useCallback(async () => {
    try {
      const list = await getPendingApprovals();
      setPendingApprovals(list);
    } catch {
      // gateway might be temporarily unavailable
    }
  }, []);

  const runVerifyAudit = useCallback(async () => {
    setChainStatus((prev) => ({ ...prev, loading: true }));
    try {
      const res = await verifyAudit();
      setChainStatus({ loading: false, ok: res.ok, broken: res.broken });
    } catch (err) {
      setChainStatus({
        loading: false,
        ok: null,
        broken: null,
        error: err instanceof Error ? err.message : "verify failed",
      });
    }
  }, []);

  const updateOrder = useCallback((orderId: string, patch: Partial<Order>) => {
    setOrdersById((prev) => {
      const existing = prev[orderId];
      if (!existing) return prev;
      return { ...prev, [orderId]: { ...existing, ...patch } };
    });
  }, []);

  // Initial data load
  useEffect(() => {
    refreshMandate();
    refreshApprovals();
    runVerifyAudit();
  }, [refreshMandate, refreshApprovals, runVerifyAudit]);

  // Keyboard shortcuts: D toggles DemoPanel, Escape closes overlays
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        setDrawerOpen(false);
        setDemoOpen(false);
        return;
      }

      if (!isField && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        setDemoOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Live SSE audit stream from gateway
  const verifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mandateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setStreamState("connecting");
    const es = new EventSource(`${GATEWAY_URL}/audit/stream`);

    es.onopen = () => {
      setStreamState("live");
    };

    es.onerror = () => {
      setStreamState("error");
    };

    es.onmessage = (ev) => {
      let entry: AuditEntry;
      try {
        entry = JSON.parse(ev.data) as AuditEntry;
      } catch {
        return;
      }

      setStreamState("live");
      setAuditEntries((prev) => {
        if (prev.some((p) => p.seq === entry.seq)) return prev;
        return [...prev, entry];
      });

      // Debounced chain integrity verification
      if (verifyTimerRef.current) clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = setTimeout(() => {
        runVerifyAudit();
      }, 400);

      // Sync demo shield status
      if (entry.action === "demo_shield" && entry.reason) {
        setDemoSettings((s) => ({ ...s, shield: entry.reason === "on" }));
      }
      if (entry.action === "demo_decline_next") {
        setDemoSettings((s) => ({ ...s, declineNextTbc: true }));
      }
      if (entry.action === "demo_reset") {
        setDemoSettings({ shield: true, declineNextTbc: false });
      }

      // Sync mandate budget when financial/mandate events happen
      if (
        entry.action === "create_mandate" ||
        entry.action === "revoke_mandate" ||
        entry.action === "pay" ||
        entry.action === "refund" ||
        entry.action === "demo_reset"
      ) {
        if (mandateTimerRef.current) clearTimeout(mandateTimerRef.current);
        mandateTimerRef.current = setTimeout(() => {
          refreshMandate();
        }, 250);
      }

      // Sync pending approvals immediately
      if (
        entry.decision === "approval" ||
        entry.action === "approval_decision" ||
        entry.action === "approval_expired"
      ) {
        refreshApprovals();
      }

      // Sync order lifecycle states from live gateway/courier events
      if (entry.order_id) {
        const oid = entry.order_id;
        if (entry.action === "pay" && entry.decision === "allow") {
          const tx = extractTxSig(entry.reason) ?? undefined;
          updateOrder(oid, { status: "funded", ...(tx ? { tx } : {}) });
          if (entry.reason?.includes("tbc")) {
            setDemoSettings((s) => ({ ...s, declineNextTbc: false }));
          }
        } else if (entry.action === "pay" && entry.decision === "approval") {
          updateOrder(oid, { status: "awaiting_approval" });
        } else if (entry.action === "pay" && entry.decision === "block" && entry.reason?.includes("PAYMENT_DECLINED")) {
          updateOrder(oid, { status: "declined" });
          setDemoSettings((s) => ({ ...s, declineNextTbc: false }));
        } else if (entry.action === "courier_shipped") {
          updateOrder(oid, { status: "shipped" });
        } else if (entry.action === "confirm_delivery" && entry.decision === "info") {
          updateOrder(oid, { status: "delivered", delivered_at: entry.ts });
        } else if (entry.action === "refund" && entry.decision === "allow") {
          updateOrder(oid, { status: "refunded" });
        } else if (entry.action === "refund" && entry.reason?.includes("dispute")) {
          updateOrder(oid, { status: "disputed" });
        } else if (entry.action === "release" && entry.decision === "allow") {
          updateOrder(oid, { status: "released" });
        } else if (entry.action === "approval_decision" && entry.decision === "block") {
          updateOrder(oid, { status: "declined" });
        }
      }
    };

    return () => {
      es.close();
      if (verifyTimerRef.current) clearTimeout(verifyTimerRef.current);
      if (mandateTimerRef.current) clearTimeout(mandateTimerRef.current);
    };
  }, [streamNonce, refreshMandate, refreshApprovals, runVerifyAudit, updateOrder]);

  async function handleCreateMandate(params: MandateParams) {
    setMandateActionBusy(true);
    setMandateActionError(null);
    try {
      const { mandate: created } = await createMandate(params);
      setMandate(created);
      setShowCreateForm(false);
    } catch (err) {
      setMandateActionError(err instanceof Error ? err.message : "მანდატის შექმნა ვერ მოხერხდა");
    } finally {
      setMandateActionBusy(false);
    }
  }

  async function handleRevokeMandate() {
    setMandateActionBusy(true);
    setMandateActionError(null);
    try {
      const { mandate: updated } = await revokeMandate();
      setMandate(updated);
    } catch (err) {
      setMandateActionError(err instanceof Error ? err.message : "მანდატის გაუქმება ვერ მოხერხდა");
    } finally {
      setMandateActionBusy(false);
    }
  }

  async function handleApprovalDecision(approvalId: string, approve: boolean) {
    setApprovalBusy(true);
    setApprovalError(null);
    try {
      await decideApproval(approvalId, approve);
      await Promise.all([refreshApprovals(), refreshMandate()]);
    } catch (err) {
      setApprovalError(err instanceof Error ? err.message : "გადაწყვეტილების გაგზავნა ვერ მოხერხდა");
    } finally {
      setApprovalBusy(false);
    }
  }

  async function handleSendMessage(text: string) {
    setChatError(null);
    setLastUserPrompt(text);
    const userTurnId = `u-${Date.now()}`;
    const assistantTurnId = `a-${Date.now() + 1}`;
    activeTurnIdRef.current = assistantTurnId;
    const nextHistory: AgentMessageParam[] = [...history, { role: "user", content: text }];

    setTurns((prev) => [
      ...prev,
      { id: userTurnId, role: "user", text },
      { id: assistantTurnId, role: "assistant", text: "", toolCalls: [], products: [], picks: [] },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    const toolNameById = new Map<string, string>();
    const markPendingToolsCancelled = (turnId: string) => {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                toolCalls: (t.toolCalls ?? []).map((tc) =>
                  tc.result ? tc : { ...tc, cancelled: true },
                ),
              }
            : t,
        ),
      );
    };

    try {
      await streamAgent(
        nextHistory,
        (event) => {
          if (event.type === "text") {
            setTurns((prev) =>
              prev.map((t) => (t.id === assistantTurnId ? { ...t, text: t.text + event.delta } : t)),
            );
            return;
          }

          if (event.type === "plan") {
            setPlan(event.steps);
            return;
          }

          if (event.type === "tool_call") {
            toolNameById.set(event.id, event.name);
            setTurns((prev) =>
              prev.map((t) =>
                t.id === assistantTurnId
                  ? {
                      ...t,
                      toolCalls: [
                        ...(t.toolCalls ?? []),
                        { id: event.id, name: event.name, input: event.input },
                      ],
                    }
                  : t,
              ),
            );
            return;
          }

          if (event.type === "tool_result") {
            const toolName = toolNameById.get(event.id);
            const result = event.result;

            if (result.ok) {
              if (toolName === "checkout" && isCartMandate(result.data)) {
                const cart = result.data;
                setOrdersById((prevOrders) => ({
                  ...prevOrders,
                  [cart.order_id]: prevOrders[cart.order_id] ?? {
                    order_id: cart.order_id,
                    shop: cart.shop,
                    rail: cart.rail,
                    total: cart.total,
                    category: cart.category,
                    items: cart.items,
                    status: "created",
                  },
                }));
              } else if (toolName === "pay" && result.data && typeof result.data === "object") {
                const payData = result.data as {
                  order_id?: string;
                  tx?: string;
                  status?: Order["status"];
                  payment_mandate?: Order["payment_mandate"];
                };
                if (payData.order_id) {
                  updateOrder(payData.order_id, {
                    status: payData.status ?? "funded",
                    ...(payData.tx ? { tx: payData.tx } : {}),
                    ...(payData.payment_mandate ? { payment_mandate: payData.payment_mandate } : {}),
                  });
                }
                refreshMandate();
              } else if (toolName === "track_order" && result.data && typeof result.data === "object") {
                const ord = result.data as Order;
                if (ord.order_id) {
                  setOrdersById((prevOrders) => ({ ...prevOrders, [ord.order_id]: ord }));
                }
              }
            } else if (result.blocked.code === "NEEDS_APPROVAL") {
              refreshApprovals();
            }

            setTurns((prev) =>
              prev.map((t) => {
                if (t.id !== assistantTurnId) return t;
                const updatedCalls = (t.toolCalls ?? []).map((tc) =>
                  tc.id === event.id ? { ...tc, result } : tc,
                );
                let products = t.products ?? [];
                let picks = t.picks ?? [];

                if (result.ok) {
                  if (toolName === "search_products" && isProductArray(result.data)) {
                    const seen = new Set(products.map((p) => `${p.shop}-${p.id}`));
                    const added = result.data.filter((p) => !seen.has(`${p.shop}-${p.id}`));
                    products = [...products, ...added];
                  } else if (toolName === "get_product" && isSingleProduct(result.data)) {
                    const key = `${result.data.shop}-${result.data.id}`;
                    if (!products.some((p) => `${p.shop}-${p.id}` === key)) {
                      products = [...products, result.data];
                    }
                  } else if (toolName === "checkout" && isCartMandate(result.data)) {
                    const cart = result.data;
                    if (!picks.some((p) => p.order_id === cart.order_id)) {
                      picks = [...picks, cart];
                    }
                  }
                }

                return { ...t, toolCalls: updatedCalls, products, picks };
              }),
            );
            return;
          }

          if (event.type === "error") {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === assistantTurnId
                  ? {
                      ...t,
                      error: event.message,
                      toolCalls: (t.toolCalls ?? []).map((tc) =>
                        tc.result ? tc : { ...tc, cancelled: true },
                      ),
                    }
                  : t,
              ),
            );
            return;
          }

          if (event.type === "done") {
            if ("messages" in event && Array.isArray(event.messages)) {
              setHistory(event.messages);
            }
            refreshMandate();
            refreshApprovals();
          }
        },
        controller.signal,
      );
    } catch (err) {
      markPendingToolsCancelled(assistantTurnId);
      if ((err as Error).name !== "AbortError") {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantTurnId
              ? {
                  ...t,
                  error: err instanceof Error ? err.message : "აგენტთან კავშირი ვერ მოხერხდა",
                }
              : t,
          ),
        );
      }
    } finally {
      abortRef.current = null;
      activeTurnIdRef.current = null;
      setStreaming(false);
    }
  }

  function handleRetryLast() {
    if (!lastUserPrompt || streaming) return;
    // Remove the failed trailing user+assistant pair before retrying cleanly
    setTurns((prev) => {
      if (prev.length >= 2 && prev[prev.length - 1].role === "assistant" && prev[prev.length - 2].role === "user") {
        return prev.slice(0, -2);
      }
      return prev;
    });
    handleSendMessage(lastUserPrompt);
  }

  function handleStop() {
    const activeId = activeTurnIdRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    if (activeId) {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === activeId
            ? {
                ...t,
                stopped: true,
                toolCalls: (t.toolCalls ?? []).map((tc) =>
                  tc.result ? tc : { ...tc, cancelled: true },
                ),
              }
            : t,
        ),
      );
    }
    setStreaming(false);
  }

  function handleOpenOrder(orderId: string) {
    setSelectedOrderId(orderId);
    setDrawerOpen(true);
  }

  function handleDemoResetDone() {
    abortRef.current?.abort();
    setTurns([]);
    setHistory([]);
    setPlan([]);
    setChatError(null);
    setOrdersById({});
    setPendingApprovals([]);
    setSelectedOrderId(null);
    setDrawerOpen(false);
    setMandate(null);
    setShowCreateForm(false);
    refreshMandate();
    runVerifyAudit();
  }

  const ordersList = Object.values(ordersById);
  const activeApproval = pendingApprovals[0] ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-ink/15 bg-paper/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink font-display text-sm font-bold text-lime">
              Z
            </span>
            <div>
              <h1 className="font-display text-base font-bold leading-none tracking-tight text-ink">
                Zekari
              </h1>
              <p className="mt-0.5 text-[11px] text-ink/60">
                სავაჭრო აგენტი · Zekari Shield
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-ink/15 bg-lime px-2.5 py-1 font-display text-[11px] font-bold text-ink">
              {MOCK_CHAIN ? "MOCK CHAIN" : "SOLANA DEVNET"}
            </span>
            <span className="hidden rounded-full border border-ink/15 bg-white px-2.5 py-1 text-[11px] font-medium text-ink/75 md:inline">
              Solana Escrow + TBC Rail
            </span>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-white px-3 py-1 text-[11px] font-semibold text-ink transition hover:border-ink hover:bg-lime/40"
            >
              <span>შეკვეთები</span>
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 font-mono text-[10px] font-bold text-lime">
                {ordersList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDemoOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                demoOpen
                  ? "border-ink bg-ink text-lime"
                  : "border-ink/20 bg-white text-ink/80 hover:border-ink"
              }`}
              title="დააჭირე D კლავიშს"
            >
              <kbd className="rounded bg-ink/10 px-1 font-mono text-[10px] font-bold">D</kbd>
              <span>დემო</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1640px] flex-1 grid-cols-1 gap-4 p-4 lg:h-[calc(100vh-57px)] lg:grid-cols-12 lg:overflow-hidden sm:p-5">
        {/* Left column: Mandate + quick Orders list */}
        <div className="flex flex-col gap-4 lg:col-span-3 lg:h-full lg:overflow-y-auto lg:pr-0.5">
          <section className="rounded-2xl border border-ink/15 bg-white p-4 shadow-sm">
            {mandateLoading ? (
              <div className="space-y-3">
                <div className="h-5 w-32 animate-pulse rounded bg-paper" />
                <div className="h-24 animate-pulse rounded-xl bg-paper" />
                <div className="h-10 animate-pulse rounded-xl bg-paper" />
              </div>
            ) : mandateError ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                  gateway-თან კავშირი ვერ მოხერხდა: {mandateError}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMandateLoading(true);
                    refreshMandate();
                  }}
                  className="w-full rounded-xl border border-ink bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-lime/40"
                >
                  ხელახლა ცდა
                </button>
              </div>
            ) : mandate && !showCreateForm ? (
              <MandateCard
                mandate={mandate}
                revoking={mandateActionBusy}
                error={mandateActionError}
                onRevoke={handleRevokeMandate}
                onNewMandate={() => setShowCreateForm(true)}
              />
            ) : (
              <MandateForm
                onSubmit={handleCreateMandate}
                submitting={mandateActionBusy}
                error={mandateActionError}
              />
            )}
          </section>

          <section className="rounded-2xl border border-ink/15 bg-white p-3.5 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide text-ink/70">
                ბოლო შეკვეთები
              </h3>
              <span className="font-mono text-[10px] text-ink/45">{ordersList.length}</span>
            </div>
            {ordersList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink/15 bg-paper/60 px-3 py-2.5 text-[11px] leading-relaxed text-ink/55">
                შეკვეთები ჯერ არ არის — აგენტის მიერ შექმნილი შეკვეთები აქ გამოჩნდება.
              </p>
            ) : (
              <div className="space-y-1.5">
                {ordersList.map((order) => (
                  <button
                    key={order.order_id}
                    type="button"
                    onClick={() => handleOpenOrder(order.order_id)}
                    className="flex w-full items-center justify-between rounded-xl border border-ink/12 bg-paper/75 px-3 py-2 text-left text-xs transition hover:border-ink hover:bg-lime/30"
                  >
                    <div>
                      <span className="font-semibold text-ink">
                        {SHOP_META[order.shop].name} #{order.order_id}
                      </span>
                      <span className="block text-[10px] text-ink/55">
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <span className="font-display font-bold tabular-nums text-ink">
                      {formatLari(order.total)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Middle column: Chat + Plan + ProductCards */}
        <div className="lg:col-span-5 lg:h-full lg:overflow-hidden">
          <Chat
            turns={turns}
            plan={plan}
            streaming={streaming}
            error={chatError}
            mandate={mandate}
            ordersById={ordersById}
            onSend={handleSendMessage}
            onRetryLast={handleRetryLast}
            onStop={handleStop}
            onOpenOrder={handleOpenOrder}
          />
        </div>

        {/* Right column: ShieldFeed */}
        <div className="lg:col-span-4 lg:h-full lg:overflow-hidden">
          <ShieldFeed
            entries={auditEntries}
            connectionState={streamState}
            chainStatus={chainStatus}
            shieldOn={demoSettings.shield}
            onReconnect={() => setStreamNonce((n) => n + 1)}
            onVerify={runVerifyAudit}
            onOpenOrder={handleOpenOrder}
          />
        </div>
      </main>

      <ApprovalModal
        approval={activeApproval}
        order={activeApproval ? ordersById[activeApproval.order_id] : undefined}
        submitting={approvalBusy}
        error={approvalError}
        onDecide={handleApprovalDecision}
      />

      <OrderDrawer
        open={drawerOpen}
        orders={ordersList}
        selectedOrderId={selectedOrderId}
        onSelectOrder={setSelectedOrderId}
        onClose={() => setDrawerOpen(false)}
        onOrderUpdated={(orderId, patch) => {
          updateOrder(orderId, patch);
          refreshMandate();
        }}
      />

      <DemoPanel
        open={demoOpen}
        settings={demoSettings}
        orders={ordersList}
        onClose={() => setDemoOpen(false)}
        onSettingsChange={setDemoSettings}
        onResetDone={handleDemoResetDone}
        onRefreshState={() => {
          refreshMandate();
          refreshApprovals();
        }}
      />
    </div>
  );
}
