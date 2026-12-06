import { Router } from "express";
import { MandateParams } from "@zekari/shared";
import { audit } from "../audit.js";
import { toBlock, vault } from "../chain/index.js";

export const mandateRoutes = Router();

// MOCK: with MOCK_CHAIN / DEMO_OWNER the server signs as the owner; the real Phantom path comes with C5
const OWNER = process.env.OWNER_PUBKEY || "MOCK_OWNER";

function fail(res: import("express").Response, action: string, input: unknown, err: unknown) {
  const blocked = toBlock(err);
  audit({ actor: "human", action, decision: "block", reason: `${blocked.code}: ${blocked.reason}`, input });
  res.status(blocked.code === "INTERNAL_ERROR" ? 500 : 409).json({ ok: false, blocked });
}

mandateRoutes.post("/mandates", async (req, res) => {
  if (req.body?.signed_tx) {
    audit({ actor: "human", action: "create_mandate", decision: "block", reason: "INTERNAL_ERROR: Phantom path not built yet", input: req.body });
    res.status(501).json({ error: "signed_tx needs the real chain (C5), use MOCK_CHAIN or DEMO_OWNER" });
    return;
  }
  const parsed = MandateParams.safeParse(req.body);
  if (!parsed.success) {
    audit({ actor: "human", action: "create_mandate", decision: "block", reason: "INTERNAL_ERROR: invalid mandate params", input: req.body });
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const params = parsed.data;
  try {
    const { mandate, tx } = await vault.createMandate(params, OWNER);
    audit({ actor: "human", action: "create_mandate", decision: "allow", reason: `mandate ${mandate.mandate_id} tx=${tx}`, input: params });
    res.json({ mandate, tx });
  } catch (err) {
    fail(res, "create_mandate", params, err);
  }
});

mandateRoutes.get("/mandates/current", async (_req, res) => {
  const mandate = await vault.getMandate();
  if (!mandate) {
    res.status(404).json({ error: "no mandate yet" });
    return;
  }
  res.json(mandate);
});

mandateRoutes.post("/mandates/revoke", async (_req, res) => {
  try {
    const { tx } = await vault.revoke();
    const mandate = await vault.getMandate();
    audit({ actor: "human", action: "revoke_mandate", decision: "allow", reason: `mandate ${mandate?.mandate_id} revoked tx=${tx}` });
    res.json({ mandate, tx });
  } catch (err) {
    fail(res, "revoke_mandate", null, err);
  }
});

mandateRoutes.get("/mandates/:id", async (req, res) => {
  const mandate = await vault.getMandate();
  if (!mandate || mandate.mandate_id !== req.params.id) {
    res.status(404).json({ error: `no mandate ${req.params.id}` });
    return;
  }
  res.json(mandate);
});
