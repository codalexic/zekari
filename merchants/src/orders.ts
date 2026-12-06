import { createHash } from "node:crypto";
import { canonicalJson, type CartMandate, type Shop } from "@zekari/shared";
import { catalogs, getProduct } from "./store.js";
import { pubkey, sign } from "./keys.js";

export class CheckoutError extends Error {
  status = 422;
}

let lastId = Date.now();

// every cart we signed, so confirm can check the escrow against it
export const carts = new Map<string, CartMandate>();

export function checkout(shop: Shop, items: { sku: string; qty: number }[]): CartMandate {
  const lines = items.map(({ sku, qty }) => {
    const p = getProduct(shop, sku);
    if (!p) throw new CheckoutError(`unknown sku ${sku}`);
    if (!p.in_stock) throw new CheckoutError(`${sku} is out of stock`);
    return { sku, qty, unit_price: p.price, category: p.category };
  });
  // the program takes one category bit per payment
  if (new Set(lines.map((l) => l.category)).size > 1) throw new CheckoutError("one category per order");

  const cart = {
    type: "CartMandate" as const,
    order_id: String(++lastId),
    shop,
    merchant: pubkey(shop),
    items: lines,
    total: lines.reduce((sum, l) => sum + l.unit_price * l.qty, 0),
    category: lines[0]!.category,
    rail: catalogs[shop].rail,
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  };
  const cart_hash = createHash("sha256").update(canonicalJson(cart)).digest("hex");
  const signed = { ...cart, cart_hash, merchant_signature: sign(shop, cart_hash) };
  carts.set(signed.order_id, signed);
  return signed;
}
