"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
  buildApprovalTx,
  createMandate,
  decideApproval,
  GATEWAY_URL,
  getCurrentMandate,
  getApprovals,
  getAuditEntries,
  revokeMandate,
  streamAgent,
  verifyAudit,
  type AgentMessageParam,
  type DemoSettings,
} from "@/lib/api";
import { extractTxSig, findBlockCode } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { signApprovalTransaction } from "@/lib/phantom";
import { ApprovalRequest } from "./ApprovalRequest";
import { Chat, type ChatTurn } from "./Chat";
import { DemoPanel } from "./DemoPanel";
import { MandateCard } from "./MandateCard";
import { MandateForm } from "./MandateForm";
import { OrderDrawer } from "./OrderDrawer";
import type { PlanStep } from "./PlanChecklist";
import { Inspector } from "./Inspector";
import { TopBar } from "./TopBar";
import { parseWorkspaceView, type WorkspaceView } from "@/lib/workspace-view";
import { OrdersBoard } from "./OrdersBoard";
import { GateRoute } from "./GateMotion";
import { WorkspaceIcon } from "./WorkspaceIcon";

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

type ApprovalNotice = {
  message: string;
  error?: boolean;
  orderId?: string;
  approvalId?: string;
  decision?: "allow" | "block";
  motion?: "handoff" | "arrive";
};

