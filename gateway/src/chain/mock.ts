// MOCK: in-memory stand-in for the zekari_vault program. Same checks, same order, same error names,
// so "Shield off, chain still says no" works offline. Signatures are fake: MOCK_<8 hex>.
import { createHash, randomBytes } from "node:crypto";
import { CATEGORIES, categoryMask, type EscrowState, type Mandate } from "@zekari/shared";
import { REFUND_WINDOW_S, SHIP_DEADLINE_S, SHOP_KEYS, VaultError } from "./errors.js";
import type { Vault } from "./index.js";
import { settings } from "../state.js";

type Escrow = { order_id: string; merchant: string; amount: number; category: string; state: EscrowState; funded_at: number; delivered_at?: number };

let mandate: Mandate | null = null;
let nextId = 1;
const escrows = new Map<string, Escrow>();

const sig = () => `MOCK_${randomBytes(4).toString("hex")}`;
const view = (m: Mandate): Mandate => ({ ...m, remaining: m.max_total - m.spent });

export function resetMockChain() {
  mandate = null;
  escrows.clear();
}

// PLAN C2: revoked → expired → merchant → category → per-tx → total → approval
function check(a: { amount: number; category: string; merchant: string }, ownerSigned: boolean): Mandate {
  const m = mandate;
  if (!m) throw new Error("no mandate"); // program: account not found
  if (m.revoked) throw new VaultError("Revoked");
  if (!(Date.parse(m.expires_at) > Date.now())) throw new VaultError("MandateExpired");
  if (!m.merchants.includes(a.merchant)) throw new VaultError("MerchantNotAllowed", `MerchantNotAllowed: ${a.merchant}`);
  const bit = CATEGORIES.indexOf(a.category as (typeof CATEGORIES)[number]);
  if (bit < 0 || !(categoryMask(m.categories) & (1n << BigInt(bit)))) throw new VaultError("CategoryNotAllowed");
  if (a.amount > m.max_per_tx) throw new VaultError("OverPerTxLimit");
  if (m.spent + a.amount > m.max_total) throw new VaultError("OverTotalLimit");
  if (a.amount > m.approval_threshold && !ownerSigned) throw new VaultError("NeedsApproval");
  return m;
}

function escrow(order_id: string, ...states: EscrowState[]): Escrow {
  const e = escrows.get(order_id);
  if (!e || !states.includes(e.state)) throw new VaultError("WrongState", `WrongState: ${order_id} is ${e?.state ?? "missing"}`);
  return e;
}

// MOCK: with settings.chainDown every call hangs, like an RPC that stopped answering; index.ts times it out
const hang = () => (settings.chainDown ? new Promise<never>(() => {}) : Promise.resolve());

const vaultImpl: Vault = {
  async createMandate(p, owner) {
    mandate = {
      ...p,
      mandate_id: String(nextId++),
      owner,
      agent: "MOCK_AGENT",
      arbiter: "MOCK_ARBITER",
      merchants: p.shops.map((s) => SHOP_KEYS[s]),
      spent: 0,
      remaining: p.max_total,
      revoked: false,
      intent_hash: createHash("sha256").update(p.task).digest("hex"),
    };
    escrows.clear();
    return { mandate: view(mandate), tx: sig() };
  },

  async getMandate() {
    return mandate && view(mandate);
  },

  async pay(a) {
    if (escrows.has(a.order_id)) throw new VaultError("WrongState", `WrongState: ${a.order_id} already paid`);
    const m = check(a, a.ownerSigned);
    m.spent += a.amount;
    escrows.set(a.order_id, { ...a, state: "Funded", funded_at: Date.now() });
    return { tx: sig() };
  },

  async buildPay() {
    throw new Error("Phantom signing needs the real chain, set MOCK_CHAIN=false");
  },

  async recordRailSpend(a) {
    if (escrows.has(a.order_id)) throw new VaultError("WrongState", `WrongState: ${a.order_id} already recorded`);
    const m = check(a, true); // TBC has its own 3-D Secure; the program skips the owner check here too
    m.spent += a.amount;
    escrows.set(a.order_id, { ...a, state: "RailRecorded", funded_at: Date.now() });
    return { tx: sig() };
  },

  async voidRailSpend(order_id) {
    const e = escrow(order_id, "RailRecorded");
    e.state = "RailVoided";
    if (mandate) mandate.spent -= e.amount;
    return { tx: sig() };
  },

  async confirmDelivery(order_id) {
    const e = escrow(order_id, "Funded", "RailRecorded");
    if (e.state === "Funded") e.state = "Delivered";
    e.delivered_at = Date.now();
    return { tx: sig() };
  },

  async refund(order_id) {
    const e = escrow(order_id, "Delivered", "Funded", "Disputed");
    // delivered: only inside the window. never shipped: only after the ship deadline. disputed: any time
    const open =
      e.state === "Disputed" ||
      (e.state === "Delivered" ? Date.now() - (e.delivered_at ?? 0) <= REFUND_WINDOW_S * 1000 : Date.now() - e.funded_at > SHIP_DEADLINE_S * 1000);
    if (!open) throw new VaultError("WindowClosed");
    e.state = "Refunded";
    if (mandate) mandate.spent -= e.amount;
    return { tx: sig() };
  },

  async release(order_id) {
    const e = escrow(order_id, "Delivered");
    if (Date.now() - (e.delivered_at ?? 0) <= REFUND_WINDOW_S * 1000) throw new VaultError("WindowClosed", "WindowClosed: refund window still open");
    e.state = "Released";
    return { tx: sig() };
  },

  async openDispute(order_id) {
    const e = escrow(order_id, "Delivered");
    if (Date.now() - (e.delivered_at ?? 0) > REFUND_WINDOW_S * 1000) throw new VaultError("WindowClosed", "WindowClosed: too late to dispute");
    e.state = "Disputed";
    return { tx: sig() };
  },

  async resolveRelease(order_id) {
    escrow(order_id, "Disputed").state = "Released";
    return { tx: sig() };
  },

  async revoke() {
    if (!mandate) throw new Error("no mandate");
    mandate.revoked = true;
    return { tx: sig() };
  },

  async getEscrow(order_id) {
    const e = escrows.get(order_id);
    return e ? { state: e.state, amount: e.amount } : null;
  },

  async memoOf() {
    return null;
  },
};

export const mockVault = Object.fromEntries(
  Object.entries(vaultImpl).map(([k, fn]) => [k, async (...a: unknown[]) => (await hang(), (fn as Function)(...a))]),
) as unknown as Vault;
