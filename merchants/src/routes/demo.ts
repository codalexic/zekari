import { Router } from "express";
import { z } from "zod";
import { carts } from "../orders.js";
import * as courier from "../courier.js";

export const demoRoutes = Router();

demoRoutes.post("/demo/courier/:id/:event", async (req, res) => {
  const event = z.enum(["shipped", "delivered"]).parse(req.params.event);
  if (!carts.has(req.params.id)) {
    res.status(404).json({ error: "unknown order" });
    return;
  }
  await courier.trigger(req.params.id, event);
  res.json({ order_id: req.params.id, event });
});
