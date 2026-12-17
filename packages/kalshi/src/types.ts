// Subset of Kalshi Trade API v2 shapes used by Emporion. Prices are dollar strings ("0.4200").

export type MarketStatus =
  | "initialized" | "inactive" | "active" | "open" | "closed" | "determined" | "disputed" | "amended" | "finalized" | "settled";

export interface Market {
  ticker: string;
  event_ticker: string;
  title?: string;
  subtitle?: string;
  yes_sub_title: string;
  no_sub_title: string;
  open_time: string;
  close_time: string;
  status: MarketStatus;
  yes_bid_dollars: string;
  yes_ask_dollars: string;
  no_bid_dollars: string;
  no_ask_dollars: string;
  last_price_dollars: string;
  volume_fp: string;
  volume_24h_fp: string;
  open_interest_fp: string;
  result: "yes" | "no" | "scalar" | "";
  strike_type?: string;
  floor_strike?: number | null;
  cap_strike?: number | null;
  rules_primary: string;
  exchange_index?: number;
}

export interface Series {
  ticker: string;
  title: string;
  category: string;
  frequency: string;
  fee_type: "quadratic" | "quadratic_with_maker_fees" | "flat" | string;
  fee_multiplier: number;
  contract_terms_url?: string;
}

/** [priceDollars, size] pairs, ascending by price. Both sides are BIDS. */
export interface Orderbook {
  yes_dollars?: [string, string][];
  no_dollars?: [string, string][];
}

export interface Balance {
  balance: number; // cents
  balance_dollars?: string;
  portfolio_value: number;
  updated_ts: number;
}

export interface MarketPosition {
  ticker: string;
  position_fp: string; // + yes contracts, - no contracts
  market_exposure_dollars: string;
  realized_pnl_dollars: string;
  fees_paid_dollars: string;
  total_traded_dollars: string;
  last_updated_ts: string;
}

export interface Settlement {
  ticker: string;
  event_ticker: string;
  market_result: string;
  yes_count_fp: string;
  no_count_fp: string;
  yes_total_cost_dollars: string;
  no_total_cost_dollars: string;
  revenue_dollars?: string;
  fee_cost: string;
  settled_time: string;
}

export type Side = "yes" | "no";
export type Action = "buy" | "sell";
export type TimeInForce = "fill_or_kill" | "good_till_canceled" | "immediate_or_cancel";

/** Kalshi v2 order: one YES book. "bid" buys YES / sells NO; "ask" sells YES / buys NO. Price is the YES price. */
export interface CreateOrderV2Request {
  ticker: string;
  client_order_id: string;
  side: "bid" | "ask";
  count: string; // fixed-point, e.g. "10" or "2.50"
  price: string; // YES price in dollars, e.g. "0.42"
  time_in_force: TimeInForce;
  self_trade_prevention_type: "taker_at_cross" | "maker";
  post_only?: boolean;
  reduce_only?: boolean;
  exchange_index?: number;
}

export interface CreateOrderV2Response {
  order_id: string;
  client_order_id?: string;
  fill_count: string;
  remaining_count: string;
  average_fill_price?: string;
  average_fee_paid?: string;
  ts_ms: number;
}

export interface Order {
  order_id: string;
  client_order_id: string;
  ticker: string;
  side: Side;
  action: Action;
  status: string;
  yes_price_dollars?: string;
  no_price_dollars?: string;
  fill_count_fp?: string;
  remaining_count_fp?: string;
  created_time?: string;
}


export interface Fill {
  fill_id: string;
  order_id: string;
  ticker: string;
  side?: Side;
  action?: Action;
  count_fp: string;
  yes_price_dollars: string;
  no_price_dollars: string;
  is_taker: boolean;
  fee_cost: string; // dollars
  created_time?: string;
  ts?: number; // epoch seconds
}

export interface Candle {
  end_period_ts: number;
  price: { close_dollars?: string | null; mean_dollars?: string | null };
  yes_bid: { close_dollars: string };
  yes_ask: { close_dollars: string };
  volume_fp: string;
  open_interest_fp: string;
}
