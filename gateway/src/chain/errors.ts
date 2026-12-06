import type { ProgramError, Shop } from "@zekari/shared";

export class VaultError extends Error {
  constructor(
    public code: ProgramError,
    msg?: string,
  ) {
    super(msg ?? code);
  }
}

// MOCK: the demo shop keys, same defaults as cart.ts; set <SHOP>_PUBKEY when the shops use real keys
export const SHOP_KEYS: Record<Shop, string> = {
  techhub: process.env.TECHHUB_PUBKEY || "HUhLeWekvnx4MxZaCLMdxtUN5i3TcA8AwXqprcBjQ3Wq",
  saxli: process.env.SAXLI_PUBKEY || "F1W4FR1Zzcq8e7fjC442rhvUQ5pxUfvTVVswSrxUxMgM",
};

// demo refund window, same as the program's REFUND_WINDOW
export const REFUND_WINDOW_S = 120;
// paid but never shipped: the arbiter can refund after this, same as the program's SHIP_DEADLINE
export const SHIP_DEADLINE_S = 600;

