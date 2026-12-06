import type { Approval, CartMandate, Order } from "@zekari/shared";

// in-memory gateway state; reset() clears it
export const carts = new Map<string, CartMandate>(); // order_id → signed cart, filled by checkout
export const orders = new Map<string, Order>(); // order_id → order
export const approvals = new Map<string, Approval>(); // approval_id → approval

// Khatia's demo routes flip these
export const settings = { shield: process.env.SHIELD !== "off", declineNextTbc: false };

export function reset() {
  carts.clear();
  orders.clear();
  approvals.clear();
  settings.shield = process.env.SHIELD !== "off";
  settings.declineNextTbc = false;
}
