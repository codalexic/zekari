import { Router } from "express";
import { z } from "zod";
import { audit } from "../audit.js";
import { vault, toBlock, REFUND_WINDOW_S } from "../chain/index.js";
import { orders } from "../state.js";
import { getPayment } from "../rails/tbc.js";

export const webhookRoutes = Router();

const timers = new Map<string, NodeJS.Timeout>();

export const clearReleaseTimers = () => {
  timers.forEach(clearTimeout);
  timers.clear();
};

// window over and nobody complained: pay the shop
export async function release(order_id: string) {
  const order = orders.get(order_id);
  if (order?.status !== "delivered") return; // refunded or disputed meanwhile
  try {
    // tbc money already reached the shop through the bank
    const tx = order.rail === "solana-escrow" ? (await vault.release(order_id)).tx : undefined;
    order.status = "released";
    audit({ actor: "gateway", action: "release", decision: "allow", order_id, input: { tx } });
  } catch (err) {
    audit({ actor: "gateway", action: "release", decision: "block", order_id, reason: toBlock(err).reason });
  }
}

webhookRoutes.get("/escrow/:order_id", async (req, res) => {
  const escrow = await vault.getEscrow(req.params.order_id);
  if (escrow) res.json(escrow);
  else res.status(404).json({ error: "no escrow" });
});

const Courier = z.object({ order_id: z.string(), event: z.enum(["shipped", "delivered"]) });

webhookRoutes.post("/webhooks/courier", async (req, res) => {
  const { order_id, event } = Courier.parse(req.body);
  const order = orders.get(order_id);
  if (!order) {
    audit({ actor: "merchant", action: `courier_${event}`, decision: "block", order_id, reason: "unknown order" });
    res.status(404).json({ error: "unknown order" });
    return;
  }

  if (event === "shipped" && order.status === "funded") {
    order.status = "shipped";
    audit({ actor: "merchant", action: "courier_shipped", decision: "info", order_id });
  }

  if (event === "delivered" && (order.status === "funded" || order.status === "shipped")) {
    try {
      const { tx } = await vault.confirmDelivery(order_id);
      order.status = "delivered";
      order.delivered_at = new Date().toISOString();
      audit({ actor: "arbiter", action: "confirm_delivery", decision: "info", order_id, input: { tx } });
      // a second past the window so release doesn't hit WindowClosed
      timers.set(order_id, setTimeout(() => release(order_id), (REFUND_WINDOW_S + 1) * 1000));
    } catch (err) {
      const { reason } = toBlock(err);
      audit({ actor: "arbiter", action: "confirm_delivery", decision: "block", order_id, reason });
      res.status(409).json({ error: reason });
      return;
    }
  }

  res.json({ order_id, status: order.status });
});

const Merchant = z.object({ order_id: z.string(), shop: z.string(), event: z.enum(["confirmed", "rejected"]), reason: z.string().optional() });

webhookRoutes.post("/webhooks/merchant", (req, res) => {
  const { order_id, shop, event, reason } = Merchant.parse(req.body);
  audit({ actor: "merchant", action: `merchant_${event}`, decision: "info", order_id, reason, input: { shop } });
  res.json({ ok: true });
});

// TBC Checkout posts only { PaymentId } once a payment is final; the status has to be fetched.
// Real TBC signs nothing, so production should also allow-list TBC's callback IPs.
const Tbc = z.object({ PaymentId: z.string() });

// the bank's async confirmation; pay already acted on charge()'s result
webhookRoutes.post("/webhooks/tbc", async (req, res) => {
  const parsed = Tbc.safeParse(req.body);
  if (!parsed.success) {
    audit({ actor: "merchant", action: "tbc_callback", decision: "block", reason: "INTERNAL_ERROR: callback without PaymentId", input: req.body });
    res.status(400).json({ error: "PaymentId is required" });
    return;
  }
  const { PaymentId } = parsed.data;
  try {
    const p = await getPayment(PaymentId);
    audit({
      actor: "merchant",
      action: `tbc_${p.status.toLowerCase()}`,
      decision: "info",
      order_id: p.merchantPaymentId || null,
      reason: `payId=${PaymentId} ${p.resultCode}`,
      input: { PaymentId },
    });
  } catch (err) {
    audit({ actor: "merchant", action: "tbc_callback", decision: "info", reason: `status lookup failed: ${(err as Error).message}`, input: { PaymentId } });
  }
  res.json({ ok: true }); // TBC only needs a 200
});
