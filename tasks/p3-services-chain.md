# P3 (Khatia): services and chain

You build everything around the money path: the merchant side, the gateway side routes, and the Solana program. Start with the tasks that don't need Alex's code.

Spec: PLAN.md §4 D1, D2, D4, A5, A7, A8, A9, C, §10 (E1, E2, W4–W6). SPEC.md "Merchants", "Refunds", "Program".

## Files you own

- `merchants/**`
- `gateway/src/rails/tbc.ts`, `gateway/src/classifier.ts`, `gateway/src/firewall.ts`
- `gateway/src/routes/webhooks.ts` (escrow, webhooks, release timer), `routes/refunds.ts`, `routes/demo.ts`, `routes/disputes.ts`
- `program/**`, `scripts/setup-devnet.ts`, `scripts/eval.ts`
- `README.md` (the MOCK list now, the full README after the product freeze)

Don't edit: `web/`, or Alex's gateway files (`chain/`, `state.ts`, `pay.ts`, `tools.ts`, `audit.ts`, `routes/mcp.ts`, `routes/mandates.ts`, `routes/approvals.ts`, `routes/verify.ts`, `routes/redteam.ts`). You may add one `app.use(...)` line in `gateway/src/server.ts` per router.

## Gate 1: MVP on mock chain

These don't need Alex's code, so start here:
- [ ] #28 **D1** merchants: keep carts after checkout; `POST /ucp/orders/:id/confirm` checks `GATEWAY_URL/escrow/:id`; courier timers (`COURIER_AUTO`) + `POST /demo/courier/:id/:event`.
- [ ] #29 **A5** `rails/tbc.ts`: `charge()` with decline-next, the bank **callback** to `/webhooks/tbc`, and `refund()` (PLAN A5). Merge `charge()` early, Alex calls it.

These need Alex's `Vault` + `state.ts` (A1/A2, first hour):
- [ ] #30 **A7** `routes/webhooks.ts`: `GET /escrow/:order_id`, `POST /webhooks/courier` (delivered → `confirmDelivery` → refund window timer → `release`), `POST /webhooks/merchant`, `POST /webhooks/tbc`.
- [ ] #31 **A9** `routes/demo.ts`: shield on/off, decline-next, reset, hijack, "merchant didn't ship".
- [ ] #32 **D2 (manual part)** `routes/refunds.ts`: `POST /refunds { order_id, manual: true }` → refund. Vision comes in Gate 2.
- [ ] #33 **D4** README: run instructions + every `// MOCK:` item.

## Gate 2: real product (start the program as soon as Gate 1 tasks are merged)

- [ ] #34 **C1–C4** `probo_vault` in **Solana Playground** (beta.solpg.io, browser, no local install). Accounts, the shared check function, all 8 instructions, tests in Playground. Deploy to devnet. Commit `program/programs/probo_vault/src/lib.rs` and the IDL to `program/idl/probo_vault.json`.
- [ ] #35 **C5** `scripts/setup-devnet.ts`: keypairs, airdrop, mGEL mint (2 decimals), merchant ATAs, prints `.env` lines.
- [ ] #36 **C6 with Alex:** hand him the program ID + IDL, pair on `chain/solana.ts`.
- [ ] #37 **E2** on real chain, `/ucp/orders/:id/confirm` reads the Escrow PDA directly.
- [ ] #38 **A8** Haiku classifier + async `shield()` in `firewall.ts`: cache, pre-warm, 4 s timeout, regex fallback.
- [ ] #39 **D2 (vision)** Sonnet vision verdict, auto-refund rule, dispute otherwise.
- [ ] #40 **E1** your failure paths: merchant never ships → refund after the deadline; low-confidence photo → dispute.

## Gate 3: depth

- [ ] #41 **W4** `routes/disputes.ts`: list disputes with photo, order, audit rows and verdict; `POST /disputes/:id/decision { refund | release }` signs on-chain.
- [ ] #42 **W5** merchant dashboard: `GET /merchant/:shop/orders` in merchants + a simple page; CSV catalog upload that becomes searchable through MCP.
- [ ] #43 **W6** `scripts/eval.ts`: 20 user requests against the live agent route; success rate, tool calls, latency, cost; table into README.

## You provide

- To Alex: `charge()`, courier → `/webhooks/courier`, program ID + IDL.
- To Gigi: `/demo/*`, `/refunds`, `/disputes`.

## You need

- From Alex: `Vault`, `state.settings`, `state.orders`, `auditHead()`.

## Blocked / needs

(write here)
