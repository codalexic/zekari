import { Router } from "express";
import { carts } from "../orders.js";
import { getEscrow, notify } from "../gateway.js";
import * as courier from "../courier.js";

export const orderRoutes = Router();

export const confirmed = new Set<string>();

orderRoutes.post("/orders/:id/confirm", async (req, res) => {
  const cart = carts.get(req.params.id);
  if (!cart) {
    res.status(404).json({ error: "unknown order" });
    return;
  }
  if (confirmed.has(cart.order_id)) {
    res.json({ order_id: cart.order_id, status: "confirmed" });
    return;
  }

  // don't ship until the money is actually locked for us
  const escrow = await getEscrow(cart.order_id);
  const want = cart.rail === "solana-escrow" ? "Funded" : "RailRecorded";
  if (!escrow || escrow.state !== want || escrow.amount !== cart.total) {
    const got = escrow ? `${escrow.state} ${escrow.amount}` : "no escrow";
    await notify("/webhooks/merchant", { order_id: cart.order_id, shop: cart.shop, event: "rejected", reason: got });
    res.status(409).json({ error: `expected ${want} ${cart.total}, got ${got}` });
    return;
  }

  confirmed.add(cart.order_id);
  await notify("/webhooks/merchant", { order_id: cart.order_id, shop: cart.shop, event: "confirmed" });
  courier.start(cart.order_id);
  res.json({ order_id: cart.order_id, status: "confirmed" });
});
