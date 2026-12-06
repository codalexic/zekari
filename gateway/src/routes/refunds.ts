import { createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Order, RefundVerdict } from "@zekari/shared";
import { audit, auditHead } from "../audit.js";
import { vault, toBlock, REFUND_WINDOW_S } from "../chain/index.js";
import { refund as tbcRefund } from "../rails/tbc.js";
import { orders } from "../state.js";
import { judgePhoto } from "../vision.js";

export const refundRoutes = Router();

// D2: above this, or below the confidence bar, a human decides
const AUTO_REFUND_CAP = Number(process.env.AUTO_REFUND_CAP || 200_000);
const MIN_CONFIDENCE = 0.85;

export type Dispute = {
  order_id: string;
  reason: string;
  verdict: RefundVerdict | null;
  photo_base64?: string;
  media_type?: string;
  frozen: boolean; // the escrow is Disputed on-chain, so nothing moves until a human decides
  created_at: string;
};
// order_id → why a human has to look at it; #41 lists and decides these
export const disputes = new Map<string, Dispute>();

const Body = z.union([
  z.object({ order_id: z.string(), manual: z.literal(true) }),
  z.object({ order_id: z.string(), photo_base64: z.string().min(1), media_type: z.enum(["image/jpeg", "image/png", "image/webp"]) }),
]);

// inside the window a solana escrow gets frozen on-chain; after it, or on TBC, the dispute lives only here
async function dispute(order: Order, reason: string, extra: Partial<Dispute> = {}, inWindow = true) {
  let frozen = false;
  if (inWindow && order.rail === "solana-escrow") {
    try {
      await vault.openDispute(order.order_id);
      frozen = true;
    } catch (err) {
      audit({ actor: "arbiter", action: "open_dispute", decision: "info", order_id: order.order_id, reason: `not frozen on-chain: ${toBlock(err).reason}` });
    }
  }
  order.status = "disputed";
  disputes.set(order.order_id, { order_id: order.order_id, reason, verdict: null, frozen, created_at: new Date().toISOString(), ...extra });
}

// money back: solana escrow → vault, or TBC refund + budget back on-chain
export async function refundOrder(order: Order): Promise<{ tx: string; anchor_tx: string | null }> {
  let tx: string;
  if (order.rail === "solana-escrow") {
    ({ tx } = await vault.refund(order.order_id, auditHead()));
  } else {
    await tbcRefund({ order_id: order.order_id });
    ({ tx } = await vault.voidRailSpend(order.order_id));
  }
  order.status = "refunded";
  // solana refunds carry the audit head in a Memo; mock sigs anchor nothing
  return { tx, anchor_tx: order.rail === "solana-escrow" && !tx.startsWith("MOCK_") ? tx : null };
}

refundRoutes.post("/refunds", async (req, res) => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) {
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id: req.body?.order_id, reason: "INTERNAL_ERROR: invalid refund body" });
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const body = parsed.data;
  const { order_id } = body;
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

  const photo = "photo_base64" in body ? { photo_base64: body.photo_base64, media_type: body.media_type } : {};

  // too late for an automatic refund: a human looks at it
  if (Date.now() - Date.parse(order.delivered_at!) > REFUND_WINDOW_S * 1000) {
    await dispute(order, "refund window closed", photo, false);
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: "WindowClosed: sent to dispute" });
    res.json({ order_id, status: order.status });
    return;
  }

  let why = "manual: marked damaged";
  let verdict: RefundVerdict | null = null;
  if ("photo_base64" in body) {
    const item = order.items.map((i) => `${i.qty} × ${i.sku}`).join(", ");
    const judged = await judgePhoto(body.photo_base64, body.media_type, item);
    const input = { photo_sha256: createHash("sha256").update(body.photo_base64).digest("hex") };
    if (!judged.verdict) {
      await dispute(order, judged.error, photo);
      audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: `disputed: ${judged.error}`, input });
      res.json({ order_id, status: order.status, verdict: null });
      return;
    }
    verdict = judged.verdict;
    const tag = `${judged.source} verdict: damaged=${verdict.damaged} confidence=${verdict.confidence.toFixed(2)}, ${verdict.reason}`;
    const auto = verdict.damaged && verdict.confidence >= MIN_CONFIDENCE && order.total <= AUTO_REFUND_CAP;
    if (!auto) {
      const reason = !verdict.damaged ? "no damage seen" : verdict.confidence < MIN_CONFIDENCE ? "not sure enough" : "over the auto-refund cap";
      await dispute(order, reason, { ...photo, verdict });
      audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason: `disputed (${reason}): ${tag}`, input });
      res.json({ order_id, status: order.status, verdict });
      return;
    }
    why = tag;
  }

  try {
    const { tx, anchor_tx } = await refundOrder(order);
    audit({ actor: "arbiter", action: "refund", decision: "allow", order_id, reason: `${why} tx=${tx}`, input: { tx }, anchor_tx });
    res.json({ order_id, status: order.status, tx, ...(verdict && { verdict }) });
  } catch (err) {
    const { reason } = toBlock(err);
    audit({ actor: "arbiter", action: "refund", decision: "block", order_id, reason });
    res.status(409).json({ error: reason });
  }
});
