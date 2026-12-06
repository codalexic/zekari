import { randomBytes } from "node:crypto";
import { PORTS } from "@zekari/shared";
import { settings } from "../state.js";

const GATEWAY = process.env.GATEWAY_URL || `http://localhost:${process.env.PORT || PORTS.gateway}`;

export type ChargeResult = { approved: true; ref: string } | { approved: false; reason: string };

const ref = () => `TBC-${randomBytes(3).toString("hex").toUpperCase()}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// a real bank confirms async, so the callback comes after the reply; nobody waits for it
function callback(body: { order_id: string; status: "approved" | "declined" | "refunded"; ref?: string }) {
  setTimeout(() => {
    fetch(`${GATEWAY}/webhooks/tbc`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    }).catch((err) => console.warn(`tbc callback failed: ${err.message}`));
  }, 300);
}

// MOCK: no real TBC sandbox; approves everything unless the demo panel armed a decline
export async function charge({ order_id, amount }: { order_id: string; amount: number }): Promise<ChargeResult> {
  await wait(600);
  if (settings.declineNextTbc) {
    settings.declineNextTbc = false; // one decline per click
    callback({ order_id, status: "declined" });
    return { approved: false, reason: `card declined for ${amount} tetri` };
  }
  const r = ref();
  callback({ order_id, status: "approved", ref: r });
  return { approved: true, ref: r };
}

export async function refund({ order_id }: { order_id: string }): Promise<{ ref: string }> {
  await wait(600);
  const r = ref();
  callback({ order_id, status: "refunded", ref: r });
  return { ref: r };
}
