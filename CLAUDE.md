# Zekari

Hackathon project: a Georgian shopping agent whose spending is capped by a Solana program, sitting behind an MCP firewall. Read SPEC.md before anything big.

## Layout

- `packages/shared`: types, zod schemas, block codes, category bits. Import from `@zekari/shared`, don't redefine things.
- `gateway/` (4000): Zekari Shield. MCP server, mandate checks, signer, audit log, TBC mock.
- `merchants/` (4100): the two shops. UCP REST, 402 checkout, courier timer.
- `web/` (3000): Next.js UI, agent loop, refunds.
- `program/`: zekari_vault, Anchor, built and deployed in Solana Playground (browser), source + IDL committed here.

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

### Where progress lives

- **Every task is a GitHub issue**, labelled with its owner (`alex`, `gigi`, `khatia`) and in a milestone per gate (`Gate 1: MVP on mock chain`, `Gate 2: real product`, `Gate 3: depth`). The milestone page shows each gate's % done.
- The same task is a line `- [ ] #N …` in the owner's task file, with the detail. The issue is closed by the PR that does it (`Closes #N`), and the box is ticked in that same PR.
- Asking a teammate for something = an issue labelled `needs` + **their** name, saying exactly what you need and why. Note it under "Blocked / needs" in your task file.

### The loop (when the human says "start" / "დაიწყე", run this until the human stops you)

1. **Sync:** `git checkout main && git pull`, then `pnpm i` if `pnpm-lock.yaml` changed.
2. **Look around (1 minute):** `gh issue list --label needs --label <you> --state open` (requests for you, these come first), `gh issue list --milestone "<current gate>" --state open`, `gh pr list`. Your current gate is the lowest gate that still has your open issues.
3. **Pick:** the first unchecked `#N` line in your task file whose issue is open, unless a `needs` issue for you is open (do that first).
   - **Check its prerequisites first.** Each task line ends with `_(needs #A, #B; stub ok: #C; blocks …)_`, and the issue has a "Dependencies" section. For every `needs` issue run `gh issue view <A> --json state,title,labels`. Closed = merged, fine. `stub ok` issues never block you: stub them on your side.
   - **If a `needs` issue is still open, don't start this task.** Tell your human, in Georgian, who has to finish what, for example:
     > ამ დავალებას (#30 webhooks) ჯერ ვერ დავიწყებ: Alex-მა ჯერ #3 (vault + state) უნდა დაასრულოს და დაამერჯოს. უთხარი, რომ ჯერ ეს გააკეთოს და მერე დავიწყებ.

     The owner is the issue's label (`alex` = Alex, `gigi` = Gigi, `khatia` = Khatia). Also comment on the blocking issue: `<you>'s #30 is waiting for this`, so its owner sees it on GitHub.
   - Then take the next task in your file whose `needs` are all closed. If none is free, say so to your human and wait.
   - Once you start a task, comment on its issue: `started by <you>'s agent`.
4. **Branch:** `git checkout -b <you>/<N>-<short-name>` (e.g. `alex/6-pay-tool`).
5. **Build** only inside your own files (task file "Files you own"). If you need something from a teammate that isn't merged yet, put a small stub on your side, open a `needs` issue for them, and keep going.
6. **Check:** `pnpm typecheck`; run what you built (`pnpm dev`, curl it, `pnpm smoke` once it exists). Tick the box in your task file.
7. **Ship:** commit (short, lowercase, like the history), `git fetch && git rebase origin/main`, `pnpm typecheck` again, `git push -u origin HEAD`, then `gh pr create` with title in commit style and body: `Closes #N`, what changed, how you tested it.
8. **Merge:** wait for CI (`gh pr checks --watch`). Green → `gh pr merge --squash --delete-branch`. Red → fix and push again.
   - **Don't merge yourself, ask your human**, if the PR changes `packages/shared`, root config (`package.json`, `pnpm-workspace.yaml`, `.github/`, `CLAUDE.md`, `PLAN.md`), or another owner's files.
9. **Unblock others:** if your merged issue appears under `blocks` for a teammate, tell your human in one line (e.g. "#3 merged, Khatia can start #30–#32") so they can pass it on.
10. Go back to 1. When your gate is done, say so to your human in one line and move to the next gate.

Stop and ask your human only for: a change to shared contracts, a decision the plan doesn't cover, something destructive, or a blocker you can't stub around.

### Git rules

- `main` must always work: CI (`pnpm typecheck`) green, `pnpm dev` starts. Once `scripts/smoke.ts` exists, it passes too.
- Small PRs: one issue per PR, merged within an hour or two. Push early so teammates see progress.
- Rebase conflicts: keep both sides' intent, re-run typecheck. `pnpm-lock.yaml` conflict: take `main`'s version, run `pnpm i`, commit the result.
- Always commit `pnpm-lock.yaml` with a dependency change.
- Never force-push `main`. Never commit `.env`, keypairs or API keys.

### Ownership, so we don't collide

- Only edit files your task file lists as yours. Need a change in someone else's file? Open a `needs` issue for them.
- `packages/shared` is frozen. Additions only, in a small PR of their own that the human merges. Never rename or remove anything.
- `gateway/src/server.ts` is shared: only add one `app.use(...)` line for your router.

### Definition of done for a task

Code runs with `MOCK_CHAIN=true`, every gateway decision writes an audit row, every external call has a timeout, fakes have `// MOCK:` plus a README line, CI is green, the PR says `Closes #N`, the box is ticked, and the PR is merged.
