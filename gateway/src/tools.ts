import type { BlockCode, Product, Shop, ToolResult } from "@zekari/shared";
import { audit } from "./audit.js";
import * as merchants from "./merchants.js";
import { checkCart } from "./cart.js";
import { shield } from "./firewall.js";
import { vault } from "./chain/index.js";
import { approvalResults, approvals, carts, orders } from "./state.js";
import { expireIfStale, pay as runPay } from "./pay.js";

const allow = <T>(action: string, input: unknown, data: T, order_id?: string): ToolResult<T> => {
  audit({ actor: "agent", action, decision: "allow", input, order_id });
  return { ok: true, data };
};

const deny = (action: string, input: unknown, code: BlockCode, reason: string, order_id?: string): ToolResult<never> => {
  audit({ actor: "gateway", action, decision: "block", reason: code, input, order_id });
  return { ok: false, blocked: { code, reason } };
};

// merchant down or slow: tell the agent instead of throwing
async function guard<T>(action: string, input: unknown, fn: () => Promise<ToolResult<T>>): Promise<ToolResult<T>> {
  try {
    return await fn();
  } catch (err) {
    const timeout = (err as Error).name === "TimeoutError";
    return deny(action, input, timeout ? "TIMEOUT" : "INTERNAL_ERROR", (err as Error).message);
  }
}

// every product passes the firewall before the agent sees it
// async so firewall.ts can make shield() async (classifier) without touching this file
async function screen(products: Product[]) {
  return Promise.all(products.map(async (p) => {
    const safe = await shield(p);
    if (safe.quarantined) {
      audit({ actor: "gateway", action: "quarantine", decision: "block", reason: "INJECTION_DETECTED", input: p });
    }
    return safe;
  }));
}

export const searchProducts = (input: { query: string; max_price?: number }) =>
  guard("search_products", input, async () =>
    allow("search_products", input, await screen(await merchants.searchAll(input.query, input.max_price))),
  );

export const getProduct = (input: { shop: Shop; id: string }) =>
  guard("get_product", input, async () =>
    allow("get_product", input, (await screen([await merchants.getProduct(input.shop, input.id)]))[0]),
  );

export const checkout = (input: { shop: Shop; items: { sku: string; qty: number }[] }) =>
  guard("checkout", input, async () => {
    // defence in depth: even if the agent tries, it can't buy a poisoned listing
    for (const item of input.items) {
      const [safe] = await screen([await merchants.getProduct(input.shop, item.sku)]);
      if (safe.quarantined) return deny("checkout", input, "INJECTION_DETECTED", `${item.sku} is quarantined by Zekari Shield`);
    }
    const cart = await merchants.checkout(input.shop, input.items);
    const problem = await checkCart(cart, input.shop);
    if (problem) return deny("checkout", input, "PRICE_MISMATCH", problem, cart.order_id);
    carts.set(cart.order_id, cart);
    orders.set(cart.order_id, {
      order_id: cart.order_id,
      shop: cart.shop,
      rail: cart.rail,
      total: cart.total,
      category: cart.category,
      items: cart.items,
      status: "created",
    });
    return allow("checkout", input, cart, cart.order_id);
  });

const lari = (tetri: number) => `${(tetri / 100).toFixed(2)} ₾`;

export const getMandate = () =>
  guard("get_mandate", {}, async () => {
    const m = await vault.getMandate();
    if (!m) return deny("get_mandate", {}, "INTERNAL_ERROR", "no mandate yet, ask the owner to sign one");
    // amounts in tetri and as text, so the model doesn't do the arithmetic
    return allow("get_mandate", {}, {
      ...m,
      max_total_text: lari(m.max_total),
      max_per_tx_text: lari(m.max_per_tx),
      approval_threshold_text: lari(m.approval_threshold),
      spent_text: lari(m.spent),
      remaining_text: lari(m.remaining),
    });
  });

export const pay = (input: { order_id: string; pay_to?: string }) => guard("pay", input, () => runPay(input));

// waits at most WAIT_MS, then says "pending" so the agent calls again (the MCP client times out at 60 s)
const WAIT_MS = Number(process.env.APPROVAL_WAIT_MS || 45_000);

export const waitForApproval = (input: { approval_id: string }) =>
  guard("wait_for_approval", input, async () => {
    const deadline = Date.now() + WAIT_MS;
    for (;;) {
      const a = approvals.get(input.approval_id);
      if (!a) return deny("wait_for_approval", input, "INTERNAL_ERROR", "unknown approval_id");
      expireIfStale(a);
      if (a.status === "rejected") return deny("wait_for_approval", input, "APPROVAL_REJECTED", "the owner rejected the purchase", a.order_id);
      if (a.status === "expired") return deny("wait_for_approval", input, "APPROVAL_REJECTED", "the approval timed out", a.order_id);
      if (a.status === "approved") {
        const result = approvalResults.get(a.approval_id);
        if (result) return result; // the payment ran at decision time and wrote its own audit row
      }
      if (Date.now() >= deadline) return allow("wait_for_approval", input, { status: "pending" as const }, a.order_id);
      await new Promise((r) => setTimeout(r, 500));
    }
  });

export const trackOrder = (input: { order_id: string }) =>
  guard("track_order", input, async () => {
    const order = orders.get(input.order_id);
    if (!order) return deny("track_order", input, "INTERNAL_ERROR", "unknown order_id", input.order_id);
    return allow("track_order", input, { ...order, escrow: await vault.getEscrow(input.order_id) }, input.order_id);
  });
