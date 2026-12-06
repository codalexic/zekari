import { audit } from "./audit.js";
import { SHIP_DEADLINE_S, toBlock } from "./chain/index.js";
import { orders } from "./state.js";
import { refundOrder } from "./routes/refunds.js";

// E1: the shop took the money and never shipped. After the ship deadline the arbiter refunds it.
// we time from when we first see the order funded; the program checks its own funded_at, so too early just retries
const firstSeen = new Map<string, number>();
const busy = new Set<string>();

export const clearNoShip = () => firstSeen.clear();

async function sweep() {
  for (const order of orders.values()) {
    if (order.status !== "funded") {
      firstSeen.delete(order.order_id);
      continue;
    }
    const seen = firstSeen.get(order.order_id) ?? Date.now();
    firstSeen.set(order.order_id, seen);
    if (Date.now() - seen <= SHIP_DEADLINE_S * 1000 || busy.has(order.order_id)) continue;

    busy.add(order.order_id);
    try {
      const { tx, anchor_tx } = await refundOrder(order);
      audit({ actor: "arbiter", action: "refund", decision: "allow", order_id: order.order_id, reason: `never shipped: refunded after the ${SHIP_DEADLINE_S} s ship deadline tx=${tx}`, input: { tx }, anchor_tx });
    } catch (err) {
      const { reason } = toBlock(err);
      if (!/WindowClosed/.test(reason)) audit({ actor: "arbiter", action: "refund", decision: "block", order_id: order.order_id, reason: `never shipped, refund failed: ${reason}` });
    } finally {
      busy.delete(order.order_id);
    }
  }
}

setInterval(sweep, 5_000).unref();
