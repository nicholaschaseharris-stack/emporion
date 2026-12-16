// Live check against Kalshi DEMO: public finance markets + signed balance call. Places no orders.
import { KalshiClient, createSigner, parsePrivateKey, FINANCE_SERIES, normalizeBook } from "../src/index.js";

const id = process.env.KALSHI_API_KEY_ID;
const pk = process.env.KALSHI_PRIVATE_KEY;
const client = new KalshiClient({ env: "demo", signer: id && pk ? createSigner(id, parsePrivateKey(pk)) : undefined });

const status = await client.getExchangeStatus();
console.log("exchange", status);
for (const s of FINANCE_SERIES.slice(0, 4)) {
  const { markets } = await client.getMarkets({ series_ticker: s.ticker, status: "open", limit: 3 });
  console.log(s.ticker, markets.length, markets[0]?.ticker ?? "-");
}
const { markets } = await client.getMarkets({ series_ticker: "KXFED", status: "open", limit: 1 });
if (markets[0]) console.log("book", markets[0].ticker, normalizeBook(await client.getOrderbook(markets[0].ticker)).spreadCents);
if (id && pk) {
  const b = await client.getBalance();
  console.log("signed balance OK, cents:", b.balance);
} else console.log("no credentials; skipped signed call");
