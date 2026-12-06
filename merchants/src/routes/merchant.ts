import express, { Router } from "express";
import { Shop } from "@zekari/shared";
import { carts } from "../orders.js";
import { catalogs } from "../store.js";
import { courierState } from "../courier.js";
import { getEscrow } from "../gateway.js";
import { getEscrowOnChain } from "../chain.js";
import { confirmed } from "./orders.js";
import { parseCatalogCsv } from "../csv.js";
import { page } from "./merchant-page.js";

export const merchantRoutes = Router();

// W5: the shop's side of things, newest first
merchantRoutes.get("/merchant/:shop/orders", async (req, res) => {
  const shop = Shop.parse(req.params.shop);
  const mine = [...carts.values()].filter((c) => c.shop === shop).reverse().slice(0, 30);
  const rows = await Promise.all(
    mine.map(async (c) => {
      const escrow = await (process.env.MOCK_CHAIN === "false" ? getEscrowOnChain(shop, c.order_id) : getEscrow(c.order_id)).catch(() => null);
      return {
        order_id: c.order_id,
        items: c.items,
        total: c.total,
        rail: c.rail,
        confirmed: confirmed.has(c.order_id),
        courier: courierState.get(c.order_id) ?? null,
        escrow,
      };
    }),
  );
  res.json(rows);
});

// CSV in, products out; they show up in search_products right away, through Zekari Shield like every listing
merchantRoutes.post("/merchant/:shop/catalog", express.text({ type: () => true, limit: "1mb" }), (req, res) => {
  const shop = Shop.parse(req.params.shop);
  const { products, errors } = parseCatalogCsv(String(req.body ?? ""), shop);
  if (!products.length) {
    res.status(400).json({ added: 0, updated: 0, errors: errors.length ? errors : ["no rows"] });
    return;
  }
  let added = 0;
  let updated = 0;
  const list = catalogs[shop].products;
  for (const p of products) {
    const i = list.findIndex((x) => x.id === p.id);
    if (i >= 0) (list[i] = p), updated++;
    else list.push(p), added++;
  }
  res.json({ added, updated, errors });
});

merchantRoutes.get("/merchant/:shop", (req, res) => {
  const shop = Shop.parse(req.params.shop);
  res.type("html").send(page(shop, catalogs[shop].products.length));
});
