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

export function shortAddress(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
