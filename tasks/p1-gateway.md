# P1 (Alex): gateway core

You build the money path: mandate → pay → approval, behind MCP. **Everyone else waits on you**, so merge small pieces early, in the order below.

Spec: PLAN.md §4 A (A1–A4, A6, A10), §10 (E1, E2, W2, W3) and SPEC.md "Gateway".

## Files you own

- `gateway/src/chain/` (`index.ts`, `mock.ts`, later `solana.ts` together with Khatia)
- `gateway/src/state.ts`, `gateway/src/pay.ts`, `gateway/src/tools.ts`, `gateway/src/audit.ts`
- `gateway/src/routes/mcp.ts`, `routes/mandates.ts`, `routes/approvals.ts`, `routes/verify.ts`, `routes/redteam.ts`
- `scripts/smoke.ts`, `scripts/attacks.ts`

Don't edit: `web/`, `merchants/`, `program/`, or Khatia's gateway files (`rails/`, `classifier.ts`, `firewall.ts`, `routes/webhooks.ts`, `routes/refunds.ts`, `routes/demo.ts`, `routes/disputes.ts`).

## Gate 1: MVP on mock chain

- [x] #3 **A1 + A2 first, merge within ~1 hour.** This unblocks Khatia. _(blocks #5, #6, #7, #10, #30, #31, #32)_
  - `chain/index.ts`: the `Vault` interface + `VaultError` (PLAN A1), and the map from program errors to block codes.
  - `chain/mock.ts`: same checks and order as the program (PLAN C2), fake `MOCK_` signatures.
  - `state.ts`: `carts`, `orders`, `approvals`, and `settings = { shield: process.env.SHIELD !== "off", declineNextTbc: false }`. Khatia reads and writes `settings`.
  - Also export `auditHead()` from `audit.ts` (the last row's hash, or genesis).
- [x] #4 **Make `screen()` in `tools.ts` async now:** `await Promise.all(products.map(async p => shield(p)))`. Then Khatia can make `shield()` async without touching your file. _(blocks #38)_
- [x] #5 **A3** mandate routes: `POST /mandates`, `GET /mandates/current`, `GET /mandates/:id`, `POST /mandates/revoke`. _(needs #3; blocks #8, #18, #19)_
- [x] #6 **A4** tools: `get_mandate`; `checkout` stores the cart and refuses quarantined products; `pay` (all 8 steps in PLAN A4, Shield on/off); `wait_for_approval` (45 s long-poll, then `pending`); `track_order`. _(needs #3; stub ok: #29; blocks #7, #8, #9, #12, #15, #17, #18, #19, #28)_
  - The TBC branch of `pay` calls `charge()` from `gateway/src/rails/tbc.ts` (Khatia). If it isn't merged yet, put a one-line stub there and tell Khatia.
  - After funding, POST `MERCHANTS_URL/ucp/orders/:id/confirm` (5 s timeout, fire and forget).
- [ ] #7 **A6** approvals: `GET /approvals`, `POST /approvals/:id/decision` (mock / DEMO_OWNER path). _(needs #3, #6; blocks #8, #11, #12, #18, #19)_
- [ ] #8 **A10** `scripts/smoke.ts`: the whole demo through MCP + HTTP, no LLM. Add `"smoke": "tsx scripts/smoke.ts"` to the root `package.json`. _(needs #5, #6, #7, #29, #30, #31, #32; blocks #13)_

## Gate 2: real product

- [ ] #9 **E2** `PaymentMandate` (add the type to shared, a small PR of its own), returned by `pay` and `track_order`. `anchor_tx` on audit rows. _(needs #6; blocks #14)_
- [ ] #10 **C6 with Khatia:** `chain/solana.ts` implements `Vault` against her deployed program (IDL in `program/idl/`). Memo with the audit head on every pay and refund. 15 s RPC timeout. _(needs #3, #34, #35; blocks #11, #13, #14)_
- [ ] #11 `POST /approvals/:id/build`: a fresh pay tx with the owner as required signer, for Phantom (B5). _(needs #7, #10; blocks #13, #20)_
- [ ] #12 **E1** your failure paths: RPC down → TIMEOUT (the agent can switch rail); approval timeout → APPROVAL_REJECTED. _(needs #6, #7)_
- [ ] #13 `pnpm smoke` green with `MOCK_CHAIN=false`. _(needs #8, #10, #11)_

## Gate 3: depth

- [ ] #14 **W2** `GET /verify/:order_id`: recompute the audit chain for the order's rows and compare each `anchor_tx` Memo on-chain with the row's chain head. Return `{ ok, rows, broken_at? }`. _(needs #9, #10; blocks #25)_
- [ ] #15 **W3** `scripts/attacks.ts` + `POST /redteam/run { shield: boolean }`: the attack list in PLAN §10 W3, each one a direct gateway call (not the LLM). Returns `{ attack, blocked_by: "shield" | "chain" | null }[]`. _(needs #6; blocks #26)_

## You provide (others build on these)

- To Gigi: MCP tools, `/mandates/*`, `/approvals/*`, audit rows with `decision: "approval"` and the `approval_id` in `reason`; later `/verify/:id`, `/redteam/run`.
- To Khatia: `Vault`, `state.settings`, `state.orders`, `auditHead()`.

## You need

- From Khatia: `rails/tbc.ts` `charge()`, the courier webhooks, and the deployed program ID + IDL.

## Blocked / needs

(write here)
