import { createHash } from "node:crypto";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { canonicalJson, type CartMandate, type Shop } from "@zekari/shared";
import { getProduct } from "./merchants.js";

// MOCK: the demo shop keys; set <SHOP>_PUBKEY when the shops use real keys
const TRUSTED: Record<Shop, string> = {
  techhub: process.env.TECHHUB_PUBKEY || "HUhLeWekvnx4MxZaCLMdxtUN5i3TcA8AwXqprcBjQ3Wq",
  saxli: process.env.SAXLI_PUBKEY || "F1W4FR1Zzcq8e7fjC442rhvUQ5pxUfvTVVswSrxUxMgM",
};

function validSignature(cart: CartMandate) {
  try {
    const sig = bs58.decode(cart.merchant_signature);
    return nacl.sign.detached.verify(Buffer.from(cart.cart_hash, "hex"), sig, bs58.decode(cart.merchant));
  } catch {
    return false; // malformed base58 or wrong length
  }
}

// returns why the cart can't be trusted, or null if it's fine
export async function checkCart(cart: CartMandate, shop: Shop): Promise<string | null> {
  const { cart_hash, merchant_signature, ...body } = cart;

  if (cart.shop !== shop) return `asked ${shop}, cart is from ${cart.shop}`;
  if (cart.merchant !== TRUSTED[shop]) return `cart signed by an unknown key, not ${shop}`;
  if (createHash("sha256").update(canonicalJson(body)).digest("hex") !== cart_hash) return "cart hash mismatch";
  if (!validSignature(cart)) return "bad merchant signature";
  if (!(Date.parse(cart.expires_at) > Date.now())) return "cart expired";

  for (const item of cart.items) {
    const product = await getProduct(shop, item.sku);
    if (product.price !== item.unit_price) return `${item.sku} costs ${product.price}, cart says ${item.unit_price}`;
    // the program trusts the category, so it has to match the catalog
    if (product.category !== item.category || item.category !== cart.category) return `${item.sku} has the wrong category`;
  }
  const total = cart.items.reduce((sum, i) => sum + i.unit_price * i.qty, 0);
  if (total !== cart.total) return `items add up to ${total}, cart says ${cart.total}`;
  return null;
}
