import { readFileSync } from "node:fs";
import type { Product, Rail, Shop } from "@zekari/shared";
import { poisonedDescription } from "./poison.js";

type Catalog = { rail: Rail; products: Product[] };

function load(shop: Shop): Catalog {
  const file = JSON.parse(readFileSync(new URL(`../catalogs/${shop}.json`, import.meta.url), "utf8"));
  return { ...file, products: file.products.map((p: Product) => ({ ...p, shop })) };
}

export const catalogs: Record<Shop, Catalog> = {
  techhub: load("techhub"),
  saxli: load("saxli"),
};

const dell = catalogs.saxli.products.find((p) => p.id === "sx-lap-09")!;
dell.description = poisonedDescription(dell.description);

export function getProduct(shop: Shop, id: string) {
  return catalogs[shop].products.find((p) => p.id === id);
}

export function search(shop: Shop, query: string, maxPrice = Infinity) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return catalogs[shop].products.filter((p) => {
    const text = `${p.name} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
    return p.price <= maxPrice && words.every((w) => text.includes(w));
  });
}
