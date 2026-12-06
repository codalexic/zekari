// TBC Checkout client (developers.tbcbank.ge), the same calls a real integration makes:
// access token → charge the owner's saved card (recurring execution) → status → cancel for refunds.
// MOCK: by default TBC_API_URL points at the mock bank in tbc-bank.ts; set it to https://api.tbcbank.ge/v1/tpay
// with real TBC_APIKEY / TBC_CLIENT_ID / TBC_CLIENT_SECRET / TBC_REC_ID to go live.
import { PORTS } from "@zekari/shared";

const GATEWAY = process.env.GATEWAY_URL || `http://localhost:${process.env.PORT || PORTS.gateway}`;
const API = (process.env.TBC_API_URL || `${GATEWAY}/mock-tbc/v1/tpay`).replace(/\/+$/, "");
const APIKEY = process.env.TBC_APIKEY || "MOCK_APIKEY";
const CLIENT_ID = process.env.TBC_CLIENT_ID || "MOCK_CLIENT";
const CLIENT_SECRET = process.env.TBC_CLIENT_SECRET || "MOCK_SECRET";
// the owner's card, saved once with saveCard: true on a normal hosted TBC payment; the agent never sees it
const REC_ID = process.env.TBC_REC_ID || "MOCK_REC_ID";
const TIMEOUT_MS = 10_000;

export type ChargeResult = { approved: true; ref: string } | { approved: false; reason: string };

export type TbcPayment = {
  payId: string;
  status: string;
  amount: number;
  confirmedAmount: number;
  returnedAmount: number;
  merchantPaymentId: string;
  resultCode: string;
};

const FINAL = new Set(["Succeeded", "Failed", "Expired", "Returned", "PartialReturned"]);
const payIds = new Map<string, string>(); // order_id → payId, for refunds

let token: { value: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const res = await fetch(`${API}/access-token`, {
    method: "POST",
    headers: { apikey: APIKEY, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`TBC access-token returned ${res.status}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
  return token.value;
}

async function tbc<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { apikey: APIKEY, authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`TBC ${method} ${path} returned ${res.status}: ${json.title ?? ""}`);
  return json as T;
}

export const getPayment = (payId: string) => tbc<TbcPayment>("GET", `/payments/${encodeURIComponent(payId)}`);

// tetri → the GEL amount TBC expects
const gel = (tetri: number) => Math.round(tetri) / 100;

export async function charge({ order_id, amount }: { order_id: string; amount: number }): Promise<ChargeResult> {
  const exec = await tbc<{ payId: string; status: string }>("POST", "/payments/execution", {
    recId: REC_ID,
    money: { amount: gel(amount), currency: "GEL" },
    merchantPaymentId: order_id,
    initiator: "merchant",
    callbackUrl: `${GATEWAY}/webhooks/tbc`,
  });
  payIds.set(order_id, exec.payId);

  // the bank may answer Processing first; poll until it settles
  let status = exec.status;
  let resultCode = "";
  for (let i = 0; !FINAL.has(status); i++) {
    if (i >= 10) return { approved: false, reason: `TBC payment ${exec.payId} still ${status}` };
    await new Promise((r) => setTimeout(r, 500));
    ({ status, resultCode } = await getPayment(exec.payId));
  }
  if (status === "Succeeded") return { approved: true, ref: exec.payId };
  if (!resultCode) ({ resultCode } = await getPayment(exec.payId));
  return { approved: false, reason: `${resultCode || status} (payId ${exec.payId})` };
}

export async function refund({ order_id }: { order_id: string }): Promise<{ ref: string }> {
  const payId = payIds.get(order_id);
  if (!payId) throw new Error(`no TBC payment for order ${order_id}`);
  await tbc("POST", `/payments/${encodeURIComponent(payId)}/cancel`, {}); // full amount
  return { ref: payId };
}
