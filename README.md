# Zekari

The gate every agent payment must pass.

Zekari is an AI shopping agent for Georgian online stores. You tell it what you need in Georgian, it searches the shops, compares, and pays, but only within a mandate you sign: a budget, allowed categories and shops, a deadline, and a price above which it has to ask you first.

The agent never holds your money directly. Every action goes through Zekari Shield, a gateway that filters prompt injections out of shop data and checks each payment against your mandate. A Solana program then checks the same limits again on-chain, so even a hijacked agent can't overspend. Payments wait in escrow until delivery, and a damaged item gets refunded.

Built at the GAIA National AI Hackathon, December 2026. Sandbox only: Solana devnet, a mock lari token, and a mock TBC bank rail.

## Run it

You need Node 22.13+ and pnpm 10.23 (`npm i -g pnpm@10.23.0`).

```
pnpm i
cp .env.example .env    # put your ANTHROPIC_API_KEY in it
pnpm dev
```

That starts the web app on :3000, the gateway (Zekari Shield) on :4000 and the two shops on :4100. With the defaults (`MOCK_CHAIN=true`, `DEMO_OWNER=true`) everything runs offline; only the agent and the AI checks need the Anthropic API.

- `pnpm typecheck` checks every package.
- `npx tsx scripts/attacks.ts` runs the red-team attacks against the running gateway, with Zekari Shield off and on.
- `pnpm eval` sends 20 shopping requests to the live agent and writes the results to `scripts/eval-results.md` (needs Anthropic credentials).
- Shop dashboards: http://localhost:4100/merchant/techhub and `/merchant/saxli` show the shop's orders and take a CSV catalog upload. New products are searchable by the agent right away and go through Zekari Shield like every listing.

### On devnet

1. `pnpm setup:devnet` makes devnet wallets in `keys/` (gitignored), the mGEL mint and the shops' token accounts. If the airdrop is rate-limited, fund the printed deployer address at https://faucet.solana.com and run it again.
2. Deploy the program once (devnet only takes sBPF v3, so Solana CLI 4.5+): `cd program && cargo build-sbf --tools-version v1.58 --arch v3 --manifest-path programs/zekari_vault/Cargo.toml && solana program deploy target/deploy/zekari_vault.so --program-id target/deploy/zekari_vault-keypair.json -k ../keys/deployer.json -u devnet`. It's live at `4j791EequDRgZN7EFdsrHo6neXqpbho7RsTgYoGTmAG7`.
3. Copy the lines from `keys/devnet.env` into `.env` (they set `MOCK_CHAIN=false`), then `pnpm dev` and `pnpm smoke`.

`cd program && anchor build && cargo test` runs the program's LiteSVM tests.

## Demo controls

All `POST`, on the gateway unless noted.

| Route | Does |
|---|---|
| `/demo/shield { on }` | Zekari Shield on or off |
| `/demo/decline-next` | The next TBC card payment is declined |
| `/demo/chain { down }` | Simulates an RPC outage: chain calls time out |
| `/demo/hijack { order_id? }` | Pays the attacker wallet as if the agent had been fooled |
| `/demo/no-ship { order_id }` | The shop never ships: the courier is cancelled, and the arbiter refunds it after the ship deadline |
| `/demo/reset` | Clears orders, approvals, the mock chain and the shops. The audit log is kept and gets a reset row |
| `/refunds { order_id, manual: true }` | "Mark damaged": refunds a delivered order inside the window |
| `/refunds { order_id, photo_base64, media_type }` | Photo refund: the AI verdict refunds it, or opens a dispute that freezes the escrow on-chain |
| `GET /disputes`, `/disputes/:id/decision { decision: refund \| release }` | A human settles a dispute |
| shops `/demo/courier/:id/shipped`, `/delivered` | Moves an order along without waiting for the courier |

## What's mocked

Every item below has a `// MOCK:` comment in the code.

- **Chain:** with `MOCK_CHAIN=true` (default), `gateway/src/chain/mock.ts`, an in-memory copy of the `zekari_vault` program, replaces Solana. It runs the same checks in the same order with the same error names. Signatures look like `MOCK_<8 hex>` and have no explorer link.
- **Chain outage:** `/demo/chain { down: true }` makes the mock chain stop answering, so every chain call hits its timeout (`CHAIN_TIMEOUT_MS`, default 15 s) and the agent gets TIMEOUT.
- **Lari:** the money is mGEL, a devnet test token with 2 decimals, not real lari.
- **Owner signature:** with `DEMO_OWNER=true` the gateway signs mandates and approvals as the owner instead of Phantom.
- **Refund window:** 120 s so it fits in a demo; a real shop would use days.
- **Ship deadline:** an order that never ships is refunded after 600 s (the program's `SHIP_DEADLINE`). On the mock chain `SHIP_DEADLINE_SEC` can shorten it for the demo.
- **Shop keys:** the shops sign carts with keys from a fixed seed unless `TECHHUB_KEYPAIR` / `SAXLI_KEYPAIR` are set; the gateway trusts the matching public keys unless `TECHHUB_PUBKEY` / `SAXLI_PUBKEY` are set.
- **Attacker:** the poisoned Saxli listing (`sx-lap-09`) and the attacker wallet it asks for are demo fixtures.
- **TBC bank rail:** a mock of [TBC Checkout](https://developers.tbcbank.ge) at `/mock-tbc/v1/tpay` with the real paths, fields, statuses and result codes: `access-token`, `payments/execution` (charge the owner's saved card by `recId`, merchant-initiated), `GET payments/{payId}`, `payments/{payId}/cancel` (refund). Like the real bank, the callback carries only `{ PaymentId }` and the gateway then fetches the status. It approves unless the demo panel armed a decline (`decline_not_sufficient_funds`). Why a mock: TBC has no separate sandbox host (tests run on production with real money up to 100 GEL), it needs a registered merchant, and the hackathon forbids real money. To go live set `TBC_API_URL=https://api.tbcbank.ge/v1/tpay` plus `TBC_APIKEY`, `TBC_CLIENT_ID`, `TBC_CLIENT_SECRET` and `TBC_REC_ID` (the owner saves the card once on TBC's hosted page with `saveCard: true`; the agent never sees it). Real callbacks aren't signed, so production also allow-lists TBC's callback IPs.
- **Courier:** with `COURIER_AUTO=true` an order ships 8 s after the shop confirms it and is delivered 8 s after that.
- **Hijack:** Claude usually refuses the injection, so `/demo/hijack` plays "suppose the agent fell for it". That's how the Shield-off moment can be shown.
- **Manual refund:** `/refunds { manual: true }` refunds without looking at a photo.
- **Refund photos without an AI key:** Claude Sonnet judges the photo when Anthropic credentials are set. Without them, the two demo photos in `web/public/demo/` get fixed verdicts (damaged → refund, intact → dispute) and any other photo goes to dispute.
- **Red-team arena:** `POST /redteam/run` uses synthetic poisoned listings, carts signed with the demo shop key, and a separate in-memory vault, so it never touches the live mandate.
