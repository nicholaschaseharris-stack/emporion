/**
 * Emporion lists finance markets only. Kalshi's "Financials" category also contains
 * non-finance series (games, real estate, novelty), so we allowlist series tickers.
 * Never add sports, politics or novelty series here.
 */
export type Underlying = "SPX" | "NDX" | "BTC" | "ETH" | "FED" | "CPI";

export interface FinanceSeries {
  ticker: string;
  underlying: Underlying;
  label: string;
}

export const FINANCE_SERIES: readonly FinanceSeries[] = [
  { ticker: "KXINX", underlying: "SPX", label: "S&P 500 daily close range" },
  { ticker: "KXINXU", underlying: "SPX", label: "S&P 500 above/below" },
  { ticker: "KXNASDAQ100", underlying: "NDX", label: "Nasdaq-100 daily range" },
  { ticker: "KXNASDAQ100U", underlying: "NDX", label: "Nasdaq-100 above/below" },
  { ticker: "KXBTC", underlying: "BTC", label: "Bitcoin price range" },
  { ticker: "KXBTCD", underlying: "BTC", label: "Bitcoin above/below" },
  { ticker: "KXETH", underlying: "ETH", label: "Ethereum price range" },
  { ticker: "KXETHD", underlying: "ETH", label: "Ethereum above/below" },
  { ticker: "KXFED", underlying: "FED", label: "Fed funds upper bound" },
  { ticker: "KXFEDDECISION", underlying: "FED", label: "FOMC decision" },
  { ticker: "KXCPI", underlying: "CPI", label: "CPI month over month" },
  { ticker: "KXCPIYOY", underlying: "CPI", label: "CPI year over year" },
] as const;

const BY_TICKER = new Map(FINANCE_SERIES.map((s) => [s.ticker, s]));

/** Series ticker from a market ticker, e.g. "KXINXU-26DEC17H1000-T7019.9999" -> "KXINXU". */
export function seriesOf(marketTicker: string): string {
  return marketTicker.split("-")[0]!;
}

export function financeSeriesFor(marketTicker: string): FinanceSeries | undefined {
  return BY_TICKER.get(seriesOf(marketTicker));
}

export function isFinanceMarket(marketTicker: string): boolean {
  return BY_TICKER.has(seriesOf(marketTicker));
}
