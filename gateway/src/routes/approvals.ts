import { Router } from "express";
import { z } from "zod";
import { audit } from "../audit.js";
import { expireIfStale, pay } from "../pay.js";
import { approvalResults, approvals, orders } from "../state.js";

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
  if (parsed.data.signed_tx) {
    audit({ actor: "human", action: "approval_decision", decision: "block", reason: "INTERNAL_ERROR: Phantom path not built yet", order_id: a.order_id });
    res.status(501).json({ error: "signed_tx needs the real chain (#11), use MOCK_CHAIN or DEMO_OWNER" });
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

  // MOCK: with MOCK_CHAIN / DEMO_OWNER the server co-signs as the owner; Phantom comes with #11
  a.status = "approved";
  audit({ actor: "human", action: "approval_decision", decision: "allow", reason: `approved approval_id=${a.approval_id}`, order_id: a.order_id });
  const result = await pay({ order_id: a.order_id }, true); // writes its own audit row
  approvalResults.set(a.approval_id, result);
  res.json({ approval: a, result });
});
