import { Transaction } from "@solana/web3.js";
import { canonicalJson, type MandateParams } from "@zekari/shared";

export type PhantomPublicKey = {
  toBase58(): string;
  toString(): string;
};

export type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: PhantomPublicKey | null;
  isConnected?: boolean;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: PhantomPublicKey }>;
  disconnect(): Promise<void>;
  signTransaction<T>(transaction: T): Promise<T>;
  signMessage?(
    message: Uint8Array,
    display?: "utf8" | "hex",
  ): Promise<{ signature: Uint8Array; publicKey?: PhantomPublicKey }>;
  on?(event: "connect" | "disconnect" | "accountChanged", handler: (...args: unknown[]) => void): void;
  off?(event: "connect" | "disconnect" | "accountChanged", handler: (...args: unknown[]) => void): void;
  removeListener?(
    event: "connect" | "disconnect" | "accountChanged",
    handler: (...args: unknown[]) => void,
  ): void;
};

declare global {
  interface Window {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const provider = window.phantom?.solana ?? window.solana;
  if (provider?.isPhantom) return provider;
  return null;
}

export async function connectPhantom(onlyIfTrusted = false): Promise<string> {
  const provider = getPhantomProvider();
  if (!provider) {
    throw new Error("Phantom საფულე არ არის დაყენებული ბრაუზერში.");
  }
  const res = await provider.connect(onlyIfTrusted ? { onlyIfTrusted: true } : undefined);
  const key = res?.publicKey ?? provider.publicKey;
  if (!key) {
    throw new Error("Phantom-მა საჯარო გასაღები არ დააბრუნა.");
  }
  return key.toBase58();
}

export async function disconnectPhantom(): Promise<void> {
  const provider = getPhantomProvider();
  if (!provider) return;
  await provider.disconnect();
}

/**
 * Co-signs a partially signed Solana Transaction returned by `POST /approvals/:id/build`
 * directly with `window.phantom.solana.signTransaction` and returns base64 wire bytes.
 */
export async function signApprovalTransaction(txBase64: string): Promise<string> {
  const provider = getPhantomProvider();
  if (!provider) {
    throw new Error("Phantom საფულე ვერ მოიძებნა — დააყენე Phantom (Devnet) ან გამოიყენე DEMO_OWNER.");
  }
  if (!provider.isConnected || !provider.publicKey) {
    await provider.connect();
  }
  const tx = Transaction.from(base64ToBytes(txBase64));
  const signed = await provider.signTransaction(tx);
  const raw = signed.serialize({ requireAllSignatures: false });
  return bytesToBase64(raw);
}

/**
 * Signs the AP2-style IntentMandate payload with `window.phantom.solana.signMessage`.
 */
export async function signMandateIntent(
  params: MandateParams,
): Promise<{ signature: string; owner: string }> {
  const provider = getPhantomProvider();
  if (!provider) {
    throw new Error("Phantom საფულე ვერ მოიძებნა.");
  }
  if (!provider.isConnected || !provider.publicKey) {
    await provider.connect();
  }
  if (!provider.signMessage) {
    throw new Error("Phantom-ის ეს ვერსია არ უჭერს მხარს signMessage-ს.");
  }

  const payload = `Zekari IntentMandate\n${canonicalJson(params)}`;
  const { signature, publicKey } = await provider.signMessage(new TextEncoder().encode(payload), "utf8");
  const owner = (publicKey ?? provider.publicKey)?.toBase58() ?? "";
  return { signature: bytesToBase64(signature), owner };
}

export function shortAddress(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
