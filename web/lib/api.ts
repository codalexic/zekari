import {
  PORTS,
  type AgentEvent,
  type Approval,
  type AuditEntry,
  type EscrowState,
  type Mandate,
  type MandateParams,
  type Order,
  type OrderStatus,
  type RefundVerdict,
  type ToolResult,
} from "@zekari/shared";

export const GATEWAY_URL = (
  process.env.NEXT_PUBLIC_GATEWAY_URL || `http://localhost:${PORTS.gateway}`
).replace(/\/+$/, "");

export const MOCK_CHAIN = process.env.NEXT_PUBLIC_MOCK_CHAIN !== "false";

const REQ_TIMEOUT_MS = 15_000;

export type AgentMessageParam = {
  role: "user" | "assistant";
  content: string | unknown[];
};

export type ClientAgentEvent =
  | AgentEvent
  | { type: "done"; messages?: AgentMessageParam[] };

export type DemoSettings = {
  shield: boolean;
  declineNextTbc: boolean;
};

async function gatewayFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const signal = init?.signal ?? AbortSignal.timeout(REQ_TIMEOUT_MS);

  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
    signal,
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: unknown; blocked?: { code?: string; reason?: string }; result?: ToolResult };
      const blocked = data?.blocked ?? (data?.result?.ok === false ? data.result.blocked : undefined);
      if (blocked?.reason) {
        msg = [blocked.code, blocked.reason].filter(Boolean).join(": ");
      } else if (typeof data?.error === "string") {
        msg = data.error;
      }
    } catch {
      // keep status message
    }
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export async function getCurrentMandate(): Promise<Mandate | null> {
  try {
    return await gatewayFetch<Mandate>("/mandates/current");
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

export function createMandate(params: MandateParams): Promise<{ mandate: Mandate; tx: string }> {
  return gatewayFetch<{ mandate: Mandate; tx: string }>("/mandates", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function revokeMandate(): Promise<{ mandate: Mandate | null; tx: string }> {
  return gatewayFetch<{ mandate: Mandate | null; tx: string }>("/mandates/revoke", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function getApprovals(): Promise<Approval[]> {
  return gatewayFetch<Approval[]>("/approvals");
}

export function buildApprovalTx(
  approvalId: string,
): Promise<{ approval_id: string; tx: string }> {
  return gatewayFetch<{ approval_id: string; tx: string }>(
    `/approvals/${encodeURIComponent(approvalId)}/build`,
    {
      method: "POST",
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(20_000),
    },
  );
}

export function decideApproval(
  approvalId: string,
  approve: boolean,
  signed_tx?: string,
): Promise<{ approval: Approval; result: ToolResult }> {
  return gatewayFetch<{ approval: Approval; result: ToolResult }>(
    `/approvals/${encodeURIComponent(approvalId)}/decision`,
    {
      method: "POST",
      body: JSON.stringify(signed_tx ? { approve, signed_tx } : { approve }),
      signal: AbortSignal.timeout(30_000),
    },
  );
}

export function getAuditEntries(signal: AbortSignal): Promise<AuditEntry[]> {
  return gatewayFetch<AuditEntry[]>("/audit", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(REQ_TIMEOUT_MS)]),
  });
}

export async function verifyAudit(): Promise<{ ok: boolean; broken: number | null }> {
  const result = await gatewayFetch<{ ok: boolean; broken: AuditEntry | null }>("/audit/verify");
  return { ok: result.ok, broken: result.broken?.seq ?? null };
}

export async function getOrder(orderId: string, signal: AbortSignal): Promise<Order | null> {
  const res = await fetch("/api/orders/" + encodeURIComponent(orderId), {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(22_000)]),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Order lookup failed");
  return await res.json() as Order;
}

export function getEscrow(orderId: string): Promise<{ state: EscrowState; amount: number } | null> {
  return gatewayFetch<{ state: EscrowState; amount: number }>(`/escrow/${encodeURIComponent(orderId)}`).catch(
    (err) => {
      if ((err as { status?: number }).status === 404) return null;
      throw err;
    },
  );
}

export type RefundResponse = {
  order_id: string;
  status: OrderStatus;
  tx?: string;
  verdict?: RefundVerdict;
};

export function requestManualRefund(orderId: string): Promise<RefundResponse> {
  return gatewayFetch<RefundResponse>("/refunds", {
    method: "POST",
    body: JSON.stringify({ order_id: orderId, manual: true }),
  });
}

export function requestPhotoRefund(input: {
  order_id: string;
  photo_base64: string;
  media_type: "image/jpeg" | "image/png" | "image/webp";
}): Promise<RefundResponse> {
  return gatewayFetch<RefundResponse>("/refunds", {
    method: "POST",
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30_000),
  });
}

export function triggerCourier(
  orderId: string,
  event: "shipped" | "delivered",
): Promise<{ order_id: string; status: string }> {
  return gatewayFetch<{ order_id: string; status: string }>("/webhooks/courier", {
    method: "POST",
    body: JSON.stringify({ order_id: orderId, event }),
  });
}

export function demoSetShield(on: boolean): Promise<DemoSettings> {
  return gatewayFetch<DemoSettings>("/demo/shield", {
    method: "POST",
    body: JSON.stringify({ on }),
  });
}

export function demoDeclineNext(): Promise<DemoSettings> {
  return gatewayFetch<DemoSettings>("/demo/decline-next", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function demoHijack(orderId?: string): Promise<ToolResult> {
  return gatewayFetch<ToolResult>("/demo/hijack", {
    method: "POST",
    body: JSON.stringify(orderId ? { order_id: orderId } : {}),
  });
}

export function demoNoShip(orderId: string): Promise<{ order_id: string; courier: string }> {
  return gatewayFetch<{ order_id: string; courier: string }>("/demo/no-ship", {
    method: "POST",
    body: JSON.stringify({ order_id: orderId }),
  });
}

export function demoReset(): Promise<DemoSettings> {
  return gatewayFetch<DemoSettings>("/demo/reset", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function streamAgent(
  messages: AgentMessageParam[],
  onEvent: (event: ClientAgentEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch("/api/agent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error("unavailable");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let sawTerminal = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        const dataLines = part
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim());
        if (dataLines.length === 0) continue;
        const raw = dataLines.join("\n");
        try {
          const event = JSON.parse(raw) as ClientAgentEvent;
          if (event.type === "done" || event.type === "error") {
            sawTerminal = true;
          }
          onEvent(event);
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }

    if (!sawTerminal && !signal?.aborted) {
      onEvent({
        type: "error",
        message: "interrupted",
      });
    }
  } finally {
    reader.releaseLock();
  }
}
