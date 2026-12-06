# P2 (Gigi): web

You build everything the judges see: the three-column screen and the agent loop. The product is judged here, so it has to look finished: real empty, loading and error states, no half-built screens.

Spec: PLAN.md §4 B (B1–B5), D3 photos, §6 demo script, §10 (E1, W1–W4), SPEC.md "Agent" and "UI".

## Files you own

- `web/**` (create it)
- `web/public/demo/` photos (D3)

Don't edit: `gateway/`, `merchants/`, `program/`. If you need a gateway endpoint changed, write it under "Blocked / needs" and tell Alex or Khatia.

## Gate 1: MVP on mock chain

- [x] #16 **B1** scaffold: Next.js 14 app router + Tailwind, fonts and colours from SPEC, `dev` on port 3000, `typecheck` script, `transpilePackages: ["@zekari/shared"]`. `pnpm dev` at the root must start it with the rest. _(blocks #17, #18)_
- [x] #17 **B2 + B3** agent route `web/app/api/agent/route.ts` + `prompt.ts` (PLAN B2/B3: MCP client, manual streaming loop, `claude-sonnet-5-5`, effort `medium`, 15-call cap, local `update_plan` tool, SSE `AgentEvent`s). No scripted replies: the agent has to survive a judge changing the request live. _(needs #16; stub ok: #6; blocks #19, #22, #43)_
  - You can test this today: `search_products`, `get_product` and `checkout` already exist on the gateway.
- [x] #18 **B4** layout, in this order: Chat + PlanChecklist + ProductCard → ShieldFeed (`/audit/stream`, already exists) → MandateForm/Card → ApprovalModal → OrderDrawer → DemoPanel (key D). _(needs #16; stub ok: #5, #6, #7, #30, #31; blocks #19, #21, #22, #23, #24)_
  - Until Alex merges `/mandates` and `/approvals`, keep fake responses in `web/lib/fake.ts`, behind the same function signatures. Delete it once the real endpoints land.
- [ ] #19 Run the §6 demo script in the browser. Fix what breaks, or report it. _(needs #5, #6, #7, #17, #18, #28, #29, #30, #31, #32)_

## Gate 2: real product

- [x] #20 **B5** Phantom co-sign: `window.phantom.solana`, `POST /approvals/:id/build` → sign → `decision`. Mandate creation signed with Phantom too. Explorer links for real tx sigs. _(needs #11)_
- [x] #21 **D3** photos `damaged-laptop.jpg` and `ok-laptop.jpg` in `web/public/demo/`; photo upload in the OrderDrawer → `/refunds` → verdict shown. _(needs #18; stub ok: #32, #39)_
- [x] #22 **E1** your failure paths: LLM timeout / refusal ends cleanly with a Georgian message; every block code has a readable Georgian explanation; every panel has empty, loading and error states. _(needs #17, #18)_
- [x] #23 Top bar from SPEC: logo, Devnet badge, rail indicator, Phantom connect. _(needs #18)_

## Gate 3: depth

- [x] #24 **W1** Georgian-first UI: every string in `web/lib/strings.ts`, English toggle. _(needs #18)_
- [x] #25 **W2** Verify page (`/verify`): order id → `GET /verify/:order_id` → "Verified" or the tampered row. _(needs #14)_ (done by Alex)
- [x] #26 **W3** Red-team arena page (`/redteam`): run `POST /redteam/run` with Shield on and off; scoreboard. _(needs #15)_ (done by Alex)
- [x] #27 **W4** Dispute center page (`/disputes`) on Khatia's API. _(needs #41)_ (done by Alex)

## You provide

- The UI and agent route. Every block code shows as a readable Georgian message.

## You need

- From Alex: `/mandates/*`, `/approvals/*`, `pay`, `wait_for_approval`, `track_order`; later `/verify`, `/redteam`.
- From Khatia: `/demo/*`, `/refunds`, courier events, `/disputes`.

## Blocked / needs

(write here)
