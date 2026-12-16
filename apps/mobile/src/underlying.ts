import type { Underlying } from "./api";

/**
 * Live price history for the contract's underlying.
 * BTC/ETH: Coinbase Exchange public candles (no key).
 * SPX/NDX: needs a licensed index feed (Cboe/Nasdaq or a vendor like Polygon) - not wired yet.
 * FED/CPI: no continuous underlying; the contract's own price is the signal.
 */
const COINBASE: Partial<Record<Underlying, string>> = { BTC: "BTC-USD", ETH: "ETH-USD" };

export interface Series { points: number[]; last: number | null; label: string; source: string | null }

export async function underlyingSeries(u: Underlying): Promise<Series> {
  const product = COINBASE[u];
  if (!product) {
    return { points: [], last: null, label: u === "SPX" ? "S&P 500" : u === "NDX" ? "Nasdaq-100" : u === "FED" ? "Fed funds" : "CPI", source: null };
  }
  const res = await fetch(`https://api.exchange.coinbase.com/products/${product}/candles?granularity=300`);
  if (!res.ok) throw new Error(`price feed ${res.status}`);
  const rows = (await res.json()) as [number, number, number, number, number, number][]; // [time, low, high, open, close, volume], newest first
  const closes = rows.slice(0, 96).reverse().map((r) => r[4]);
  return { points: closes, last: closes.at(-1) ?? null, label: u === "BTC" ? "Bitcoin" : "Ethereum", source: "Coinbase, 5-min" };
}
