# P2 (Gigi): web

You build everything the judges see: the three-column screen and the agent loop. The product is judged here, so it has to look finished: real empty, loading and error states, no half-built screens.

Spec: PLAN.md §4 B (B1–B5), D3 photos, §6 demo script, §10 (E1, W1–W4), SPEC.md "Agent" and "UI".

## Files you own

- `web/**` (create it)
- `web/public/demo/` photos (D3)

Don't edit: `gateway/`, `merchants/`, `program/`. If you need a gateway endpoint changed, write it under "Blocked / needs" and tell Alex or Khatia.

## Gate 1: MVP on mock chain

- [ ] **B1** scaffold: Next.js 14 app router + Tailwind, fonts and colours from SPEC, `dev` on port 3000, `typecheck` script, `transpilePackages: ["@probo/shared"]`. `pnpm dev` at the root must start it with the rest.
- [ ] **B2 + B3** agent route `web/app/api/agent/route.ts` + `prompt.ts` (PLAN B2/B3: MCP client, manual streaming loop, `claude-sonnet-5-5`, effort `medium`, 15-call cap, local `update_plan` tool, SSE `AgentEvent`s). No scripted replies: the agent has to survive a judge changing the request live.
  - You can test this today: `search_products`, `get_product` and `checkout` already exist on the gateway.
- [ ] **B4** layout, in this order: Chat + PlanChecklist + ProductCard → ShieldFeed (`/audit/stream`, already exists) → MandateForm/Card → ApprovalModal → OrderDrawer → DemoPanel (key D).
  - Until Alex merges `/mandates` and `/approvals`, keep fake responses in `web/lib/fake.ts`, behind the same function signatures. Delete it once the real endpoints land.
- [ ] Run the §6 demo script in the browser. Fix what breaks, or report it.

## Gate 2: real product

- [ ] **B5** Phantom co-sign: `window.phantom.solana`, `POST /approvals/:id/build` → sign → `decision`. Mandate creation signed with Phantom too. Explorer links for real tx sigs.
- [ ] **D3** photos `damaged-laptop.jpg` and `ok-laptop.jpg` in `web/public/demo/`; photo upload in the OrderDrawer → `/refunds` → verdict shown.
- [ ] **E1** your failure paths: LLM timeout / refusal ends cleanly with a Georgian message; every block code has a readable Georgian explanation; every panel has empty, loading and error states.
- [ ] Top bar from SPEC: logo, Devnet badge, rail indicator, Phantom connect.

## Gate 3: depth

- [ ] **W1** Georgian-first UI: every string in `web/lib/strings.ts`, English toggle.
- [ ] **W2** Verify page (`/verify`): order id → `GET /verify/:order_id` → "Verified" or the tampered row.
- [ ] **W3** Red-team arena page (`/redteam`): run `POST /redteam/run` with Shield on and off; scoreboard.
- [ ] **W4** Dispute center page (`/disputes`) on Khatia's API.

## You provide

- The UI and agent route. Every block code shows as a readable Georgian message.

## You need

- From Alex: `/mandates/*`, `/approvals/*`, `pay`, `wait_for_approval`, `track_order`; later `/verify`, `/redteam`.
- From Khatia: `/demo/*`, `/refunds`, courier events, `/disputes`.

## Blocked / needs

(write here)
