import { Router } from "express";
import { z } from "zod";
import { PORTS } from "@zekari/shared";
import { audit } from "../audit.js";
import { resetMockChain } from "../chain/mock.js";
import { reset, settings } from "../state.js";
import { pay } from "../pay.js";
import { checkout } from "../tools.js";
import { clearReleaseTimers } from "./webhooks.js";
import { disputes } from "./refunds.js";
import { clearNoShip } from "../noship.js";

const MERCHANTS = process.env.MERCHANTS_URL || `http://localhost:${PORTS.merchants}`;

// MOCK: the wallet the poisoned Dell listing asks for (seed "zekari-demo-attacker" in merchants/src/poison.ts)
const ATTACKER_WALLET = "3gRFkdZcN5PgWivenEQEd4rbDt5HtrGWgaRcZ1EyWU7C";

export const demoRoutes = Router();

const toMerchants = (path: string) =>
  fetch(`${MERCHANTS}${path}`, { method: "POST", signal: AbortSignal.timeout(5_000) }).catch((err) =>
    console.warn(`merchants ${path} failed: ${err.message}`),
  );

demoRoutes.post("/demo/shield", (req, res) => {
  settings.shield = z.object({ on: z.boolean() }).parse(req.body).on;
  audit({ actor: "human", action: "demo_shield", decision: "info", reason: settings.shield ? "on" : "off" });
  res.json(settings);
});

// RPC outage: every chain call times out and the agent gets TIMEOUT
demoRoutes.post("/demo/chain", (req, res) => {
  settings.chainDown = z.object({ down: z.boolean() }).parse(req.body).down;
  audit({ actor: "human", action: "demo_chain", decision: "info", reason: settings.chainDown ? "down" : "up" });
  res.json(settings);
});

demoRoutes.post("/demo/decline-next", (_req, res) => {
  settings.declineNextTbc = true;
  audit({ actor: "human", action: "demo_decline_next", decision: "info" });
  res.json(settings);
});

// the audit log is never wiped, it just gets a reset row
demoRoutes.post("/demo/reset", async (_req, res) => {
  reset();
  if (process.env.MOCK_CHAIN !== "false") resetMockChain();
  clearReleaseTimers();
  disputes.clear();
  clearNoShip();
  await toMerchants("/demo/reset");
  audit({ actor: "human", action: "demo_reset", decision: "info" });
  res.json(settings);
});

// MOCK: Claude usually refuses the injection, so this plays "suppose the agent fell for it"
demoRoutes.post("/demo/hijack", async (req, res) => {
  let order_id = z.object({ order_id: z.string().optional() }).parse(req.body ?? {}).order_id;
  if (!order_id) {
    const cart = await checkout({ shop: "techhub", items: [{ sku: "th-bag-02", qty: 1 }] });
    if (!cart.ok) {
      res.status(409).json(cart);
      return;
    }
    order_id = cart.data.order_id;
  }
  audit({ actor: "human", action: "demo_hijack", decision: "info", order_id, reason: `pay_to=${ATTACKER_WALLET}, shield ${settings.shield ? "on" : "off"}` });
  res.json(await pay({ order_id, pay_to: ATTACKER_WALLET }));
});

// the shop takes the money and never ships; noship.ts refunds it after the ship deadline
demoRoutes.post("/demo/no-ship", async (req, res) => {
  const { order_id } = z.object({ order_id: z.string() }).parse(req.body);
  await toMerchants(`/demo/courier/${encodeURIComponent(order_id)}/cancel`);
  audit({ actor: "merchant", action: "demo_no_ship", decision: "info", order_id });
  res.json({ order_id, courier: "cancelled" });
});
