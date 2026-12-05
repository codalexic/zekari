# Probo

Hackathon project: a Georgian shopping agent whose spending is capped by a Solana program, sitting behind an MCP firewall. Read SPEC.md before anything big.

## Layout

- `packages/shared`: types, zod schemas, block codes, category bits. Import from `@probo/shared`, don't redefine things.
- `gateway/` (4000): Probo Shield. MCP server, mandate checks, signer, audit log, TBC mock.
- `merchants/` (4100): the two shops. UCP REST, 402 checkout, courier timer.
- `web/` (3000): Next.js UI, agent loop, refunds.
- `program/`: probo_vault, Anchor.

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
