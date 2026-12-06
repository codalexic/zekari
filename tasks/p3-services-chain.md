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
- [x] #28 **D1** merchants: keep carts after checkout; `POST /ucp/orders/:id/confirm` checks `GATEWAY_URL/escrow/:id`; courier timers (`COURIER_AUTO`) + `POST /demo/courier/:id/:event`. _(stub ok: #6, #30; blocks #19, #37, #42)_
- [x] #29 **A5** `rails/tbc.ts`: `charge()` with decline-next, the bank **callback** to `/webhooks/tbc`, and `refund()` (PLAN A5). Merge `charge()` early, Alex calls it. _(blocks #6, #8, #19)_

These need Alex's `Vault` + `state.ts` (A1/A2, first hour):
- [x] #30 **A7** `routes/webhooks.ts`: `GET /escrow/:order_id`, `POST /webhooks/courier` (delivered → `confirmDelivery` → refund window timer → `release`), `POST /webhooks/merchant`, `POST /webhooks/tbc`. _(needs #3; blocks #8, #18, #19, #28, #32, #40)_
- [x] #31 **A9** `routes/demo.ts`: shield on/off, decline-next, reset, hijack, "merchant didn't ship". _(needs #3; blocks #8, #18, #19)_
- [x] #32 **D2 (manual part)** `routes/refunds.ts`: `POST /refunds { order_id, manual: true }` → refund. Vision comes in Gate 2. _(needs #3, #30; blocks #8, #19, #21, #39)_
- [x] #33 **D4** README: run instructions + every `// MOCK:` item. _(no deps)_

## Gate 2: real product (start the program as soon as Gate 1 tasks are merged)

- [x] #34 **C1–C4** `zekari_vault` in **Solana Playground** (beta.solpg.io, browser, no local install). Accounts, the shared check function, all 8 instructions, tests in Playground. Deploy to devnet. Commit `program/programs/zekari_vault/src/lib.rs` and the IDL to `program/idl/zekari_vault.json`. _(blocks #10, #35, #36, #37)_
- [x] #35 **C5** `scripts/setup-devnet.ts`: keypairs, airdrop, mGEL mint (2 decimals), merchant ATAs, prints `.env` lines. _(needs #34; blocks #10, #36)_
- [ ] #36 **C6 with Alex:** hand him the program ID + IDL, pair on `chain/solana.ts`. _(needs #34, #35)_
- [ ] #37 **E2** on real chain, `/ucp/orders/:id/confirm` reads the Escrow PDA directly. _(needs #28, #34)_
- [x] #38 **A8** Haiku classifier + async `shield()` in `firewall.ts`: cache, pre-warm, 4 s timeout, regex fallback. _(needs #4)_
- [ ] #39 **D2 (vision)** Sonnet vision verdict, auto-refund rule, dispute otherwise. _(needs #32; blocks #21, #40, #41)_
- [ ] #40 **E1** your failure paths: merchant never ships → refund after the deadline; low-confidence photo → dispute. _(needs #30, #39)_

## Gate 3: depth

- [ ] #41 **W4** `routes/disputes.ts`: list disputes with photo, order, audit rows and verdict; `POST /disputes/:id/decision { refund | release }` signs on-chain. _(needs #39; blocks #27)_
- [ ] #42 **W5** merchant dashboard: `GET /merchant/:shop/orders` in merchants + a simple page; CSV catalog upload that becomes searchable through MCP. _(needs #28)_
- [ ] #43 **W6** `scripts/eval.ts`: 20 user requests against the live agent route; success rate, tool calls, latency, cost; table into README. _(needs #17)_

## You provide

- To Alex: `charge()`, courier → `/webhooks/courier`, program ID + IDL.
- To Gigi: `/demo/*`, `/refunds`, `/disputes`.

## You need

- From Alex: `Vault`, `state.settings`, `state.orders`, `auditHead()`.

## Blocked / needs

(write here)
