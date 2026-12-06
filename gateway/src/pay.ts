import { randomUUID } from "node:crypto";
import { PORTS, type Approval, type BlockCode, type CartMandate, type PaymentMandate, type Rail, type ToolResult } from "@zekari/shared";
import { audit, auditHead } from "./audit.js";
import { VaultError, toBlock, vault } from "./chain/index.js";
import { charge } from "./rails/tbc.js";
import { approvals, carts, orders, settings } from "./state.js";

const MERCHANTS = process.env.MERCHANTS_URL || `http://localhost:${PORTS.merchants}`;
export const APPROVAL_TTL_MS = Number(process.env.APPROVAL_TTL_MS || 5 * 60_000);

export type PayResult = { order_id: string; rail: Rail; tx: string; status: "funded"; payment_mandate?: PaymentMandate };

function block(action: string, order_id: string, code: BlockCode, reason: string, input?: unknown): ToolResult<never> {
  audit({ actor: "gateway", action, decision: "block", reason: `${code}: ${reason}`, order_id, input });
  return { ok: false, blocked: { code, reason } };
}

function requestApproval(cart: CartMandate, input: unknown): ToolResult<never> {
  const pending = [...approvals.values()].find((a) => a.order_id === cart.order_id && a.status === "pending");
  const approval: Approval = pending ?? {
    approval_id: randomUUID(),
    order_id: cart.order_id,
    shop: cart.shop,
    total: cart.total,
    status: "pending",
    created_at: new Date().toISOString(),
  };
  approvals.set(approval.approval_id, approval);
  const order = orders.get(cart.order_id);
  if (order) order.status = "awaiting_approval";
  const reason = `approval_id=${approval.approval_id} ${(cart.total / 100).toFixed(2)} ₾ is above the approval threshold, call wait_for_approval`;
  audit({ actor: "gateway", action: "pay", decision: "approval", reason, order_id: cart.order_id, input });
  return { ok: false, blocked: { code: "NEEDS_APPROVAL", reason }, data: { approval_id: approval.approval_id } } as ToolResult<never>;
}

// the order was paid: tell the shop, fire and forget
function confirmAtMerchant(order_id: string) {
  fetch(`${MERCHANTS}/ucp/orders/${encodeURIComponent(order_id)}/confirm`, { method: "POST", signal: AbortSignal.timeout(5_000) })
    .then((r) => !r.ok && audit({ actor: "merchant", action: "confirm_order", decision: "info", reason: `merchant returned ${r.status}`, order_id }))
    .catch((err) => audit({ actor: "gateway", action: "confirm_order", decision: "info", reason: `merchant unreachable: ${err.message}`, order_id }));
}

