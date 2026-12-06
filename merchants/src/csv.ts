import { CATEGORIES, Product, type Shop } from "@zekari/shared";

// one CSV line → fields; handles "quoted, with commas" and "" escapes
function fields(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted && ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) out.push(cur), (cur = "");
    else cur += ch;
  }
  out.push(cur);
  return out.map((f) => f.trim());
}

// header: id,name,description,price,category,in_stock,tags,image_url. price in tetri, tags split by ;
export function parseCatalogCsv(csv: string, shop: Shop): { products: Product[]; errors: string[] } {
  const lines = csv.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const header = fields(lines[0] ?? "").map((h) => h.toLowerCase());
  const products: Product[] = [];
  const errors: string[] = [];
  for (const [n, line] of lines.slice(1).entries()) {
    const row = Object.fromEntries(header.map((h, i) => [h, fields(line)[i] ?? ""]));
    const parsed = Product.safeParse({
      id: row.id,
      shop,
      name: row.name,
      description: row.description ?? "",
      price: Number(row.price),
      category: row.category,
      image_url: row.image_url || `https://placehold.co/600x400/png?text=${encodeURIComponent(row.id ?? "item")}`,
      in_stock: !/^(false|0|no)$/i.test(row.in_stock ?? ""),
      tags: (row.tags ?? "").split(";").map((t) => t.trim()).filter(Boolean),
    });
    if (parsed.success) products.push(parsed.data);
    else errors.push(`line ${n + 2}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  }
  if (!header.includes("id") || !header.includes("price")) errors.unshift(`header needs at least id,name,price,category (categories: ${CATEGORIES.join(", ")})`);
  return { products, errors };
}
