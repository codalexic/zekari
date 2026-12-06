import { notify } from "./gateway.js";

export type CourierEvent = "shipped" | "delivered";

const timers = new Map<string, NodeJS.Timeout[]>();

// last thing the courier did per order, for the merchant dashboard
export const courierState = new Map<string, CourierEvent | "cancelled">();

const send = (order_id: string, event: CourierEvent) => {
  courierState.set(order_id, event);
  return notify("/webhooks/courier", { order_id, event });
};

// MOCK: no real courier; COURIER_AUTO ships after 8 s and delivers after 16 s, or the demo panel triggers it
export function start(order_id: string) {
  if (process.env.COURIER_AUTO === "false" || timers.has(order_id)) return;
  timers.set(order_id, [
    setTimeout(() => send(order_id, "shipped"), 8_000),
    setTimeout(() => {
      timers.delete(order_id);
      send(order_id, "delivered");
    }, 16_000),
  ]);
}

// a manual delivery cancels the timer, so delivered isn't sent twice
export function trigger(order_id: string, event: CourierEvent) {
  if (event === "delivered") {
    timers.get(order_id)?.forEach(clearTimeout);
    timers.delete(order_id);
  }
  return send(order_id, event);
}

// merchant didn't ship, or /demo/reset
export function cancel(order_id?: string) {
  for (const [id, t] of timers) {
    if (order_id && id !== order_id) continue;
    t.forEach(clearTimeout);
    timers.delete(id);
    if (order_id) courierState.set(id, "cancelled");
  }
  if (!order_id) courierState.clear();
}
