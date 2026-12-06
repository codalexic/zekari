import { createHash } from "node:crypto";
import nacl from "tweetnacl";
import bs58 from "bs58";
import type { Shop } from "@zekari/shared";

// MOCK: without a <SHOP>_KEYPAIR env var the key comes from a fixed seed,
// so everyone gets the same demo pubkeys without sharing secrets
function keypair(shop: Shop) {
  const secret = process.env[`${shop.toUpperCase()}_KEYPAIR`];
  if (secret) return nacl.sign.keyPair.fromSecretKey(bs58.decode(secret));
  return nacl.sign.keyPair.fromSeed(createHash("sha256").update(`zekari-demo-${shop}`).digest());
}

const keys = { techhub: keypair("techhub"), saxli: keypair("saxli") };

export const pubkey = (shop: Shop) => bs58.encode(keys[shop].publicKey);

export const sign = (shop: Shop, hashHex: string) =>
  bs58.encode(nacl.sign.detached(Buffer.from(hashHex, "hex"), keys[shop].secretKey));
