import { PORTS, type EscrowState } from "@zekari/shared";

const BASE = process.env.GATEWAY_URL || `http://localhost:${PORTS.gateway}`;

export async function getEscrow(order_id: string): Promise<{ state: EscrowState; amount: number } | null> {
  const res = await fetch(`${BASE}/escrow/${order_id}`, { signal: AbortSignal.timeout(5_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`gateway returned ${res.status}`);
  return res.json();
}

// webhooks are best effort: log and move on if the gateway is down
export async function notify(path: string, body: unknown) {
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) console.warn(`${path} returned ${res.status}`);
  } catch (err) {
    console.warn(`${path} failed: ${(err as Error).message}`);
  }
}
