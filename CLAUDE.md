# Emporion repo notes

- pnpm monorepo, `node-linker=hoisted` (Expo needs it). Install Expo packages with `EXPO_OFFLINE=1 npx expo install <pkg>` from `apps/mobile`.
- Kalshi v1 order endpoints are retired (HTTP 410). Use `/portfolio/events/orders` (v2): single YES book, `side` is `bid`/`ask`, `price` is the YES price as a dollar string.
- Never add non-finance series to `FINANCE_SERIES`. Never store user funds or add buy/sell recommendations (Letter 26-25 conditions).
- Money math is integer cents. Kalshi fees round up to the next cent.
- Run `pnpm -r test` and `pnpm -r typecheck` before pushing.
- In the Claude cloud sandbox, Node fetch needs `NODE_USE_ENV_PROXY=1` and `NODE_EXTRA_CA_CERTS=~/.ccr/ca-bundle.crt`.
