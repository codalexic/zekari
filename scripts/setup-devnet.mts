// C5: devnet wallets, the mGEL mint and the shops' token accounts. Devnet only, nothing here is worth money.
// Run: pnpm setup:devnet   (safe to run again, it reuses keys/ and skips what exists)
// Fund keys/deployer.json first if the airdrop is rate-limited: https://faucet.solana.com
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SHOP_KEYS } from "../gateway/src/chain/errors.ts";

// the solana libs live in the gateway package
const req = createRequire(new URL("../gateway/package.json", import.meta.url));
const web3: typeof import("@solana/web3.js") = req("@solana/web3.js");
const spl: typeof import("@solana/spl-token") = req("@solana/spl-token");
const bs58: typeof import("bs58").default = req("bs58").default ?? req("bs58");
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } = web3;

const RPC = process.env.SOLANA_RPC || "https://api.devnet.solana.com";
if (!/devnet|localhost|127\.0\.0\.1/.test(RPC)) throw new Error(`refusing to run against ${RPC}: devnet only`);
const KEYS = new URL("../keys/", import.meta.url);
const OWNER_TETRI = 1_000_000; // 10,000 mGEL for the demo owner
const conn = new Connection(RPC, "confirmed");

mkdirSync(KEYS, { recursive: true });
function key(name: string) {
  const file = new URL(`${name}.json`, KEYS);
  if (existsSync(file)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(file, "utf8"))));
  const k = Keypair.generate();
  writeFileSync(file, JSON.stringify([...k.secretKey]), { mode: 0o600 });
  return k;
}

const sol = async (k: { publicKey: InstanceType<typeof PublicKey> }) => (await conn.getBalance(k.publicKey)) / LAMPORTS_PER_SOL;

const deployer = key("deployer");
const agent = key("agent");
const arbiter = key("arbiter");
const owner = key("owner");
const mintKey = key("mgel-mint");
const idl = JSON.parse(readFileSync(new URL("../program/idl/zekari_vault.json", import.meta.url), "utf8"));
const programId = new PublicKey(process.env.PROGRAM_ID || idl.address);

// 1. SOL for fees and rent; the agent pays rent for two accounts per order
if ((await sol(deployer)) < 1) {
  try {
    await conn.confirmTransaction(await conn.requestAirdrop(deployer.publicKey, 2 * LAMPORTS_PER_SOL));
  } catch {
    console.error(`airdrop refused (rate limit). Fund ${deployer.publicKey.toBase58()} at https://faucet.solana.com and run again.`);
    process.exit(1);
  }
}
const topUp = new Transaction();
for (const [k, want] of [[agent, 0.5], [arbiter, 0.2], [owner, 0.2]] as const) {
  const have = await sol(k);
  if (have < want / 2)
    topUp.add(SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: k.publicKey, lamports: Math.round((want - have) * LAMPORTS_PER_SOL) }));
}
if (topUp.instructions.length) await sendAndConfirmTransaction(conn, topUp, [deployer]);

// 2. mGEL: 2 decimals, so 1 mGEL = 100 tetri = 1 ₾
if (!(await conn.getAccountInfo(mintKey.publicKey))) await spl.createMint(conn, deployer, deployer.publicKey, null, 2, mintKey);
const mint = mintKey.publicKey;

// 3. the owner's mGEL, which createMandate moves into the vault
const ownerAta = await spl.getOrCreateAssociatedTokenAccount(conn, deployer, mint, owner.publicKey);
if (Number(ownerAta.amount) < OWNER_TETRI / 2) await spl.mintTo(conn, deployer, mint, ownerAta.address, deployer, OWNER_TETRI);

// 4. the shops' token accounts, where release() pays out
for (const [shop, pubkey] of Object.entries(SHOP_KEYS)) {
  const a = await spl.getOrCreateAssociatedTokenAccount(conn, deployer, mint, new PublicKey(pubkey));
  console.log(`${shop} mGEL account ${a.address.toBase58()}`);
}

const deployed = (await conn.getAccountInfo(programId))?.executable;
const secrets = [
  `MOCK_CHAIN=false`,
  `NEXT_PUBLIC_MOCK_CHAIN=false`,
  `SOLANA_RPC=${RPC}`,
  `PROGRAM_ID=${programId.toBase58()}`,
  `MGEL_MINT=${mint.toBase58()}`,
  `AGENT_KEYPAIR=${bs58.encode(agent.secretKey)}`,
  `ARBITER_KEYPAIR=${bs58.encode(arbiter.secretKey)}`,
  `OWNER_KEYPAIR=${bs58.encode(owner.secretKey)}`,
  `OWNER_PUBKEY=${owner.publicKey.toBase58()}`,
];
writeFileSync(new URL("devnet.env", KEYS), secrets.join("\n") + "\n", { mode: 0o600 });

console.log(`
deployer ${deployer.publicKey.toBase58()}  ${await sol(deployer)} SOL
agent    ${agent.publicKey.toBase58()}  ${await sol(agent)} SOL
arbiter  ${arbiter.publicKey.toBase58()}  ${await sol(arbiter)} SOL
owner    ${owner.publicKey.toBase58()}  ${await sol(owner)} SOL, ${OWNER_TETRI / 100} mGEL
mint     ${mint.toBase58()}
program  ${programId.toBase58()} ${deployed ? "deployed" : "NOT DEPLOYED yet, see README On devnet"}

wrote keys/devnet.env (devnet secrets, gitignored). Copy its lines into .env to run on devnet.`);
