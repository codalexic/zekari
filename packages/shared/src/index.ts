import { z } from "zod";

export const PORTS = { web: 3000, gateway: 4000, merchants: 4100 } as const;

// money is always integer tetri, 1 ₾ = 100
export const Tetri = z.number().int().nonnegative();

// a category's bit on-chain is its index here, so don't reorder
export const CATEGORIES = ["electronics", "home", "groceries", "clothing", "books"] as const;
export const Category = z.enum(CATEGORIES);
export type Category = z.infer<typeof Category>;

export const SHOPS = ["techhub", "saxli"] as const;
export const Shop = z.enum(SHOPS);
export type Shop = z.infer<typeof Shop>;

export const Rail = z.enum(["solana-escrow", "tbc-sandbox"]);
export type Rail = z.infer<typeof Rail>;

export const Product = z.object({
  id: z.string(),
  shop: Shop,
  name: z.string(),
  description: z.string(),
  price: Tetri,
  category: Category,
  image_url: z.string().url(),
  in_stock: z.boolean(),
  tags: z.array(z.string()), // english keywords, so "laptop" finds "ლეპტოპი"
});
export type Product = z.infer<typeof Product>;
