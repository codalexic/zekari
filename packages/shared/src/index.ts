import { z } from "zod";

export const PORTS = { web: 3000, gateway: 4000, merchants: 4100 } as const;

// money is always integer tetri, 1 ₾ = 100
export const Tetri = z.number().int().nonnegative();
export type Tetri = z.infer<typeof Tetri>;
export const gel = (lari: number): Tetri => Math.round(lari * 100);
export const formatGel = (t: Tetri): string =>
  `${(t / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} ₾`;

export const U64Id = z.string().regex(/^\d{1,20}$/, "u64 decimal string");
export const Pubkey = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "base58 pubkey");

// bit positions must match the program
export const CATEGORIES = ["electronics", "home", "groceries", "clothing", "books"] as const;
export const Category = z.enum(CATEGORIES);
export type Category = z.infer<typeof Category>;
export const CATEGORY_BIT: Record<Category, number> = {
  electronics: 0, home: 1, groceries: 2, clothing: 3, books: 4,
};
export const categoriesToBits = (cs: Category[]): bigint =>
  cs.reduce((m, c) => m | (1n << BigInt(CATEGORY_BIT[c])), 0n);
export const bitsToCategories = (bits: bigint): Category[] =>
  CATEGORIES.filter((c) => (bits >> BigInt(CATEGORY_BIT[c])) & 1n);

export const SHOPS = ["techhub", "saxli"] as const;
export const Shop = z.enum(SHOPS);
export type Shop = z.infer<typeof Shop>;
export const Rail = z.enum(["solana-escrow", "tbc-sandbox"]);
export type Rail = z.infer<typeof Rail>;

export const BLOCK_CODES = [
  "MERCHANT_NOT_ALLOWED",
  "CATEGORY_NOT_ALLOWED",
  "OVER_LIMIT",
  "NEEDS_APPROVAL",
  "APPROVAL_REJECTED",
  "INJECTION_DETECTED",
  "PRICE_MISMATCH",
  "PAYMENT_DECLINED",
  "MANDATE_EXPIRED",
  "MANDATE_REVOKED",
  "TIMEOUT",
  "INTERNAL_ERROR",
] as const;
export const BlockCode = z.enum(BLOCK_CODES);
export type BlockCode = z.infer<typeof BlockCode>;

export const Blocked = z.object({ code: BlockCode, reason: z.string() });
export type Blocked = z.infer<typeof Blocked>;
export type ToolResult<T> = { ok: true; data: T } | { ok: false; blocked: Blocked };
export const ok = <T>(data: T): ToolResult<T> => ({ ok: true, data });
export const block = (code: BlockCode, reason: string): ToolResult<never> => ({ ok: false, blocked: { code, reason } });

// sorted keys so hashes and signatures match across services
export const canonicalJson = (v: unknown): string =>
  JSON.stringify(v, (_k, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : typeof val === "bigint" ? val.toString() : val,
  );