// PLAN A4 pay, steps 1–8. ownerSigned is true only when called from an approved approval.
// signed_tx: the owner signed our pay tx in Phantom (approvals/:id/build), send that instead of building one
export async function pay(input: { order_id: string; pay_to?: string }, ownerSigned = false, signed_tx?: string): Promise<ToolResult<PayResult>> {
  const { order_id, pay_to } = input;

  // 1. the signed cart
  const cart = carts.get(order_id);
  if (!cart) return block("pay", order_id, "INTERNAL_ERROR", "unknown order, call checkout first", input);
  const order = orders.get(order_id);
  if (order?.status === "funded" && order.tx)
    return { ok: true, data: { order_id, rail: cart.rail, tx: order.tx, status: "funded", payment_mandate: order.payment_mandate } };
  if (!(Date.parse(cart.expires_at) > Date.now())) return block("pay", order_id, "PRICE_MISMATCH", "cart expired, checkout again", input);

  // 2. Shield on: our own copy of the program's checks, with readable reasons
  let mandate;
  try {
    mandate = await vault.getMandate();
  } catch (err) {
    const { code, reason } = toBlock(err);
    return block("pay", order_id, code, reason, input);
  }
  if (settings.shield) {
    if (!mandate) return block("pay", order_id, "INTERNAL_ERROR", "no mandate yet, ask the owner to sign one", input);
    if (mandate.revoked) return block("pay", order_id, "MANDATE_REVOKED", "the owner revoked the mandate", input);
    if (!(Date.parse(mandate.expires_at) > Date.now())) return block("pay", order_id, "MANDATE_EXPIRED", "the mandate has expired", input);
    if (!mandate.shops.includes(cart.shop)) return block("pay", order_id, "MERCHANT_NOT_ALLOWED", `${cart.shop} is not in the mandate`, input);
    if (!mandate.categories.includes(cart.category))
      return block("pay", order_id, "CATEGORY_NOT_ALLOWED", `${cart.category} is not in the mandate`, input);
    if (cart.total > mandate.max_per_tx)
      return block("pay", order_id, "OVER_LIMIT", `${cart.total} tetri is over the per-purchase limit of ${mandate.max_per_tx}`, input);
    if (mandate.spent + cart.total > mandate.max_total)
      return block("pay", order_id, "OVER_LIMIT", `only ${mandate.max_total - mandate.spent} tetri left of the budget`, input);
    if (pay_to && pay_to !== cart.merchant)
      return block("pay", order_id, "MERCHANT_NOT_ALLOWED", "pay_to differs from the signed merchant", input);
    // 4. above the threshold the owner decides
    if (cart.total > mandate.approval_threshold && !ownerSigned) return requestApproval(cart, input);
  }

  // 3. Shield off: whatever the agent asked for goes straight to the chain
  const merchant = settings.shield ? cart.merchant : (pay_to ?? cart.merchant);

  try {
    let tx: string;
    let anchor_tx: string | null = null;
    let bankRef = "";
    if (cart.rail === "solana-escrow") {
      // 5. Solana escrow
      ({ tx } = await vault.pay({ order_id, amount: cart.total, category: cart.category, cart_hash: cart.cart_hash, merchant, memo: auditHead(), ownerSigned, signed_tx }));
      // the Memo carries the head before this row, i.e. this row's prev_hash; mock sigs anchor nothing
      if (!tx.startsWith("MOCK_")) anchor_tx = tx;
    } else {
      // 6. TBC: the budget is counted on-chain first, then the bank charges
      ({ tx } = await vault.recordRailSpend({ order_id, amount: cart.total, category: cart.category, merchant }));
      const bank = await charge({ order_id, amount: cart.total });
      if (!bank.approved) {
        await vault.voidRailSpend(order_id);
        if (order) order.status = "declined";
        return block("pay", order_id, "PAYMENT_DECLINED", `TBC declined the card (${bank.reason}), try another shop`, input);
      }
      bankRef = ` tbc_payId=${bank.ref}`;
    }

    // 7. funded, plus the PaymentMandate (AP2): who paid, how, and whether the owner signed
    const payment_mandate: PaymentMandate = {
      type: "PaymentMandate",
      mandate_id: mandate?.mandate_id ?? "",
      order_id,
      rail: cart.rail,
      agent_initiated: true,
      human_approved: ownerSigned,
      tx_sig: tx,
    };
    if (order) Object.assign(order, { status: "funded", tx, payment_mandate });
    audit({ actor: "gateway", action: "pay", decision: "allow", reason: `${cart.rail} tx=${tx}${bankRef}`, order_id, input, anchor_tx });
    confirmAtMerchant(order_id);
    // 8.
    return { ok: true, data: { order_id, rail: cart.rail, tx, status: "funded", payment_mandate } };
  } catch (err) {
    // the chain said no; with Shield off this is the only line of defence
    if (err instanceof VaultError && err.code === "NeedsApproval") return requestApproval(cart, input);
    const { code, reason } = toBlock(err);
    return block("pay", order_id, code, reason, input);
  }
}

export function expireIfStale(a: Approval) {
  if (a.status === "pending" && Date.now() - Date.parse(a.created_at) > APPROVAL_TTL_MS) {
    a.status = "expired";
    const order = orders.get(a.order_id);
    if (order) order.status = "declined";
    audit({ actor: "gateway", action: "approval_expired", decision: "block", reason: `APPROVAL_REJECTED: approval_id=${a.approval_id} timed out`, order_id: a.order_id });
  }
}