export function ZekariWorkspace({ demoOwner, initialView }: { demoOwner: boolean; initialView: WorkspaceView }) {
  const { t } = useLang();
  const [view, setView] = useState<WorkspaceView>(initialView);
  const [auditOpen, setAuditOpen] = useState(false);
  useEffect(() => {
    function syncView() {
      const selected = new URLSearchParams(window.location.search).get("view");
      setView(parseWorkspaceView(selected));
    }
    window.addEventListener("popstate", syncView);
    return () => window.removeEventListener("popstate", syncView);
  }, []);
  const [paused, setPaused] = useState(false);
  const [selectedAuditSeq, setSelectedAuditSeq] = useState<number | null>(null);
  const [animatedDecisionSeq, setAnimatedDecisionSeq] = useState<number | null>(null);
  const decisionMotionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAuditSeq = useRef(0);
  const activePaymentOrders = useRef(new Set<string>());
  const approvalInFlight = useRef<{ orderId: string; submittedAt: number } | null>(null);
  // Mandate state
  const [mandate, setMandate] = useState<Mandate | null>(null);
  const [mandateReceipt, setMandateReceipt] = useState<{ mandateId: string; tx: string } | null>(null);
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
  const [lastUserPrompt, setLastUserPrompt] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeTurnIdRef = useRef<string | null>(null);

  // Audit feed state
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);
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
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const approvalsRequest = useRef(0);
  const approvalLock = useRef(false);
  const [approvalsUnavailable, setApprovalsUnavailable] = useState(false);
  const [approvalsLoading, setApprovalsLoading] = useState(true);
  const [activeApproval, setActiveApproval] = useState<Approval | null>(null);
  const [approvalNotice, setApprovalNotice] = useState<ApprovalNotice | null>(null);
  const activeApprovalId = activeApproval?.approval_id;
  const pendingApprovals = approvals.filter((approval) =>
    approval.status === "pending" && approval.approval_id !== approvalNotice?.approvalId,
  );
  // The audit feed can receive the result before the decision request resolves.
  const displayedApprovals = activeApproval && approvalNotice?.approvalId !== activeApproval.approval_id &&
    !pendingApprovals.some((approval) => approval.approval_id === activeApproval.approval_id)
    ? [...pendingApprovals, activeApproval].sort((a, b) => a.created_at.localeCompare(b.created_at))
    : pendingApprovals;
  const approvalNoticeRef = useRef<HTMLParagraphElement>(null);
  const [approvalStatusText, setApprovalStatusText] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<{ id: string; message: string } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [demoSettings, setDemoSettings] = useState<DemoSettings>({
    shield: true,
    declineNextTbc: false,
  });

  useEffect(() => {
    if (approvalNotice && document.activeElement === document.body) {
      approvalNoticeRef.current?.focus({ preventScroll: true });
    }
  }, [approvalNotice]);

  const refreshMandate = useCallback(async () => {
    try {
      const m = await getCurrentMandate();
      setMandate(m);
      setMandateError(null);
    } catch (err) {
      setMandateError(err instanceof Error ? err.message : "მანდატის ჩატვირთვა ვერ მოხერხდა");
    } finally {
      setMandateLoading(false);
    }
  }, []);

  const refreshApprovals = useCallback(async () => {
    const request = ++approvalsRequest.current;
    try {
      const list = await getApprovals();
      if (request !== approvalsRequest.current) return;
      setApprovals(list);
      setApprovalsUnavailable(false);
    } catch {
      if (request === approvalsRequest.current) setApprovalsUnavailable(true);
    } finally {
      if (request === approvalsRequest.current) setApprovalsLoading(false);
    }
  }, []);

  useEffect(() => {
    const refreshVisible = () => {
      if (document.visibilityState === "visible") void refreshApprovals();
    };
    const timer = window.setInterval(refreshVisible, 20_000);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [refreshApprovals]);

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

  useEffect(() => {
    const request = new AbortController();
    getAuditEntries(request.signal).then((snapshot) => {
      if (request.signal.aborted) return;
      setAuditEntries((current) => {
        const merged = new Map(snapshot.map((row) => [row.seq, row]));
        current.forEach((row) => merged.set(row.seq, row));
        return [...merged.values()].sort((a, b) => a.seq - b.seq);
      });
    }).catch(() => {
      // The live feed still attempts to reconnect if the snapshot is unavailable.
    }).finally(() => {
      if (!request.signal.aborted) setAuditLoading(false);
    });
    return () => request.abort();
  }, [streamNonce]);

  // Live SSE audit stream from gateway
  const verifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mandateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setStreamState("connecting");
    const es = new EventSource(`${GATEWAY_URL}/audit/stream`);

    es.onopen = () => {
      setStreamState("live");
      setAuditLoading(false);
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

      const fresh = entry.seq > lastAuditSeq.current;
      if (!fresh) return;
      lastAuditSeq.current = entry.seq;

      const submittedApproval = approvalInFlight.current;
      const fromApproval = submittedApproval && entry.order_id === submittedApproval.orderId
        && Date.now() - submittedApproval.submittedAt < 15_000;
      const isDecision = entry.action === "pay"
        ? entry.decision === "allow" || entry.decision === "approval" || entry.decision === "block"
        : entry.action === "approval_decision" && findBlockCode(entry.reason) === "APPROVAL_REJECTED";

      // Archive replay still updates the UI, but only an action from this workspace gets a motion cue.
      if (isDecision && entry.order_id && !entry.order_id.startsWith("RT-")
          && (activePaymentOrders.current.has(entry.order_id) || fromApproval)) {
        if (fromApproval) approvalInFlight.current = null;
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          if (decisionMotionTimer.current) clearTimeout(decisionMotionTimer.current);
          setAnimatedDecisionSeq(entry.seq);
          decisionMotionTimer.current = setTimeout(() => {
            setAnimatedDecisionSeq(null);
            decisionMotionTimer.current = null;
          }, 760);
        }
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
        setOrdersById({});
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
        entry.action === "approval_expired" ||
        entry.action === "demo_reset"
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
        } else if (entry.action === "courier_shipped" && entry.decision === "info") {
          updateOrder(oid, { status: "shipped" });
        } else if (entry.action === "confirm_delivery" && entry.decision === "info") {
          updateOrder(oid, { status: "delivered", delivered_at: entry.ts });
        } else if (entry.action === "refund" && entry.decision === "allow") {
          updateOrder(oid, { status: "refunded" });
        } else if (entry.action === "refund" && (entry.reason?.startsWith("disputed") || entry.reason?.startsWith("WindowClosed:"))) {
          updateOrder(oid, { status: "disputed" });
        } else if (entry.action === "release" && entry.decision === "allow") {
          updateOrder(oid, { status: "released" });
        } else if (entry.action === "dispute_decision" && entry.decision === "allow") {
          if (entry.reason?.startsWith("refund")) updateOrder(oid, { status: "refunded" });
          if (entry.reason?.startsWith("release")) updateOrder(oid, { status: "released" });
        } else if (entry.action === "approval_expired" ||
          (entry.action === "approval_decision" && findBlockCode(entry.reason) === "APPROVAL_REJECTED")) {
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

  useEffect(() => () => {
    if (decisionMotionTimer.current) clearTimeout(decisionMotionTimer.current);
  }, []);

  async function handleCreateMandate(params: MandateParams) {
    setMandateActionBusy(true);
    setMandateActionError(null);
    try {
      const { mandate: created, tx } = await createMandate(params);
      setMandate(created);
      setMandateReceipt({ mandateId: created.mandate_id, tx });
      setShowCreateForm(false);
    } catch (err) {
      setMandateActionError(err instanceof Error ? err.message : t.mandateForm.createFailed);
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

  async function showApprovalResult(notice: ApprovalNotice) {
    const screen = document.getElementById("view-approvals");
    const root = document.documentElement;
    const canAnimate = notice.decision && screen && !screen.hidden &&
      document.visibilityState === "visible" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const settled: ApprovalNotice = canAnimate ? { ...notice, motion: "arrive" } : notice;
    if (!canAnimate || screen.scrollTop !== 0 || !screen.querySelector("[data-payment-handoff]") ||
        root.dataset.paymentTransition || typeof document.startViewTransition !== "function") {
      setApprovalNotice(settled);
      return;
    }

    root.dataset.paymentTransition = "true";
    try {
      const transition = document.startViewTransition(() => {
        flushSync(() => setApprovalNotice({ ...notice, motion: "handoff" }));
      });
      const settleOptic = () => {
        delete root.dataset.paymentTransition;
        setApprovalNotice((current) => current?.approvalId === notice.approvalId && current?.motion === "handoff"
          ? settled
          : current);
      };
      void transition.finished.then(settleOptic, settleOptic);
      await transition.updateCallbackDone;
    } catch {
      delete root.dataset.paymentTransition;
      setApprovalNotice(settled);
    }
  }

  async function handleApprovalDecision(approvalId: string, approve: boolean, usePhantom: boolean) {
    if (approvalLock.current || approvalsUnavailable) return;
    const approval = pendingApprovals.find((candidate) => candidate.approval_id === approvalId);
    if (!approval) {
      setApprovalNotice({ message: t.approval.requestChanged, error: true });
      void refreshApprovals();
      return;
    }
    approvalLock.current = true;
    setActiveApproval(approval);
    setApprovalError(null);
    setApprovalNotice(null);
    setApprovalStatusText(null);
    try {
      let signedTx: string | undefined;
      if (approve && usePhantom) {
        if (walletAddress && mandate && walletAddress !== mandate.owner) {
          setApprovalError({ id: approvalId, message: t.approval.walletMismatch });
          return;
        }
        setApprovalStatusText(t.approval.stepBuild);
        const built = await buildApprovalTx(approvalId);
        setApprovalStatusText(t.approval.stepSign);
        signedTx = await signApprovalTransaction(built.tx);
      }
      setApprovalStatusText(t.approval.stepSubmit);
      approvalInFlight.current = { orderId: approval.order_id, submittedAt: Date.now() };
      const { result } = await decideApproval(approvalId, approve, signedTx);
      if (!approve) {
        await showApprovalResult({ message: t.approval.declined, orderId: approval.order_id, approvalId, decision: "block" });
      } else if (result.ok) {
        const payment = result.data as Pick<Order, "order_id" | "status" | "tx" | "payment_mandate">;
        if (payment?.order_id) {
          const { order_id, ...patch } = payment;
          updateOrder(order_id, patch);
        }
        await showApprovalResult({ message: t.approval.paymentRecorded, orderId: approval.order_id, approvalId, decision: "allow" });
      } else {
        const reason = t.blocks[result.blocked.code];
        await showApprovalResult({ message: t.approval.paymentBlocked(reason.title), error: true, orderId: approval.order_id, approvalId, decision: "block" });
      }
    } catch (err) {
      approvalInFlight.current = null;
      const status = (err as { status?: number }).status;
      if (status === 404 || status === 409) {
        setApprovalNotice({ message: t.approval.requestChanged, error: true });
      } else {
        setApprovalNotice({ message: t.approval.decisionError, error: true });
      }
    } finally {
      await Promise.all([refreshApprovals(), refreshMandate()]);
      approvalLock.current = false;
      setActiveApproval(null);
      setApprovalStatusText(null);
    }
  }

  async function handleSendMessage(text: string) {
    if (paused || abortRef.current) return;
    setLastUserPrompt(text);
    const at = Date.now();
    const userTurnId = `u-${at}`;
    const assistantTurnId = `a-${at + 1}`;
    activeTurnIdRef.current = assistantTurnId;
    const nextHistory: AgentMessageParam[] = [...history, { role: "user", content: text }];

    setTurns((prev) => [
      ...prev,
      { id: userTurnId, role: "user", at, text },
      { id: assistantTurnId, role: "assistant", at: at + 1, text: "", toolCalls: [], products: [], picks: [] },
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
            const orderId = (event.input as { order_id?: unknown } | null)?.order_id;
            if (event.name === "pay" && typeof orderId === "string") {
              activePaymentOrders.current.add(orderId);
            }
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
            const error = t.chat.errors[event.message] ?? t.chat.interrupted;
            setTurns((prev) =>
              prev.map((t) =>
                t.id === assistantTurnId
                  ? {
                      ...t,
                      error,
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
      if (!controller.signal.aborted) {
        const error = err instanceof Error ? t.chat.errors[err.message] ?? t.chat.interrupted : t.chat.interrupted;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantTurnId
              ? {
                  ...t,
                  error,
                }
              : t,
          ),
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        activeTurnIdRef.current = null;
        activePaymentOrders.current.clear();
        setStreaming(false);
      }
    }
  }

  function handleRetryLast() {
    if (!lastUserPrompt || streaming || paused) return;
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
    activeTurnIdRef.current = null;
    activePaymentOrders.current.clear();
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
    handleStop();
    setSelectedAuditSeq(null);
    setAnimatedDecisionSeq(null);
    approvalInFlight.current = null;
    setTurns([]);
    setHistory([]);
    setPlan([]);
    setOrdersById({});
    setApprovals([]);
    setApprovalNotice(null);
    setApprovalError(null);
    setSelectedOrderId(null);
    setDrawerOpen(false);
    setMandate(null);
    setMandateReceipt(null);
    setShowCreateForm(false);
    setAuditOpen(false);
    refreshMandate();
    runVerifyAudit();
  }

  const ordersList = Object.values(ordersById);
  const lastReset = auditEntries.findLastIndex((entry) => entry.action === "demo_reset");
  const orderIds = [...new Set([
    ...auditEntries.slice(lastReset + 1).flatMap((entry) =>
      entry.action === "checkout" && entry.decision === "allow" && entry.order_id && /^\d{1,20}$/.test(entry.order_id)
        ? [entry.order_id]
        : [],
    ),
    ...pendingApprovals.map((approval) => approval.order_id),
    ...Object.keys(ordersById),
  ])];
  const pendingOrderIds = new Set(pendingApprovals.map((approval) => approval.order_id));
  const rememberOrder = useCallback((order: Order) => {
    setOrdersById((prev) => ({ ...prev, [order.order_id]: prev[order.order_id] ?? order }));
  }, []);
  const payments = auditEntries.filter((entry) =>
    !entry.order_id?.startsWith("RT-") && (
      (entry.action === "pay" && entry.decision !== "info") ||
      (Boolean(entry.order_id) && (entry.action === "approval_expired" ||
        (entry.action === "approval_decision" && findBlockCode(entry.reason) === "APPROVAL_REJECTED")))
    ),
  );
  const latestByOrder = new Map<string, AuditEntry>();
  for (const payment of payments) {
    if (payment.order_id) latestByOrder.set(payment.order_id, payment);
  }
  const blockedAfterApproval = new Set(approvals
    .filter((approval) => approval.status === "approved" && !pendingOrderIds.has(approval.order_id) &&
      latestByOrder.get(approval.order_id)?.decision === "block")
    .map((approval) => approval.order_id));
  const paymentEntries = payments.filter((entry) => {
    if (entry.decision === "approval" && entry.order_id && pendingOrderIds.has(entry.order_id)) return false;
    return entry.decision !== "approval" || !entry.order_id || latestByOrder.get(entry.order_id)?.seq === entry.seq;
  }).slice(-40);
  const animatedApprovalOrder = payments.find((entry) => entry.seq === animatedDecisionSeq && entry.decision === "approval")?.order_id;
  const inspected = auditEntries.find((entry) => entry.seq === selectedAuditSeq) ?? paymentEntries.at(-1);

  function navigateTo(next: WorkspaceView) {
    if (next === view) return;
    const url = new URL(window.location.href);
    if (next === "shop") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.pushState(null, "", url);
    setView(next);
    window.requestAnimationFrame(() => {
      const screen = document.getElementById("view-" + next);
      screen?.scrollTo({ top: 0 });
      screen?.focus({ preventScroll: true });
    });
  }

  function inspectDecision(seq: number) {
    setSelectedAuditSeq(seq);
    setAuditOpen(true);
    navigateTo("orders");
  }

  function togglePause() {
    if (!paused && streaming) handleStop();
    setPaused(!paused);
  }

  return (
    <div className="studio-frame">
      <TopBar view={view} onNavigate={navigateTo} pendingCount={pendingApprovals.length}
        paused={paused} onTogglePause={togglePause} walletAddress={walletAddress} onWalletChange={setWalletAddress}
        demoOpen={demoOpen} onToggleDemo={() => setDemoOpen((open) => !open)} />

      <main className="studio-main">
        <div id="view-shop" className="studio-view studio-shop" hidden={view !== "shop"} tabIndex={-1} aria-label={t.studio.shop}>
          <Chat visible={view === "shop"} turns={turns} plan={plan} streaming={streaming} mandate={mandate} ordersById={ordersById}
            blockedAfterApproval={blockedAfterApproval} paymentEntries={paymentEntries} animatedDecisionSeq={animatedDecisionSeq}
            paused={paused} pendingCount={pendingApprovals.length} mandateState={mandateError ? "unavailable" : mandateLoading ? "loading" : "ready"}
            onSend={handleSendMessage} onStop={handleStop} onOpenOrder={handleOpenOrder} onInspect={inspectDecision}
            onShowMandate={() => navigateTo("limits")} onReviewApprovals={() => navigateTo("approvals")}
            onRetryLast={turns.at(-1)?.toolCalls?.some((call) => call.name === "pay" || call.name === "wait_for_approval") ? undefined : handleRetryLast} />
        </div>

        <section id="view-approvals" className="studio-view studio-page" hidden={view !== "approvals"} tabIndex={-1} aria-labelledby="approvals-title">
          <div className="studio-page-head">
            <h1 id="approvals-title">{t.studio.approvals}</h1>
            {pendingApprovals.length > 0 && <span className="studio-page-total">{pendingApprovals.length}</span>}
          </div>
          <div className="approval-inbox">
            {approvalNotice && (
              <div className="decision-result" data-state={approvalNotice.decision} data-motion={approvalNotice.motion}
                key={approvalNotice.orderId ?? approvalNotice.message}>
                <p ref={approvalNoticeRef} tabIndex={-1} role={approvalNotice.error ? "alert" : "status"}>
                  {approvalNotice.message}
                </p>
                {approvalNotice.decision && (
                  <span className="payment-optic" data-payment-handoff={approvalNotice.motion === "handoff" || undefined}>
                    <GateRoute state={approvalNotice.decision} settlement={approvalNotice.motion} />
                  </span>
                )}
                {approvalNotice.orderId && (
                  <button type="button" className="studio-secondary" onClick={() => { if (approvalNotice.orderId) handleOpenOrder(approvalNotice.orderId); }}>
                    {t.studio.orderDecision}<WorkspaceIcon name="arrow" size={16} />
                  </button>
                )}
              </div>
            )}
            {approvalsLoading ? <p className="studio-empty" role="status">{t.shield.connecting}</p>
              : approvalsUnavailable ? (
                <div role="alert" className="studio-message">
                  <span>{t.approval.unavailable}</span>
                  <button type="button" className="studio-secondary" onClick={refreshApprovals}>{t.leftPanel.retry}</button>
                </div>
              ) : displayedApprovals.length === 0 && !approvalNotice ? (
                <div className="studio-empty"><WorkspaceIcon name="approval" size={28} /><p>{t.studio.noApprovals}</p></div>
              ) : null}
            {view === "approvals" && displayedApprovals.map((approval) => (
              <ApprovalRequest key={approval.approval_id} approval={approval} order={ordersById[approval.order_id]}
                demoOwner={demoOwner} animateRoute={animatedApprovalOrder === approval.order_id}
                submitting={activeApprovalId !== undefined || approvalsUnavailable} active={activeApprovalId === approval.approval_id}
                handoff={activeApprovalId === approval.approval_id}
                statusText={approvalStatusText} error={approvalError?.id === approval.approval_id ? approvalError.message : null}
                onDecide={handleApprovalDecision} onOpenOrder={handleOpenOrder} onOrderLoaded={rememberOrder} />
            ))}
          </div>
        </section>

        <section id="view-orders" className="studio-view studio-page" hidden={view !== "orders"} tabIndex={-1} aria-labelledby="orders-title">
          <OrdersBoard orderIds={orderIds} orders={ordersById} active={view === "orders"} loading={auditLoading}
            auditUnavailable={streamState === "error"} onReconnect={() => setStreamNonce((count) => count + 1)}
            blockedAfterApproval={blockedAfterApproval}
            auditOpen={auditOpen} onToggleAudit={() => setAuditOpen((open) => !open)} onOrderLoaded={rememberOrder} onOpenOrder={handleOpenOrder}
            activity={
              <Inspector entries={auditEntries} selected={inspected} orders={ordersById} orderIds={orderIds}
                connectionState={streamState} chainStatus={chainStatus} shieldOn={demoSettings.shield}
                onReconnect={() => setStreamNonce((count) => count + 1)} onVerify={runVerifyAudit}
                onSelect={setSelectedAuditSeq} onOpenOrder={handleOpenOrder} />
            } />
        </section>

        <section id="view-limits" className="studio-view studio-page" hidden={view !== "limits"} tabIndex={-1} aria-labelledby="limits-title">
          <div className="studio-page-head"><h1 id="limits-title">{t.studio.limitTitle}</h1></div>
          {mandateLoading ? <p className="studio-empty" role="status">{t.workspace.loadingMandate}</p>
            : mandateError ? (
              <div role="alert" className="studio-message">
                <span>{t.leftPanel.gatewayErrorPrefix} {mandateError}</span>
                <button type="button" className="studio-secondary" onClick={() => { setMandateLoading(true); void refreshMandate(); }}>
                  {t.leftPanel.retry}
                </button>
              </div>
            ) : mandate && !showCreateForm ? (
              <MandateCard mandate={mandate} mandateTx={mandateReceipt?.mandateId === mandate.mandate_id ? mandateReceipt.tx : null}
                revoking={mandateActionBusy} error={mandateActionError} onRevoke={handleRevokeMandate}
                onNewMandate={() => setShowCreateForm(true)} />
            ) : (
              <MandateForm key={mandate?.mandate_id ?? "new"} initialMandate={mandate ?? undefined}
                onCancel={mandate ? () => setShowCreateForm(false) : undefined} onSubmit={handleCreateMandate}
                submitting={mandateActionBusy} error={mandateActionError} />
            )}
        </section>
      </main>

      <OrderDrawer open={drawerOpen} orderIds={orderIds} orders={ordersById} blockedAfterApproval={blockedAfterApproval}
        onOrderLoaded={rememberOrder} selectedOrderId={selectedOrderId} onSelectOrder={setSelectedOrderId}
        onClose={() => setDrawerOpen(false)} onOrderUpdated={(orderId, patch) => {
          updateOrder(orderId, patch);
          void refreshMandate();
        }} />
      <DemoPanel open={demoOpen} settings={demoSettings} orders={ordersList} onClose={() => setDemoOpen(false)}
        onSettingsChange={setDemoSettings} onResetDone={handleDemoResetDone} onRefreshState={() => {
          void refreshMandate();
          void refreshApprovals();
        }} />
    </div>
  );
}
