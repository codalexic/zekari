// the real zekari_vault on devnet; picked by index.ts when MOCK_CHAIN=false
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import bs58 from "bs58";
import { BN, Program, type AnchorProvider, type Idl } from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmRawTransaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { CATEGORIES, SHOPS, categoryMask, type EscrowState, type Mandate, type ProgramError } from "@zekari/shared";
import { SHOP_KEYS, VaultError } from "./errors.js";
import type { Vault } from "./index.js";
import type { ZekariVault } from "./idl/zekari_vault.js";

const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const RPC_TIMEOUT_MS = 15_000;
const PROGRAM_ERRORS: ProgramError[] = [
  "MerchantNotAllowed", "CategoryNotAllowed", "OverPerTxLimit", "OverTotalLimit", "NeedsApproval",
  "MandateExpired", "Revoked", "WrongState", "WindowClosed",
];
const STATES: Record<string, EscrowState> = {
  funded: "Funded", delivered: "Delivered", refunded: "Refunded", released: "Released", railRecorded: "RailRecorded", railVoided: "RailVoided", disputed: "Disputed",
};

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`MOCK_CHAIN=false needs ${name} in .env, run scripts/setup-devnet.ts`);
  return v;
}
const keypair = (name: string) => Keypair.fromSecretKey(bs58.decode(env(name)));
const u64 = (s: string) => new BN(s);
const le = (s: string) => u64(s).toArrayLike(Buffer, "le", 8);

// anchor puts "Error Code: X" in the logs; turn the ones we know into VaultError
async function mapError(err: unknown, conn: Connection): Promise<Error> {
  let logs: string[] = (err as { logs?: string[] }).logs ?? [];
  if (!logs.length && typeof (err as { getLogs?: unknown }).getLogs === "function")
    logs = await (err as { getLogs: (c: Connection) => Promise<string[]> }).getLogs(conn).catch(() => []);
  const text = `${(err as Error).message ?? err}\n${logs.join("\n")}`;
  const name = text.match(/Error Code: (\w+)/)?.[1] as ProgramError | undefined;
  if (name && PROGRAM_ERRORS.includes(name)) return new VaultError(name);
  // the escrow PDA already exists: this order was paid before
  if (/already in use/.test(text)) return new VaultError("WrongState", "WrongState: order already on-chain");
  return new Error(name ? `program error ${name}` : (err as Error).message ?? String(err));
}

