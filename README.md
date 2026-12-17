# Emporion

Finance-only event contracts trading app (stock index, crypto, Fed, CPI). No sports, no politics, no novelty.
Orders route to Kalshi; Emporion never holds user funds (CFTC Staff Letter 26-25 passive software provider model).

## Layout

| Path | What |
| --- | --- |
| `apps/mobile` | Expo (React Native) app: markets, contract detail with live underlying chart and order book, order ticket with all-in cost, portfolio, safeguards, disclosures |
| `apps/api` | Fastify API: finance-market filter, quotes, order placement, geofence, safeguards, hash-chained audit log |
| `packages/kalshi` | Typed Kalshi Trade API v2 client: request signing (Ed25519 or RSA-PSS), market data, portfolio, v2 orders, fee math |
| `packages/core` | Shared rules: state geofence (Utah off), safeguards (loss limit, max order, kill switch, cool-off, self-exclusion) |

## Run it

```bash
pnpm install
cp .env.example .env        # add your Kalshi DEMO key id and private key
pnpm test                   # unit tests
pnpm smoke                  # live read-only check against Kalshi demo
pnpm api                    # API on :8787 (demo only unless EMPORION_ALLOW_PROD=yes)
EXPO_PUBLIC_API_URL=http://<your-laptop-ip>:8787 pnpm mobile   # open in Expo Go / dev build
```

## Hosted preview

`EXPO_PUBLIC_PREVIEW=1` swaps the API for real Kalshi demo data captured by `pnpm --filter @emporion/api snapshot` (orders simulated).
Build it with `EXPO_PUBLIC_PREVIEW=1 npx expo export --platform web --output-dir /tmp/web` then
`python3 apps/mobile/scripts/inline-web.py /tmp/web preview.html` for a single self-contained file.

## Rules baked into the code

- **Finance only.** `packages/kalshi/src/finance.ts` allowlists series tickers. Kalshi's "Financials" category includes non-finance series, so never filter by category.
- **No custody.** No balances or ledgers are stored. Portfolio reads from the user's Kalshi account.
- **No signals.** No "buy/sell" recommendations anywhere in the UI or API.
- **No discretionary routing.** One venue (Kalshi) at launch; multi-venue best price waits for IB registration.
- **Geofence.** Every order needs a US state; UT is blocked. Server-side location verification is still TODO.
- **All-in cost.** The ticket shows contracts + Kalshi fee + Emporion fee before submit; the server rejects if the price moved past the quoted total.
- **Audit.** Every attempt, block, placement and safeguard change is written to an append-only, hash-chained log.

## Not done yet

- Per-user Kalshi account linking (needs partner agreement; dev uses one demo key)
- User sign-in, Postgres, WORM audit storage
- S&P 500 / Nasdaq-100 live index feed (licensed data)
- Server-side geolocation, push notifications, EAS builds
