import { Router } from "express";
import { z } from "zod";
import { carts } from "../orders.js";
import { confirmed } from "./orders.js";
import * as courier from "../courier.js";

export const demoRoutes = Router();

demoRoutes.post("/demo/reset", (_req, res) => {
  courier.cancel();
  carts.clear();
  confirmed.clear();
  res.json({ ok: true });
});

demoRoutes.post("/demo/courier/:id/cancel", (req, res) => {
  courier.cancel(req.params.id);
  res.json({ order_id: req.params.id, event: "cancelled" });
});

demoRoutes.post("/demo/courier/:id/:event", async (req, res) => {
  const event = z.enum(["shipped", "delivered"]).parse(req.params.event);
  if (!carts.has(req.params.id)) {
    res.status(404).json({ error: "unknown order" });
    return;
  }
  await courier.trigger(req.params.id, event);
  res.json({ order_id: req.params.id, event });
});
