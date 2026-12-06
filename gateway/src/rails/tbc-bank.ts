// MOCK: a stand-in for TBC Checkout (developers.tbcbank.ge), same paths, fields, statuses and callback.
// TBC has no separate sandbox host (tests run on production with real money up to 100 GEL) and needs a
// registered merchant, so the gateway talks to this instead. Point TBC_API_URL at https://api.tbcbank.ge to switch.
import express, { Router } from "express";
import { randomBytes } from "node:crypto";
import { settings } from "../state.js";

type Status = "Created" | "Processing" | "Succeeded" | "Failed" | "Returned" | "PartialReturned";

type Payment = {
  payId: string;
  status: Status;
  currency: "GEL";
  amount: number; // GEL, like TBC (not tetri)
  confirmedAmount: number;
  returnedAmount: number;
  merchantPaymentId: string;
  resultCode: string;
  transactionId: string;
  RNN: string;
  paymentMethod: number; // 5 = card
  recurringCard: { recId: string; cardMask: string; expiryDate: string };
  callbackUrl?: string;
};

const payments = new Map<string, Payment>();
const tokens = new Set<string>();
const hex = (n: number) => randomBytes(n).toString("hex");

export function resetTbcBank() {
  payments.clear();
}

// TBC posts only the payment id when a payment reaches a final state; the merchant then GETs the status
function notify(p: Payment) {
  if (!p.callbackUrl) return;
  setTimeout(() => {
    fetch(p.callbackUrl!, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ PaymentId: p.payId }),
      signal: AbortSignal.timeout(5_000),
    }).catch((err) => console.warn(`tbc callback failed: ${err.message}`));
  }, 300);
}

const view = ({ callbackUrl: _c, ...p }: Payment) => ({ ...p, links: [] as unknown[], httpStatusCode: 200 });

export const tbcBankRoutes = Router();
const bank = Router();
tbcBankRoutes.use("/mock-tbc/v1/tpay", bank);

bank.use((req, res, next) => {
  if (!req.header("apikey")) {
    res.status(401).json({ title: "apikey header is missing", status: 401 });
    return;
  }
  if (req.path !== "/access-token" && !tokens.has((req.header("authorization") ?? "").replace(/^Bearer /, ""))) {
    res.status(401).json({ title: "invalid or expired access token", status: 401 });
    return;
  }
  next();
});

// POST /v1/tpay/access-token  (form: client_id, client_secret)
bank.post("/access-token", express.urlencoded({ extended: false }), (req, res) => {
  if (!req.body?.client_id || !req.body?.client_secret) {
    res.status(400).json({ title: "invalid client_id or client_secret", status: 400 });
    return;
  }
  const access_token = hex(24);
  tokens.add(access_token);
  res.json({ access_token, token_type: "Bearer", expires_in: 86400 });
});

// POST /v1/tpay/payments/execution  (charge a saved card: recId + money, merchant-initiated)
bank.post("/payments/execution", (req, res) => {
  const { recId, money, merchantPaymentId, callbackUrl } = req.body ?? {};
  if (!recId || typeof money?.amount !== "number" || money?.currency !== "GEL") {
    res.status(400).json({ title: "recId and money { amount, currency: GEL } are required", status: 400 });
    return;
  }
  const declined = settings.declineNextTbc;
  settings.declineNextTbc = false; // one decline per click on the demo panel
  const p: Payment = {
    payId: `${hex(6)}-mock`,
    status: declined ? "Failed" : "Succeeded",
    currency: "GEL",
    amount: money.amount,
    confirmedAmount: declined ? 0 : money.amount,
    returnedAmount: 0,
    merchantPaymentId: String(merchantPaymentId ?? ""),
    resultCode: declined ? "decline_not_sufficient_funds" : "approved",
    transactionId: hex(8),
    RNN: String(Date.now()).slice(-12),
    paymentMethod: 5,
    recurringCard: { recId, cardMask: "4111********1111", expiryDate: "1228" },
    callbackUrl,
  };
  payments.set(p.payId, p);
  notify(p);
  res.json({ payId: p.payId, status: p.status, recurringCard: p.recurringCard, httpStatusCode: 200 });
});

// GET /v1/tpay/payments/{payId}
bank.get("/payments/:payId", (req, res) => {
  const p = payments.get(req.params.payId);
  if (!p) {
    res.status(404).json({ title: "payment not found", status: 404 });
    return;
  }
  res.json(view(p));
});

// POST /v1/tpay/payments/{payId}/cancel  (refund; amount optional, full by default)
bank.post("/payments/:payId/cancel", (req, res) => {
  const p = payments.get(req.params.payId);
  if (!p || p.status !== "Succeeded") {
    res.status(p ? 409 : 404).json({ title: p ? `payment is ${p.status}` : "payment not found", status: p ? 409 : 404 });
    return;
  }
  const amount = typeof req.body?.amount === "number" ? req.body.amount : p.confirmedAmount;
  if (amount > p.confirmedAmount - p.returnedAmount) {
    res.status(400).json({ title: "amount exceeds the transaction", status: 400 });
    return;
  }
  p.returnedAmount += amount;
  p.status = p.returnedAmount >= p.confirmedAmount ? "Returned" : "PartialReturned";
  res.json({ httpStatusCode: 200 });
});
