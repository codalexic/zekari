import type { BlockCode, Product, Shop, ToolResult } from "@zekari/shared";
import { audit } from "./audit.js";
import * as merchants from "./merchants.js";
import { checkCart } from "./cart.js";
import { shield } from "./firewall.js";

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
    const cart = await merchants.checkout(input.shop, input.items);
    const problem = await checkCart(cart, input.shop);
    if (problem) return deny("checkout", input, "PRICE_MISMATCH", problem, cart.order_id);
    return allow("checkout", input, cart, cart.order_id);
  });
