# P2 (Gigi): web

You build everything the judges see: the three-column screen and the agent loop. The demo is judged here, so it has to look finished.

Spec: PLAN.md §4 B (B1–B5), D3 photos, §6 demo script, SPEC.md "Agent" and "UI".

## Files you own

- `web/**` (create it)
- `web/public/demo/` photos (D3)

Don't edit: `gateway/`, `merchants/`, `program/`. If you need a gateway endpoint changed, write it under "Blocked / needs" and tell P1.

## Tasks, in this order

- [ ] **B1** scaffold: Next.js 14 app router + Tailwind, fonts and colours from SPEC, `dev` on port 3000, `typecheck` script, `transpilePackages: ["@probo/shared"]`. `pnpm dev` at the root must start it with the rest.
- [ ] **B2 + B3** agent route `web/app/api/agent/route.ts` + `prompt.ts` (PLAN B2/B3: MCP client, manual streaming loop, `claude-sonnet-5-5`, effort `medium`, 15-call cap, local `update_plan` tool, SSE `AgentEvent`s).
  - You can test this today: `search_products`, `get_product` and `checkout` already exist on the gateway. Run `pnpm dev`, then ask the agent for a laptop.
- [ ] **B4** layout, in this order: Chat + PlanChecklist + ProductCard → ShieldFeed (`/audit/stream`, already exists) → MandateForm/Card → ApprovalModal → OrderDrawer → DemoPanel (key D).
  - Until P1 merges `/mandates` and `/approvals`, keep fake responses in `web/lib/fake.ts`, behind the same function signatures. Delete it once the real endpoints land.
- [ ] **D3** photos `damaged-laptop.jpg` and `ok-laptop.jpg` in `web/public/demo/`.
- [ ] Run the §6 demo script in the browser with `MOCK_CHAIN=true`. Fix what breaks, or report it to P1/P3.
- [ ] **B5 (P2 priority):** Phantom approval via `window.phantom.solana`, only once P1 has `POST /approvals/:id/build`.

## You provide

- The UI and agent route. Every block code shows as a readable Georgian message.

## You need

- From P1: `/mandates/*`, `/approvals/*`, `pay`, `wait_for_approval`, `track_order`.
- From P3: `/demo/*`, `/refunds`, courier events.

## Blocked / needs

(write here)
