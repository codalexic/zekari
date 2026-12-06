import { Router } from "express";
import { z } from "zod";
import { Shop } from "@zekari/shared";
import { checkout } from "../orders.js";

export const checkoutRoutes = Router();

const Body = z.object({
  shop: Shop,
  items: z.array(z.object({ sku: z.string(), qty: z.number().int().positive() })).min(1),
});

checkoutRoutes.post("/checkout", (req, res) => {
  const { shop, items } = Body.parse(req.body);
  res.status(402).json(checkout(shop, items));
});
