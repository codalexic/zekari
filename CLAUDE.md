# Probo

Hackathon project: a Georgian shopping agent whose spending is capped by a Solana program, sitting behind an MCP firewall. Read SPEC.md before anything big.

## Layout

- `packages/shared`: types, zod schemas, block codes, category bits. Import from `@probo/shared`, don't redefine things.
- `gateway/` (4000): Probo Shield. MCP server, mandate checks, signer, audit log, TBC mock.
- `merchants/` (4100): the two shops. UCP REST, 402 checkout, courier timer.
- `web/` (3000): Next.js UI, agent loop, refunds.
- `program/`: probo_vault, Anchor, built and deployed in Solana Playground (browser), source + IDL committed here.

## Rules

- Money is integer tetri (1 ₾ = 100). IDs are u64 as decimal strings.
- Devnet and the mock mGEL token only. No real keys, no real money.
- The agent only talks to the gateway. Keys stay away from the model.
- `MOCK_CHAIN=true` has to keep the whole demo working without devnet.
- Anything faked gets a `// MOCK:` comment and a line in the README.
- Every external call has a timeout. Every gateway decision gets an audit row.
- Working code first. No abstractions we don't need today.

## Commands

- `pnpm i`
- `pnpm dev` starts everything
- `pnpm typecheck`

## Team (3 people, 3 agents)

| Who | Person | Owns | Task file |
|---|---|---|---|
| P1 | Alex | gateway core: chain/vault, state, mandates, pay, approvals, MCP tools, smoke test | `tasks/p1-gateway.md` |
| P2 | Gigi | `web/`: UI, agent loop, demo assets | `tasks/p2-web.md` |
| P3 | Khatia | merchants, gateway side routes (TBC, webhooks, classifier, refunds, demo), then `program/` | `tasks/p3-services-chain.md` |

**Know who you work for.** `CLAUDE.local.md` (gitignored) says who you work for, e.g. `I am P2 (Gigi)`. If it's missing, ask the human before doing anything.

### Start of every session

1. `git fetch origin && git status`. Work on your own branch, rebased on `origin/main`.
2. Read your task file, then the PLAN.md sections it points to. Skim the other two task files and `gh pr list` to see where the team is.
3. Take the first unchecked task in your file. Don't start a task that belongs to someone else; if you're blocked, write it under "Blocked / needs" in your task file and tell the human.

### Git and GitHub

- `main` must always work: `pnpm typecheck` passes and `pnpm dev` starts. Once `scripts/smoke.ts` exists, it passes too.
- One branch per task: `p1/pay-tool`, `p2/chat-ui`, `p3/courier`. Keep branches short (one task, an hour or two at most).
- Before pushing: `git fetch && git rebase origin/main`, then `pnpm typecheck`. Fix conflicts by keeping both sides' intent, then re-run typecheck.
- Push and open a PR with `gh pr create`. Title in commit style. Body: which task (e.g. `A4 pay`), what changed, how you tested it.
- **Agents never merge.** The human glances at it and runs `gh pr merge --squash --delete-branch`. After any merge, everyone rebases.
- Commit messages: short, lowercase, like the history (`add pay tool with mandate checks`).
- Never force-push `main`. Never commit `.env`, keypairs or API keys.

### Ownership, so we don't collide

- Only edit files your task file lists as yours. Need a change in someone else's file? Ask the human, or make it a tiny separate PR and say so in the body.
- `packages/shared` is frozen. Additions only, in a small PR of their own, announced to the team. Never rename or remove anything.
- `gateway/src/server.ts` is shared: only add one `app.use(...)` line for your router. Expect trivial rebase conflicts there.
- Tick boxes only in your own task file and commit that with the work. Then the status in git is always true.

### Definition of done for a task

Code runs with `MOCK_CHAIN=true`, every gateway decision writes an audit row, every external call has a timeout, fakes have `// MOCK:` plus a README line, typecheck is green, the PR is open, and the box is ticked.
