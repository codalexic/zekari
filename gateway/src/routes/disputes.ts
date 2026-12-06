import { Router } from "express";
import { z } from "zod";
import { audit, list } from "../audit.js";
import { toBlock, vault } from "../chain/index.js";
import { orders } from "../state.js";
import { disputes, refundOrder } from "./refunds.js";

export const disputeRoutes = Router();

// W4: what the human needs to decide: the photo, the order, its audit trail and the AI verdict
disputeRoutes.get("/disputes", (_req, res) => {
  const rows = list();
  res.json(
    [...disputes.values()].map((d) => ({
      ...d,
      order: orders.get(d.order_id) ?? null,
      audit: rows.filter((r) => r.order_id === d.order_id),
    })),
  );
});

const Decision = z.object({ decision: z.enum(["refund", "release"]) });

disputeRoutes.post("/disputes/:id/decision", async (req, res) => {
  const order_id = req.params.id;
  const d = disputes.get(order_id);
  const order = orders.get(order_id);
  const parsed = Decision.safeParse(req.body);
  if (!d || !order || order.status !== "disputed" || !parsed.success) {
    const error = !parsed.success ? "decision must be refund or release" : `no open dispute for ${order_id}`;
    audit({ actor: "human", action: "dispute_decision", decision: "block", order_id, reason: `INTERNAL_ERROR: ${error}`, input: req.body });
    res.status(!parsed.success ? 400 : 404).json({ error });
    return;
  }
  const { decision } = parsed.data;

  try {
    let tx: string | undefined;
    let anchor_tx: string | null = null;
    if (decision === "refund") {
      ({ tx, anchor_tx } = await refundOrder(order));
    } else {
      // frozen escrow: only the arbiter can let it go; otherwise the normal release; tbc money is already with the shop
      if (order.rail === "solana-escrow") tx = (d.frozen ? await vault.resolveRelease(order_id) : await vault.release(order_id)).tx;
      order.status = "released";
    }
    disputes.delete(order_id);
    audit({ actor: "human", action: "dispute_decision", decision: "allow", order_id, reason: `${decision}${tx ? ` tx=${tx}` : ""}`, input: { decision, tx }, anchor_tx });
    res.json({ order_id, status: order.status, tx });
  } catch (err) {
    const { code, reason } = toBlock(err);
    audit({ actor: "human", action: "dispute_decision", decision: "block", order_id, reason: `${code}: ${reason}`, input: { decision } });
    res.status(409).json({ error: reason });
  }
});
