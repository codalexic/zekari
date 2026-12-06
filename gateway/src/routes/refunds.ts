import { Router } from "express";
import { z } from "zod";
import { audit, auditHead } from "../audit.js";
import { vault, toBlock, REFUND_WINDOW_S } from "../chain/index.js";
import { refund as tbcRefund } from "../rails/tbc.js";
import { orders } from "../state.js";

export const refundRoutes = Router();

// photo + vision verdict comes with #39; for now only the "mark damaged" button
const Body = z.object({ order_id: z.string(), manual: z.literal(true) });

refundRoutes.post("/refunds", async (req, res) => {
  const { order_id } = Body.parse(req.body);
  const order = orders.get(order_id);
  if (!order) {
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: "unknown order" });
    res.status(404).json({ error: "unknown order" });
    return;
  }
  if (order.status !== "delivered") {
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: `order is ${order.status}` });
    res.status(409).json({ error: `order is ${order.status}, only delivered orders can be refunded` });
    return;
  }

  // too late for an automatic refund: a human looks at it
  if (Date.now() - Date.parse(order.delivered_at!) > REFUND_WINDOW_S * 1000) {
    order.status = "disputed";
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: "WindowClosed: sent to dispute" });
    res.json({ order_id, status: order.status });
    return;
  }

  try {
    let tx: string;
    if (order.rail === "solana-escrow") {
      ({ tx } = await vault.refund(order_id, auditHead()));
    } else {
      // the bank gives the money back, then the chain gives the budget back
      await tbcRefund({ order_id });
      ({ tx } = await vault.voidRailSpend(order_id));
    }
    order.status = "refunded";
    // solana refunds carry the audit head in a Memo; mock sigs anchor nothing
    const anchor_tx = order.rail === "solana-escrow" && !tx.startsWith("MOCK_") ? tx : null;
    audit({ actor: "arbiter", action: "refund", decision: "allow", order_id, reason: `manual: marked damaged tx=${tx}`, input: { tx }, anchor_tx });
    res.json({ order_id, status: order.status, tx });
  } catch (err) {
    const { reason } = toBlock(err);
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason });
    res.status(409).json({ error: reason });
  }
});
