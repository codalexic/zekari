import { Router } from "express";
import { SHOPS, Shop } from "@zekari/shared";
import { getProduct, search } from "../store.js";

export const catalogRoutes = Router();

catalogRoutes.get("/catalog", (req, res) => {
  const shops = req.query.shop ? [Shop.parse(req.query.shop)] : SHOPS;
  const q = String(req.query.q ?? "");
  const maxPrice = req.query.max_price ? Number(req.query.max_price) : undefined;
  res.json(shops.flatMap((shop) => search(shop, q, maxPrice)));
});

catalogRoutes.get("/products/:shop/:id", (req, res) => {
  const product = getProduct(Shop.parse(req.params.shop), req.params.id);
  if (!product) {
    res.status(404).json({ error: "product not found" });
    return;
  }
  res.json(product);
});