export function createSolanaVault(): Vault {
  const conn = new Connection(process.env.SOLANA_RPC || "https://api.devnet.solana.com", {
    commitment: "confirmed",
    fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(RPC_TIMEOUT_MS) }),
  });
  const idl = JSON.parse(readFileSync(new URL("./idl/zekari_vault.json", import.meta.url), "utf8")) as Idl;
  if (process.env.PROGRAM_ID) idl.address = process.env.PROGRAM_ID;
  // we sign and send ourselves, so the provider only needs a connection
  const program = new Program(idl, { connection: conn } as AnchorProvider) as unknown as Program<ZekariVault>;
  const programId = program.programId;

  const agent = keypair("AGENT_KEYPAIR");
  const arbiter = keypair("ARBITER_KEYPAIR");
  // MOCK: with DEMO_OWNER the server holds the owner's devnet key; otherwise the owner signs in Phantom (#11)
  const owner = process.env.OWNER_KEYPAIR ? keypair("OWNER_KEYPAIR") : null;
  const mint = new PublicKey(env("MGEL_MINT"));

  const mandatePda = (ownerKey: PublicKey, id: string) =>
    PublicKey.findProgramAddressSync([Buffer.from("mandate"), ownerKey.toBuffer(), le(id)], programId)[0];
  const escrowPda = (mandate: PublicKey, order_id: string) =>
    PublicKey.findProgramAddressSync([Buffer.from("escrow"), mandate.toBuffer(), le(order_id)], programId)[0];
  const ata = (who: PublicKey) => getAssociatedTokenAddressSync(mint, who, true);
  const memoIx = (memo: string) => new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(memo, "utf8") });

  // the gateway serves one mandate at a time, like the mock
  let current: { pda: PublicKey; task: string } | null = null;
  // approval tx we built for Phantom, so we only send back exactly that one
  const built = new Map<string, Buffer>();

  async function send(ixs: TransactionInstruction[], signers: Keypair[], memo?: string): Promise<string> {
    const tx = new Transaction().add(...ixs);
    if (memo) tx.add(memoIx(memo));
    try {
      return await sendAndConfirmTransaction(conn, tx, signers, { commitment: "confirmed" });
    } catch (err) {
      throw await mapError(err, conn);
    }
  }

  async function mandatePdaOrThrow(): Promise<PublicKey> {
    if (!current) await restore();
    if (!current) throw new Error("no mandate"); // same as the mock
    return current.pda;
  }

  // after a restart: the newest mandate of our owner, found on-chain
  async function restore() {
    if (!owner) return;
    const all = await program.account.mandate.all([{ memcmp: { offset: 8, bytes: owner.publicKey.toBase58() } }]);
    const newest = all.sort((a, b) => b.account.id.cmp(a.account.id))[0];
    if (newest) current = { pda: newest.publicKey, task: "" };
  }

  function view(m: Awaited<ReturnType<typeof program.account.mandate.fetch>>, task: string): Mandate {
    const mask = BigInt(m.categories.toString());
    const merchants = m.merchants.map((k) => k.toBase58());
    const shops = SHOPS.filter((s) => merchants.includes(SHOP_KEYS[s]));
    const spent = m.spent.toNumber();
    return {
      max_total: m.maxTotal.toNumber(),
      max_per_tx: m.maxPerTx.toNumber(),
      approval_threshold: m.approvalThreshold.toNumber(),
      categories: CATEGORIES.filter((_, i) => mask & (1n << BigInt(i))),
      shops,
      expires_at: new Date(m.expiresAt.toNumber() * 1000).toISOString(),
      task,
      mandate_id: m.id.toString(),
      owner: m.owner.toBase58(),
      agent: m.agent.toBase58(),
      arbiter: m.arbiter.toBase58(),
      merchants: shops.map((s) => SHOP_KEYS[s]),
      spent,
      remaining: m.maxTotal.toNumber() - spent,
      revoked: m.revoked,
      intent_hash: Buffer.from(m.intentHash).toString("hex"),
    };
  }

  async function payIx(a: Parameters<Vault["pay"]>[0], ownerKey: PublicKey | null) {
    const mandate = await mandatePdaOrThrow();
    const escrow = escrowPda(mandate, a.order_id);
    return program.methods
      .pay(u64(a.order_id), u64(String(a.amount)), CATEGORIES.indexOf(a.category), [...Buffer.from(a.cart_hash, "hex")])
      .accountsStrict({
        agent: agent.publicKey,
        owner: ownerKey,
        mandate,
        merchant: new PublicKey(a.merchant),
        escrow,
        vault: ata(mandate),
        escrowToken: ata(escrow),
        mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  async function arbiterAction(kind: "confirmDelivery" | "voidRailSpend" | "openDispute", order_id: string) {
    const mandate = await mandatePdaOrThrow();
    const ix = await program.methods[kind](u64(order_id))
      .accountsStrict({ arbiter: arbiter.publicKey, mandate, escrow: escrowPda(mandate, order_id) })
      .instruction();
    return { tx: await send([ix], [arbiter]) };
  }

  return {
    async createMandate(p) {
      if (!owner) throw new Error("creating a mandate from Phantom isn't built yet, set OWNER_KEYPAIR (DEMO_OWNER)");
      const id = String(Date.now()); // fresh PDA every time, old mandates stay on-chain
      const pda = mandatePda(owner.publicKey, id);
      const merchants = p.shops.map((s) => new PublicKey(SHOP_KEYS[s]));
      while (merchants.length < 4) merchants.push(PublicKey.default);
      const ix = await program.methods
        .createMandate(
          u64(id),
          {
            agent: agent.publicKey,
            arbiter: arbiter.publicKey,
            maxTotal: u64(String(p.max_total)),
            maxPerTx: u64(String(p.max_per_tx)),
            approvalThreshold: u64(String(p.approval_threshold)),
            categories: u64(categoryMask(p.categories).toString()),
            merchants,
            expiresAt: new BN(Math.floor(Date.parse(p.expires_at) / 1000)),
            intentHash: [...createHash("sha256").update(p.task).digest()],
          },
          u64(String(p.max_total)), // the vault holds exactly the budget
        )
        .accountsStrict({
          owner: owner.publicKey,
          mandate: pda,
          mint,
          vault: ata(pda),
          ownerToken: ata(owner.publicKey),
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .instruction();
      const tx = await send([ix], [owner]);
      current = { pda, task: p.task };
      return { mandate: view(await program.account.mandate.fetch(pda), p.task), tx };
    },

    async getMandate() {
      if (!current) await restore();
      if (!current) return null;
      const m = await program.account.mandate.fetchNullable(current.pda);
      return m && view(m, current.task);
    },

    async pay(a) {
      // Phantom path: the owner signed the tx we built in buildPay; send exactly that
      if (a.signed_tx) {
        const tx = Transaction.from(Buffer.from(a.signed_tx, "base64"));
        const expected = built.get(a.order_id);
        if (!expected || !tx.serializeMessage().equals(expected) || !tx.verifySignatures())
          throw new Error("signed tx is not the one we built, build it again");
        built.delete(a.order_id);
        try {
          return { tx: await sendAndConfirmRawTransaction(conn, tx.serialize(), { commitment: "confirmed" }) };
        } catch (err) {
          throw await mapError(err, conn);
        }
      }
      const coSign = a.ownerSigned && owner ? owner : null;
      const ix = await payIx(a, coSign?.publicKey ?? null);
      return { tx: await send([ix], coSign ? [agent, coSign] : [agent], a.memo) };
    },

    async buildPay(a) {
      const mandate = await program.account.mandate.fetch(await mandatePdaOrThrow());
      const ix = await payIx(a, mandate.owner);
      const tx = new Transaction({ feePayer: agent.publicKey, ...(await conn.getLatestBlockhash()) }).add(ix, memoIx(a.memo));
      tx.partialSign(agent); // the agent signs now, the owner in Phantom
      built.set(a.order_id, tx.serializeMessage());
      return { tx_base64: tx.serialize({ requireAllSignatures: false }).toString("base64") };
    },

    async recordRailSpend(a) {
      const mandate = await mandatePdaOrThrow();
      const ix = await program.methods
        .recordRailSpend(u64(a.order_id), u64(String(a.amount)), CATEGORIES.indexOf(a.category))
        .accountsStrict({
          agent: agent.publicKey,
          mandate,
          merchant: new PublicKey(a.merchant),
          escrow: escrowPda(mandate, a.order_id),
          systemProgram: SystemProgram.programId,
        })
        .instruction();
      return { tx: await send([ix], [agent]) };
    },

    voidRailSpend: (order_id) => arbiterAction("voidRailSpend", order_id),
    confirmDelivery: (order_id) => arbiterAction("confirmDelivery", order_id),

    async refund(order_id, memo) {
      const mandate = await mandatePdaOrThrow();
      const escrow = escrowPda(mandate, order_id);
      const ix = await program.methods
        .refund(u64(order_id))
        .accountsStrict({
          arbiter: arbiter.publicKey,
          mandate,
          escrow,
          escrowToken: ata(escrow),
          vault: ata(mandate),
          mint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();
      return { tx: await send([ix], [arbiter], memo) };
    },

    async release(order_id) {
      const mandate = await mandatePdaOrThrow();
      const escrow = escrowPda(mandate, order_id);
      const e = await program.account.escrow.fetch(escrow);
      const merchantToken = ata(e.merchant);
      // release is permissionless; the arbiter pays the fee and makes sure the shop has a token account
      const create = createAssociatedTokenAccountIdempotentInstruction(arbiter.publicKey, merchantToken, e.merchant, mint);
      const ix = await program.methods
        .release(u64(order_id))
        .accountsStrict({ mandate, escrow, escrowToken: ata(escrow), merchantToken, mint, tokenProgram: TOKEN_PROGRAM_ID })
        .instruction();
      return { tx: await send([create, ix], [arbiter]) };
    },

    openDispute: (order_id) => arbiterAction("openDispute", order_id),

    async resolveRelease(order_id) {
      const mandate = await mandatePdaOrThrow();
      const escrow = escrowPda(mandate, order_id);
      const e = await program.account.escrow.fetch(escrow);
      const merchantToken = ata(e.merchant);
      const create = createAssociatedTokenAccountIdempotentInstruction(arbiter.publicKey, merchantToken, e.merchant, mint);
      const ix = await program.methods
        .resolveRelease(u64(order_id))
        .accountsStrict({ arbiter: arbiter.publicKey, mandate, escrow, escrowToken: ata(escrow), merchantToken, mint, tokenProgram: TOKEN_PROGRAM_ID })
        .instruction();
      return { tx: await send([create, ix], [arbiter]) };
    },

    async revoke() {
      if (!owner) throw new Error("revoking from Phantom isn't built yet, set OWNER_KEYPAIR (DEMO_OWNER)");
      const ix = await program.methods
        .revoke()
        .accountsStrict({ owner: owner.publicKey, mandate: await mandatePdaOrThrow() })
        .instruction();
      return { tx: await send([ix], [owner]) };
    },

    async getEscrow(order_id) {
      if (!current) await restore();
      if (!current) return null;
      const e = await program.account.escrow.fetchNullable(escrowPda(current.pda, order_id));
      return e && { state: STATES[Object.keys(e.state)[0]], amount: e.amount.toNumber() };
    },

    // the memo program logs what it was given; that's the audit head we anchored
    async memoOf(sig) {
      const tx = await conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
      const line = tx?.meta?.logMessages?.find((l) => l.includes("Memo (len"));
      return line?.match(/Memo \(len \d+\): "(.*)"/)?.[1] ?? null;
    },
  };
}
