// Client for the Emporion API (apps/api). The API talks to Kalshi; the phone never holds Kalshi keys.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787";

export type Underlying = "SPX" | "NDX" | "BTC" | "ETH" | "FED" | "CPI";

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

export interface Level { priceCents: number; size: number }
export interface MarketDetail {
  market: MarketSummary;
  rules: string;
  contractTermsUrl?: string;
  fee: { type: string; multiplier: number };
  book: { yesBids: Level[]; yesAsks: Level[]; spreadCents: number | null };
}

export interface OrderInput {
  ticker: string;
  side: "yes" | "no";
  action: "buy" | "sell";
  count: number;
  type: "limit" | "market";
  priceCents?: number;
  quotedTotalCents?: number;
}

export interface Quote {
  priceCents: number;
  taker: boolean;
  spreadCents: number | null;
  cost: { contractsCents: number; exchangeFeeCents: number; emporionFeeCents: number; totalCents: number; maxPayoutCents: number; maxProfitCents: number };
}

export interface Safeguards {
  dailyLossLimitCents: number | null;
  maxOrderCostCents: number | null;
  killSwitch: boolean;
  coolOffUntil: number | null;
  selfExcludedUntil: number | null;
  pending: { change: Record<string, unknown>; effectiveAt: number } | null;
}

export interface Portfolio {
  balanceCents: number;
  portfolioValueCents: number;
  positions: { ticker: string; position_fp: string; market_exposure_dollars: string; realized_pnl_dollars: string; fees_paid_dollars: string }[];
  settlements: { ticker: string; market_result: string; revenue_dollars?: string; settled_time: string; yes_count_fp: string; no_count_fp: string }[];
  custodyNote: string;
}

import { ApiError } from "./errors";
export { ApiError };

async function call<T>(path: string, init?: RequestInit & { state?: string | null }): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (init?.state) headers["x-emporion-state"] = init.state;
  const res = await fetch(API_URL + path, { ...init, headers: { ...headers, ...(init?.headers as Record<string, string>) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export interface History { ticker: string; points: { ts: number; cents: number }[] }

const liveApi = {
  preview: null as null | { capturedAt: string },
  markets: (underlying?: Underlying) => call<{ markets: MarketSummary[] }>(`/v1/markets${underlying ? `?underlying=${underlying}` : ""}`),
  market: (ticker: string) => call<MarketDetail>(`/v1/markets/${encodeURIComponent(ticker)}`),
  history: (ticker: string) => call<History>(`/v1/markets/${encodeURIComponent(ticker)}/history?days=3`),
  quote: (o: OrderInput) => call<Quote>("/v1/quote", { method: "POST", body: JSON.stringify(o) }),
  order: (o: OrderInput, state: string | null) =>
    call<{ order: { order_id: string; fill_count: string; remaining_count: string }; quote: Quote; simulated?: boolean }>("/v1/orders", { method: "POST", body: JSON.stringify(o), state }),
  portfolio: () => call<Portfolio>("/v1/portfolio"),
  safeguards: () => call<Safeguards>("/v1/safeguards"),
  setSafeguards: (b: Partial<{ dailyLossLimitCents: number | null; maxOrderCostCents: number | null; killSwitch: boolean; coolOffHours: number; selfExcludeDays: number }>) =>
    call<Safeguards>("/v1/safeguards", { method: "PUT", body: JSON.stringify(b) }),
};

export type Api = typeof liveApi;
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const api: Api = process.env.EXPO_PUBLIC_PREVIEW === "1" ? require("./preview").previewApi : liveApi;
