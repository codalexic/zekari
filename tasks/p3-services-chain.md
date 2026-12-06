# P3 (Khatia): services and chain

You build everything around the money path: the merchant side, the gateway side routes, and then the Solana program. Start with the tasks that don't need P1's code.

Spec: PLAN.md §4 D1, D2, D4, A5, A7, A8, A9, then C. SPEC.md "Merchants", "Refunds", "Program".

## Files you own

- `merchants/**`
- `gateway/src/rails/tbc.ts`, `gateway/src/classifier.ts`, `gateway/src/firewall.ts`
- `gateway/src/routes/webhooks.ts` (escrow, webhooks, release timer), `routes/refunds.ts`, `routes/demo.ts`
- `program/**`, `scripts/setup-devnet.ts`
- `README.md` (the MOCK list)

Don't edit: `web/`, or P1's gateway files (`chain/`, `state.ts`, `pay.ts`, `tools.ts`, `routes/mcp.ts`, `routes/mandates.ts`, `routes/approvals.ts`). You may add one `app.use(...)` line in `gateway/src/server.ts` per router.

## Tasks, in this order

These don't need P1's code, so start here:
- [ ] **D1** merchants: keep carts after checkout; `POST /ucp/orders/:id/confirm` checks `GATEWAY_URL/escrow/:id`; courier timers (`COURIER_AUTO`) + `POST /demo/courier/:id/:event`. Until the gateway escrow route exists, test it with curl.
- [ ] **A5** `rails/tbc.ts`: `charge({ order_id, amount })`, 600 ms delay, declines once when `settings.declineNextTbc` is set. Merge it early, P1 calls it.
- [ ] **A8** Haiku classifier + async `shield()` in `firewall.ts`: cache, pre-warm, 4 s timeout, regex rules as fallback. Don't change the `shield` signature apart from returning a Promise.

These need P1's `Vault` + `state.ts` (A1/A2, first hour):
- [ ] **A7** `routes/webhooks.ts`: `GET /escrow/:order_id`, `POST /webhooks/courier` (delivered → `confirmDelivery` → refund window timer → `release`), `POST /webhooks/merchant`.
- [ ] **A9** `routes/demo.ts`: shield on/off, decline-next, reset, hijack.
- [ ] **D2** `routes/refunds.ts`: Sonnet vision verdict, auto-refund rule, manual "mark damaged".
- [ ] **D4** README: run instructions + every `// MOCK:` item.

Only after all of the above are merged (P2 priority):
- [ ] **C1–C5** `program/` (Anchor): build it in WSL or on a Mac. Then `scripts/setup-devnet.ts`.
- [ ] **C6** with P1: `gateway/src/chain/solana.ts`. The go/no-go for devnet is 2 hours before judging (PLAN §5).

## You provide

- To P1: `charge()`, courier → `/webhooks/courier`.
- To P2: `/demo/*`, `/refunds`.

## You need

- From P1: `Vault`, `state.settings`, `state.orders`, `auditHead()`.

## Blocked / needs

(write here)
