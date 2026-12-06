import { Router } from "express";
import { z } from "zod";
import { audit, auditHead } from "../audit.js";
import { toBlock, vault } from "../chain/index.js";
import { expireIfStale, pay } from "../pay.js";
import { approvalResults, approvals, carts, orders } from "../state.js";

export const approvalRoutes = Router();

approvalRoutes.get("/approvals", (req, res) => {
  const all = [...approvals.values()];
  all.forEach(expireIfStale);
  res.json(req.query.status ? all.filter((a) => a.status === req.query.status) : all);
});

const Decision = z.object({ approve: z.boolean(), signed_tx: z.string().optional() });

approvalRoutes.post("/approvals/:id/decision", async (req, res) => {
  const a = approvals.get(req.params.id);
  if (!a) {
    audit({ actor: "human", action: "approval_decision", decision: "block", reason: "INTERNAL_ERROR: unknown approval_id", input: req.body });
    res.status(404).json({ error: "unknown approval_id" });
    return;
  }
  const parsed = Decision.safeParse(req.body);
  if (!parsed.success) {
    audit({ actor: "human", action: "approval_decision", decision: "block", reason: "INTERNAL_ERROR: invalid decision body", order_id: a.order_id, input: req.body });
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  expireIfStale(a);
  if (a.status !== "pending") {
    audit({ actor: "human", action: "approval_decision", decision: "block", reason: `INTERNAL_ERROR: approval already ${a.status}`, order_id: a.order_id, input: parsed.data });
    res.status(409).json({ error: `approval already ${a.status}` });
    return;
  }
  if (!parsed.data.approve) {
    a.status = "rejected";
    const order = orders.get(a.order_id);
    if (order) order.status = "declined";
    const result = { ok: false as const, blocked: { code: "APPROVAL_REJECTED" as const, reason: "the owner rejected the purchase" } };
    approvalResults.set(a.approval_id, result);
    audit({ actor: "human", action: "approval_decision", decision: "block", reason: `APPROVAL_REJECTED: approval_id=${a.approval_id}`, order_id: a.order_id });
    res.json({ approval: a, result });
    return;
  }

  // with signed_tx the owner signed in Phantom; MOCK: without it the server co-signs (MOCK_CHAIN / DEMO_OWNER)
  const via = parsed.data.signed_tx ? "phantom" : "server";
  audit({ actor: "human", action: "approval_decision", decision: "allow", reason: `approved approval_id=${a.approval_id} via ${via}`, order_id: a.order_id });
  const result = await pay({ order_id: a.order_id }, true, parsed.data.signed_tx); // writes its own audit row
  // a bad or stale Phantom tx: keep the approval open so the owner can build and sign again
  if (!result.ok && parsed.data.signed_tx && result.blocked.code === "INTERNAL_ERROR") {
    res.status(409).json({ approval: a, result });
    return;
  }
  a.status = "approved";
  approvalResults.set(a.approval_id, result);
  res.json({ approval: a, result });
});

// B5: a fresh pay tx (new blockhash) with the owner as required signer; the agent has already signed
approvalRoutes.post("/approvals/:id/build", async (req, res) => {
  const a = approvals.get(req.params.id);
  const cart = a && carts.get(a.order_id);
  if (!a || !cart) {
    audit({ actor: "gateway", action: "approval_build", decision: "block", reason: "INTERNAL_ERROR: unknown approval_id", input: { approval_id: req.params.id } });
    res.status(404).json({ error: "unknown approval_id" });
    return;
  }
  expireIfStale(a);
  if (a.status !== "pending") {
    audit({ actor: "gateway", action: "approval_build", decision: "block", reason: `INTERNAL_ERROR: approval already ${a.status}`, order_id: a.order_id });
    res.status(409).json({ error: `approval already ${a.status}` });
    return;
  }
  try {
    const { tx_base64 } = await vault.buildPay({
      order_id: cart.order_id,
      amount: cart.total,
      category: cart.category,
      cart_hash: cart.cart_hash,
      merchant: cart.merchant,
      memo: auditHead(),
      ownerSigned: true,
    });
    audit({ actor: "gateway", action: "approval_build", decision: "info", reason: `pay tx built for Phantom, approval_id=${a.approval_id}`, order_id: a.order_id });
    res.json({ approval_id: a.approval_id, tx: tx_base64 });
  } catch (err) {
    const { code, reason } = toBlock(err);
    audit({ actor: "gateway", action: "approval_build", decision: "block", reason: `${code}: ${reason}`, order_id: a.order_id });
    res.status(code === "TIMEOUT" ? 504 : 409).json({ error: reason });
  }
});
