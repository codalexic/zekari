# P1 (Alex): gateway core

You build the money path: mandate → pay → approval, behind MCP. **Everyone else waits on you**, so merge small pieces early, in the order below.

Spec: PLAN.md §4 A (A1–A4, A6, A10) and SPEC.md "Gateway".

## Files you own

- `gateway/src/chain/` (`index.ts`, `mock.ts`; `solana.ts` comes later, together with P3)
- `gateway/src/state.ts`, `gateway/src/pay.ts`, `gateway/src/tools.ts`
- `gateway/src/routes/mcp.ts`, `routes/mandates.ts`, `routes/approvals.ts`
- `scripts/smoke.ts`

Don't edit: `web/`, `merchants/`, `program/`, or P3's gateway files (`rails/`, `classifier.ts`, `firewall.ts`, `routes/webhooks.ts`, `routes/refunds.ts`, `routes/demo.ts`).

## Tasks, in this order

- [ ] **A1 + A2 first, merge within ~1 hour.** This unblocks P3.
  - `chain/index.ts`: the `Vault` interface + `VaultError` (PLAN A1), and the map from program errors to block codes.
  - `chain/mock.ts`: same checks and order as the program (PLAN C2), fake `MOCK_` signatures.
  - `state.ts`: `carts`, `orders`, `approvals`, and `settings = { shield: process.env.SHIELD !== "off", declineNextTbc: false }`. P3 reads and writes `settings`.
  - Also export `auditHead()` from `audit.ts` (the last row's hash, or genesis).
- [ ] **Make `screen()` in `tools.ts` async now:** `await Promise.all(products.map(async p => shield(p)))`. Then P3 can make `shield()` async without touching your file.
- [ ] **A3** mandate routes: `POST /mandates`, `GET /mandates/current`, `GET /mandates/:id`, `POST /mandates/revoke`.
- [ ] **A4** tools: `get_mandate`; `checkout` stores the cart and refuses quarantined products; `pay` (all 8 steps in PLAN A4, Shield on/off); `wait_for_approval` (45 s long-poll, then `pending`); `track_order`.
  - The TBC branch of `pay` calls `charge()` from `gateway/src/rails/tbc.ts` (P3). If it isn't merged yet, put a one-line stub there and tell P3.
  - After funding, POST `MERCHANTS_URL/ucp/orders/:id/confirm` (5 s timeout, fire and forget).
- [ ] **A6** approvals: `GET /approvals`, `POST /approvals/:id/decision` (mock / DEMO_OWNER path). `build` is only needed for real chain, so leave it for later.
- [ ] **A10** `scripts/smoke.ts`: the whole demo through MCP + HTTP, no LLM. Add `"smoke": "tsx scripts/smoke.ts"` to the root `package.json`.
- [ ] **Later (P2 priority, with P3):** `chain/solana.ts` (PLAN C6), and `POST /approvals/:id/build` for Phantom.

## You provide (others build on these)

- To P2: MCP tools, `/mandates/*`, `/approvals/*`, and audit rows with `decision: "approval"` and the `approval_id` in `reason`.
- To P3: `Vault`, `state.settings`, `state.orders`, `auditHead()`.

## You need

- From P3: `rails/tbc.ts` `charge()`, and the courier webhooks that set orders to shipped/delivered.

## Blocked / needs

(write here)
