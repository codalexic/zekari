import type { Approval, CartMandate, Order, ToolResult } from "@zekari/shared";

// in-memory gateway state; reset() clears it
export const carts = new Map<string, CartMandate>(); // order_id → signed cart, filled by checkout
export const orders = new Map<string, Order>(); // order_id → order
export const approvals = new Map<string, Approval>(); // approval_id → approval
export const approvalResults = new Map<string, ToolResult>(); // approval_id → the pay result after approve

// Khatia's demo routes flip these
// chainDown: MOCK of an RPC outage, the mock chain stops answering
export const settings = { shield: process.env.SHIELD !== "off", declineNextTbc: false, chainDown: false };

export function reset() {
  carts.clear();
  orders.clear();
  approvals.clear();
  approvalResults.clear();
  settings.shield = process.env.SHIELD !== "off";
  settings.declineNextTbc = false;
  settings.chainDown = false;
}
