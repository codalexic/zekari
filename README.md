# Zekari

The gate every agent payment must pass.

Zekari is an AI shopping agent for Georgian online stores. You tell it what you need in Georgian, it searches the shops, compares, and pays, but only within a mandate you sign: a budget, allowed categories and shops, a deadline, and a price above which it has to ask you first.

The agent never holds your money directly. Every action goes through Zekari Shield, a gateway that filters prompt injections out of shop data and checks each payment against your mandate. A Solana program then checks the same limits again on-chain, so even a hijacked agent can't overspend. Payments wait in escrow until delivery, and a damaged item gets refunded.

Built at the GAIA National AI Hackathon, December 2026. Sandbox only: Solana devnet, a mock lari token, and a mock TBC bank rail.

## What's mocked

- `gateway/src/chain/mock.ts`: with `MOCK_CHAIN=true` (default) an in-memory copy of the `zekari_vault` program replaces Solana. Same checks, same order, same error names; signatures look like `MOCK_<8 hex>` and have no explorer link.
- Shop signing keys come from a fixed seed unless `TECHHUB_KEYPAIR` / `SAXLI_KEYPAIR` are set.
- Courier: with `COURIER_AUTO=true` an order ships 8 s after the shop confirms it and is delivered 8 s later; `POST /demo/courier/:id/:event` triggers it by hand.
- TBC bank rail: no real sandbox. `charge()` approves after 600 ms unless the demo panel armed a decline, and the "bank" calls back `/webhooks/tbc` a moment later; `refund()` always approves.
- `POST /demo/hijack` plays "suppose the agent fell for the injection": it pays the attacker wallet from the poisoned listing, so the Shield-off moment can be shown even though Claude usually refuses.
- Chain outage: `settings.chainDown` makes the mock chain stop answering, so every chain call hits its timeout (`CHAIN_TIMEOUT_MS`, default 15 s) and the agent gets TIMEOUT.
- `POST /refunds { order_id, manual: true }` is the "mark damaged" button: it refunds without looking at a photo (the vision check comes later).
- Red-team arena (`POST /redteam/run`): synthetic poisoned listings, carts signed with the demo shop key, and a separate in-memory vault, so it never touches the live mandate.
