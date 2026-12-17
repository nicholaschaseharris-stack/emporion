import type { Signer } from "./auth.js";
import type {
  Balance, Candle, CreateOrderV2Request, CreateOrderV2Response, Fill, Market, MarketPosition, Order, Orderbook, Series, Settlement,
} from "./types.js";

export const KALSHI_BASE_URLS = {
  demo: "https://demo-api.kalshi.co",
  prod: "https://api.elections.kalshi.com",
} as const;
const PREFIX = "/trade-api/v2";

export class KalshiError extends Error {
  constructor(public status: number, public body: string, path: string) {
    super(`Kalshi ${status} on ${path}: ${body.slice(0, 300)}`);
  }
}

export interface KalshiClientOptions {
  env?: keyof typeof KALSHI_BASE_URLS;
  signer?: Signer; // required for portfolio/order endpoints
  fetchImpl?: typeof fetch;
}

export class KalshiClient {
  private base: string;
  private signer?: Signer;
  private fetchImpl: typeof fetch;

  constructor(opts: KalshiClientOptions = {}) {
    this.base = KALSHI_BASE_URLS[opts.env ?? "demo"];
    this.signer = opts.signer;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  private async req<T>(method: string, path: string, query?: Record<string, unknown>, body?: unknown, auth = false): Promise<T> {
    const full = PREFIX + path;
    const qs = query
      ? "?" + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])).toString()
      : "";
    const headers: Record<string, string> = { accept: "application/json" };
    if (body) headers["content-type"] = "application/json";
    if (auth) {
      if (!this.signer) throw new Error("Kalshi credentials not configured");
      Object.assign(headers, this.signer.headers(method, full));
    }
    const res = await this.fetchImpl(this.base + full + (qs === "?" ? "" : qs), {
      method, headers, body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new KalshiError(res.status, text, full);
    return (text ? JSON.parse(text) : {}) as T;
  }

  // ---- public market data
  getSeries(seriesTicker: string) {
    return this.req<{ series: Series }>("GET", `/series/${seriesTicker}`).then((r) => r.series);
  }
  getMarkets(q: { series_ticker?: string; event_ticker?: string; status?: string; limit?: number; cursor?: string } = {}) {
    return this.req<{ markets: Market[]; cursor?: string }>("GET", "/markets", q);
  }
  getMarket(ticker: string) {
    return this.req<{ market: Market }>("GET", `/markets/${ticker}`).then((r) => r.market);
  }
  getOrderbook(ticker: string, depth = 10) {
    return this.req<{ orderbook_fp: Orderbook }>("GET", `/markets/${ticker}/orderbook`, { depth }).then((r) => r.orderbook_fp);
  }
  /** Hourly (60) or daily (1440) candles of the contract's own price. */
  getCandles(seriesTicker: string, ticker: string, q: { start_ts: number; end_ts: number; period_interval: 1 | 60 | 1440 }) {
    return this.req<{ candlesticks: Candle[] }>("GET", `/series/${seriesTicker}/markets/${ticker}/candlesticks`, q).then((r) => r.candlesticks);
  }
  getExchangeStatus() {
    return this.req<{ exchange_active: boolean; trading_active: boolean }>("GET", "/exchange/status");
  }

  // ---- authenticated (user's own Kalshi account; Emporion never holds funds)
  getBalance() {
    return this.req<Balance>("GET", "/portfolio/balance", undefined, undefined, true);
  }
  getPositions(q: { limit?: number; cursor?: string; count_filter?: string } = {}) {
    return this.req<{ market_positions: MarketPosition[]; cursor?: string }>("GET", "/portfolio/positions", q, undefined, true);
  }
  getSettlements(q: { limit?: number; cursor?: string } = {}) {
    return this.req<{ settlements: Settlement[]; cursor?: string }>("GET", "/portfolio/settlements", q, undefined, true);
  }
  getOrders(q: { ticker?: string; status?: string; limit?: number } = {}) {
    return this.req<{ orders: Order[]; cursor?: string }>("GET", "/portfolio/orders", q, undefined, true);
  }
  getFills(q: { ticker?: string; min_ts?: number; limit?: number; cursor?: string } = {}) {
    return this.req<{ fills: Fill[]; cursor?: string }>("GET", "/portfolio/fills", q, undefined, true);
  }
  createOrder(order: CreateOrderV2Request) {
    return this.req<CreateOrderV2Response>("POST", "/portfolio/events/orders", undefined, order, true);
  }
  cancelOrder(orderId: string, marketTicker: string) {
    return this.req<{ order_id: string; reduced_by: string }>("DELETE", `/portfolio/events/orders/${orderId}`, { market_ticker: marketTicker }, undefined, true);
  }
}
