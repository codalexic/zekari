import { z } from "zod";

export const PORTS = { web: 3000, gateway: 4000, merchants: 4100 } as const;

// money is always integer tetri, 1 ₾ = 100
export const Tetri = z.number().int().nonnegative();

// a category's bit on-chain is its index here, so don't reorder
export const CATEGORIES = ["electronics", "home", "groceries", "clothing", "books"] as const;
export const Category = z.enum(CATEGORIES);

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

export const CartItem = z.object({
  sku: z.string(),
  qty: z.number().int().positive(),
  unit_price: Tetri,
  category: Category,
});

// signed by the merchant: ed25519 over the cart_hash bytes, base58
export const CartMandate = z.object({
  type: z.literal("CartMandate"),
  order_id: z.string(),
  shop: Shop,
  merchant: z.string(),
  items: z.array(CartItem),
  total: Tetri,
  category: Category,
  rail: Rail,
  expires_at: z.string(),
  cart_hash: z.string(),
  merchant_signature: z.string(),
});
export type CartMandate = z.infer<typeof CartMandate>;

// sorted keys, so every service hashes the same bytes
export const canonicalJson = (v: unknown): string =>
  JSON.stringify(v, (_k, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => (a < b ? -1 : 1)))
      : val,
  );

export type AuditEntry = {
  seq: number;
  ts: string;
  actor: "agent" | "gateway" | "merchant" | "human" | "arbiter";
  action: string;
  order_id: string | null;
  decision: "allow" | "block" | "approval" | "info";
  reason: string | null;
  input_hash: string;
  prev_hash: string;
  anchor_tx?: string | null; // tx whose Memo holds prev_hash on-chain; null/absent for mock or unanchored rows
  hash: string; // sha256(prev_hash + canonical json of everything above)
};

export type BlockCode =
  | "MERCHANT_NOT_ALLOWED"
  | "CATEGORY_NOT_ALLOWED"
  | "OVER_LIMIT"
  | "NEEDS_APPROVAL"
  | "APPROVAL_REJECTED"
  | "INJECTION_DETECTED"
  | "PRICE_MISMATCH"
  | "PAYMENT_DECLINED"
  | "MANDATE_EXPIRED"
  | "MANDATE_REVOKED"
  | "TIMEOUT"
  | "INTERNAL_ERROR";

// what every gateway tool returns to the agent
export type ToolResult<T = unknown> = { ok: true; data: T } | { ok: false; blocked: { code: BlockCode; reason: string } };

// a product after Zekari Shield has looked at it
export type SafeProduct = Product & { quarantined: boolean; quarantine_reason?: string };

export type Category = z.infer<typeof Category>;
export type CartItem = z.infer<typeof CartItem>;

// the limits the owner signs
export const MandateParams = z.object({
  max_total: Tetri,
  max_per_tx: Tetri,
  approval_threshold: Tetri,
  categories: z.array(Category).min(1),
  shops: z.array(Shop).min(1).max(4),
  expires_at: z.string(), // ISO
  task: z.string(), // owner's words; sha256 of the IntentMandate goes on-chain
});
export type MandateParams = z.infer<typeof MandateParams>;

export type Mandate = MandateParams & {
  mandate_id: string; // u64 decimal
  owner: string; // base58
  agent: string;
  arbiter: string;
  merchants: string[]; // shop pubkeys, same order as shops
  spent: number; // tetri
  remaining: number;
  revoked: boolean;
  intent_hash: string; // hex
};

// bit i is CATEGORIES[i], same as the program's u64
export const categoryMask = (cats: readonly Category[]) =>
  cats.reduce((m, c) => m | (1n << BigInt(CATEGORIES.indexOf(c))), 0n);

// program error names, also thrown by the mock chain
export type ProgramError =
  | "MerchantNotAllowed"
  | "CategoryNotAllowed"
  | "OverPerTxLimit"
  | "OverTotalLimit"
  | "NeedsApproval"
  | "MandateExpired"
  | "Revoked"
  | "WrongState"
  | "WindowClosed";

export type EscrowState = "Funded" | "Delivered" | "Refunded" | "Released" | "RailRecorded" | "RailVoided" | "Disputed";

export type OrderStatus =
  | "created"
  | "awaiting_approval"
  | "funded"
  | "shipped"
  | "delivered"
  | "released"
  | "refunded"
  | "declined"
  | "disputed";

export type Order = {
  order_id: string;
  shop: Shop;
  rail: Rail;
  total: number;
  category: Category;
  items: CartItem[];
  status: OrderStatus;
  tx?: string;
  delivered_at?: string;
  payment_mandate?: PaymentMandate;
};

// AP2-style: what the gateway signs off after a payment went through
export type PaymentMandate = {
  type: "PaymentMandate";
  mandate_id: string;
  order_id: string;
  rail: Rail;
  agent_initiated: true;
  human_approved: boolean;
  tx_sig: string;
};

export type Approval = {
  approval_id: string;
  order_id: string;
  shop: Shop;
  total: number;
  status: "pending" | "approved" | "rejected" | "expired";
  created_at: string;
};

export type RefundVerdict = { damaged: boolean; confidence: number; reason: string };

// agent route -> UI, one SSE event per message
export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "plan"; steps: { label: string; done: boolean }[] }
  | { type: "tool_call"; id: string; name: string; input: unknown }
  | { type: "tool_result"; id: string; result: ToolResult }
  | { type: "done" }
  | { type: "error"; message: string };
