import type { BlockCode, Category, EscrowState, Mandate, MandateParams, ProgramError } from "@zekari/shared";
import { mockVault } from "./mock.js";

export interface Vault {
  createMandate(p: MandateParams, owner: string): Promise<{ mandate: Mandate; tx: string }>;
  getMandate(): Promise<Mandate | null>;
  pay(a: {
    order_id: string;
    amount: number;
    category: Category;
    cart_hash: string;
    merchant: string;
    memo: string;
    ownerSigned: boolean;
  }): Promise<{ tx: string }>;
  recordRailSpend(a: { order_id: string; amount: number; category: Category; merchant: string }): Promise<{ tx: string }>;
  voidRailSpend(order_id: string): Promise<{ tx: string }>;
  confirmDelivery(order_id: string): Promise<{ tx: string }>;
  refund(order_id: string, memo: string): Promise<{ tx: string }>;
  release(order_id: string): Promise<{ tx: string }>;
  revoke(): Promise<{ tx: string }>;
  getEscrow(order_id: string): Promise<{ state: EscrowState; amount: number } | null>;
}

export { VaultError, SHOP_KEYS, REFUND_WINDOW_S, SHIP_DEADLINE_S } from "./errors.js";
import { VaultError } from "./errors.js";

const BLOCK: Partial<Record<ProgramError, BlockCode>> = {
  MerchantNotAllowed: "MERCHANT_NOT_ALLOWED",
  CategoryNotAllowed: "CATEGORY_NOT_ALLOWED",
  OverPerTxLimit: "OVER_LIMIT",
  OverTotalLimit: "OVER_LIMIT",
  NeedsApproval: "NEEDS_APPROVAL",
  MandateExpired: "MANDATE_EXPIRED",
  Revoked: "MANDATE_REVOKED",
};

// the one place program errors become block codes
export function toBlock(err: unknown): { code: BlockCode; reason: string } {
  if (err instanceof Error && err.name === "TimeoutError")
    return { code: "TIMEOUT", reason: `chain: ${err.message}, the chain is not answering, try again in a minute` };
  if (err instanceof VaultError) return { code: BLOCK[err.code] ?? "INTERNAL_ERROR", reason: `chain: ${err.message}` };
  return { code: "INTERNAL_ERROR", reason: err instanceof Error ? err.message : String(err) };
}

const TIMEOUT_MS = Number(process.env.CHAIN_TIMEOUT_MS || 15_000);

// every chain call gets a timeout, so an RPC outage becomes TIMEOUT instead of a hung agent
function withTimeout(v: Vault): Vault {
  return Object.fromEntries(
    Object.entries(v).map(([k, fn]) => [
      k,
      (...a: unknown[]) => {
        let timer: NodeJS.Timeout;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            const err = new Error(`${k} got no answer in ${TIMEOUT_MS / 1000} s`);
            err.name = "TimeoutError";
            reject(err);
          }, TIMEOUT_MS);
        });
        return Promise.race([(fn as Function)(...a), timeout]).finally(() => clearTimeout(timer));
      },
    ]),
  ) as unknown as Vault;
}

function pick(): Vault {
  if (process.env.MOCK_CHAIN === "false") throw new Error("MOCK_CHAIN=false needs chain/solana.ts (#10), not built yet");
  return withTimeout(mockVault);
}

export const vault: Vault = pick();
