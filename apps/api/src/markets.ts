import { FINANCE_SERIES, type KalshiClient, type Market, type Series, type Underlying } from "@emporion/kalshi";

/** Small TTL cache so the app doesn't hammer Kalshi's rate limits. */
export class TtlCache {
  private m = new Map<string, { at: number; v: unknown }>();
  constructor(private ttlMs: number) {}
  async get<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.m.get(key);
    if (hit && Date.now() - hit.at < this.ttlMs) return hit.v as T;
    const v = await load();
    this.m.set(key, { at: Date.now(), v });
    return v;
  }
}

export interface MarketSummary {
  ticker: string;
  eventTicker: string;
  series: string;
  underlying: Underlying;
  title: string;
  subtitle: string;
  closeTime: string;
  yesBidCents: number | null;
  yesAskCents: number | null;
  lastCents: number | null;
  volume24h: number;
  openInterest: number;
}

const cents = (d?: string) => {
  if (d == null) return null;
  const c = Math.round(Number(d) * 100);
  return c > 0 && c < 100 ? c : null;
};

export function summarize(m: Market, series: string, underlying: Underlying): MarketSummary {
  return {
    ticker: m.ticker,
    eventTicker: m.event_ticker,
    series,
    underlying,
    title: m.title ?? m.ticker,
    subtitle: m.yes_sub_title || m.subtitle || "",
    closeTime: m.close_time,
    yesBidCents: cents(m.yes_bid_dollars),
    yesAskCents: cents(m.yes_ask_dollars),
    lastCents: cents(m.last_price_dollars),
    volume24h: Number(m.volume_24h_fp ?? 0),
    openInterest: Number(m.open_interest_fp ?? 0),
  };
}

export async function listFinanceMarkets(client: KalshiClient, cache: TtlCache, underlying?: Underlying) {
  const series = FINANCE_SERIES.filter((s) => !underlying || s.underlying === underlying);
  const lists = await Promise.all(
    series.map((s) =>
      cache.get(`markets:${s.ticker}`, async () => (await client.getMarkets({ series_ticker: s.ticker, status: "open", limit: 200 })).markets)
        .then((ms) => ms.map((m) => summarize(m, s.ticker, s.underlying)))
        .catch(() => [] as MarketSummary[]),
    ),
  );
  // Most active first; quiet strikes sink.
  return lists.flat().sort((a, b) => b.volume24h - a.volume24h || b.openInterest - a.openInterest);
}

export function seriesInfo(client: KalshiClient, cache: TtlCache, ticker: string): Promise<Series> {
  return cache.get(`series:${ticker}`, () => client.getSeries(ticker));
}
