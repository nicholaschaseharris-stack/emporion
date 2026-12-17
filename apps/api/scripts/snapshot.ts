// Captures real Kalshi DEMO data through the API (same code path as the app) into a JSON file
// that the mobile app's preview build uses when it can't reach the API (e.g. a hosted web preview).
import { writeFile } from "node:fs/promises";
import { KalshiClient, createSigner, parsePrivateKey } from "@emporion/kalshi";
import { buildApp } from "../src/app.js";
import { memoryAuditLog } from "../src/audit.js";

const id = process.env.KALSHI_API_KEY_ID, pk = process.env.KALSHI_PRIVATE_KEY;
const kalshi = new KalshiClient({ env: "demo", signer: id && pk ? createSigner(id, parsePrivateKey(pk)) : undefined });
const app = buildApp({ kalshi, audit: memoryAuditLog() });
const get = async (url: string) => {
  const r = await app.inject({ url });
  if (r.statusCode !== 200) throw new Error(`${url} ${r.statusCode} ${r.body.slice(0, 200)}`);
  return r.json();
};

const all = (await get("/v1/markets?limit=500")).markets as { ticker: string; underlying: string; yesBidCents: number | null; yesAskCents: number | null }[];
// Keep the 6 most active two-sided markets per underlying.
const picked: typeof all = [];
for (const u of ["SPX", "NDX", "BTC", "ETH", "FED", "CPI"]) {
  const mine = all.filter((m) => m.underlying === u);
  const two = mine.filter((m) => m.yesBidCents != null && m.yesAskCents != null);
  const one = mine.filter((m) => (m.yesBidCents != null) !== (m.yesAskCents != null));
  picked.push(...[...two, ...one].slice(0, 6));
}
const details: Record<string, unknown> = {}, history: Record<string, unknown> = {};
for (const m of picked) {
  details[m.ticker] = await get(`/v1/markets/${m.ticker}`);
  history[m.ticker] = await get(`/v1/markets/${m.ticker}/history?days=3`);
}
const portfolio = id && pk ? await get("/v1/portfolio") : null;
const out = { capturedAt: new Date().toISOString(), source: "Kalshi demo exchange", markets: picked, details, history, portfolio };
await writeFile(process.argv[2] ?? "../mobile/src/preview/snapshot.json", JSON.stringify(out));
console.log("markets", picked.length, "bytes", JSON.stringify(out).length);
