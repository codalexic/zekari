// E2: on the real chain the shop reads the Escrow PDA itself instead of trusting the gateway
import { createHash } from "node:crypto";
import bs58 from "bs58";
import type { EscrowState, Shop } from "@zekari/shared";
import { pubkey } from "./keys.js";

const RPC = process.env.SOLANA_RPC || "https://api.devnet.solana.com";
const STATES: EscrowState[] = ["Funded", "Delivered", "Refunded", "Released", "RailRecorded", "RailVoided"];
const disc = (name: string) => createHash("sha256").update(`account:${name}`).digest().subarray(0, 8);

// borsh layout of zekari_vault's Escrow: disc 8 | mandate 32 | order_id 8 | merchant 32 | amount 8 | category 1 | cart_hash 32 | state 1 ...
const ESCROW_SIZE = 139;
const MANDATE_MINT = 8 + 32 * 3; // disc | owner | agent | arbiter | mint

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result as T;
}

type Acc = { pubkey: string; account: { data: [string, string]; owner: string } };

export async function getEscrowOnChain(shop: Shop, order_id: string): Promise<{ state: EscrowState; amount: number } | null> {
  const program = process.env.PROGRAM_ID!;
  const orderLe = Buffer.alloc(8);
  orderLe.writeBigUInt64LE(BigInt(order_id));
  // only escrows for this order that pay this shop
  const found = await rpc<Acc[]>("getProgramAccounts", [
    program,
    {
      encoding: "base64",
      commitment: "confirmed", // the gateway confirms at this level; finalized lags ~15 s
      filters: [
        { dataSize: ESCROW_SIZE },
        { memcmp: { offset: 0, bytes: bs58.encode(disc("Escrow")) } },
        { memcmp: { offset: 40, bytes: bs58.encode(orderLe) } },
        { memcmp: { offset: 48, bytes: pubkey(shop) } },
      ],
    },
  ]);

  for (const { account } of found) {
    const data = Buffer.from(account.data[0], "base64");
    // anyone can make a mandate; it only counts if it locks real mGEL
    const mandate = bs58.encode(data.subarray(8, 40));
    const m = await rpc<{ value: { data: [string, string]; owner: string } | null }>("getAccountInfo", [mandate, { encoding: "base64", commitment: "confirmed" }]);
    if (!m.value || m.value.owner !== program) continue;
    const mint = bs58.encode(Buffer.from(m.value.data[0], "base64").subarray(MANDATE_MINT, MANDATE_MINT + 32));
    if (mint !== process.env.MGEL_MINT) continue;
    return { state: STATES[data[121]], amount: Number(data.readBigUInt64LE(80)) };
  }
  return null;
}
