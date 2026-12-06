import { CartMandate, PORTS, Product, type Shop } from "@zekari/shared";

const BASE = process.env.MERCHANTS_URL || `http://localhost:${PORTS.merchants}`;

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status >= 400 && res.status !== 402) throw new Error(body.error ?? `merchant returned ${res.status}`);
  return { status: res.status, body };
}

export async function searchAll(query: string, maxPrice?: number) {
  const params = new URLSearchParams({ q: query, ...(maxPrice !== undefined ? { max_price: String(maxPrice) } : {}) });
  return Product.array().parse((await call(`/ucp/catalog?${params}`)).body);
}

export async function getProduct(shop: Shop, id: string) {
  return Product.parse((await call(`/ucp/products/${shop}/${encodeURIComponent(id)}`)).body);
}

export async function checkout(shop: Shop, items: { sku: string; qty: number }[]) {
  const { status, body } = await call("/ucp/checkout", {
    method: "POST",
    body: JSON.stringify({ shop, items }),
  });
  if (status !== 402) throw new Error(`expected 402 from checkout, got ${status}`);
  return CartMandate.parse(body);
}
