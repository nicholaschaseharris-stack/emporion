import { describe, expect, it } from "vitest";
import { KalshiClient } from "@emporion/kalshi";
import { buildApp } from "../src/app.js";
import { memoryAuditLog, verifyChain } from "../src/audit.js";

const TICKER = "KXINXU-26DEC17H1000-T7019.9999";
const market = {
  ticker: TICKER, event_ticker: "KXINXU-26DEC17H1000", title: "S&P above 7020?", yes_sub_title: "Above 7020", no_sub_title: "",
  open_time: "", close_time: "2026-12-17T15:00:00Z", status: "active", yes_bid_dollars: "0.4100", yes_ask_dollars: "0.4300",
  no_bid_dollars: "0.5700", no_ask_dollars: "0.5900", last_price_dollars: "0.4200", volume_fp: "10", volume_24h_fp: "5",
  open_interest_fp: "3", result: "", rules_primary: "rules",
};

function fakeKalshi(orders: unknown[]) {
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    const p = u.pathname.replace("/trade-api/v2", "");
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
    if (p === "/markets") return json({ markets: u.searchParams.get("series_ticker") === "KXINXU" ? [market] : [] });
    if (p === `/markets/${TICKER}`) return json({ market });
    if (p === `/markets/${TICKER}/orderbook`) return json({ orderbook_fp: { yes_dollars: [["0.4100", "10"]], no_dollars: [["0.5700", "4"], ["0.5500", "100"]] } });
    if (p === "/series/KXINXU") return json({ series: { ticker: "KXINXU", title: "", category: "Financials", frequency: "daily", fee_type: "quadratic", fee_multiplier: 1 } });
    if (p === "/portfolio/fills") return json({ fills: [] });
    if (p === "/portfolio/events/orders" && init?.method === "POST") {
      const b = JSON.parse(String(init.body));
      orders.push(b);
      return json({ order_id: "o1", client_order_id: b.client_order_id, fill_count: "0.00", remaining_count: b.count, ts_ms: 1 });
    }
    return new Response("not found", { status: 404 });
  }) as unknown as typeof fetch;
  const signer = { headers: () => ({}) };
  return new KalshiClient({ env: "demo", signer, fetchImpl });
}

function setup() {
  const orders: Record<string, unknown>[] = [];
  const audit = memoryAuditLog();
  const app = buildApp({ kalshi: fakeKalshi(orders), audit, emporionFeeCents: 1 });
  return { app, orders, audit };
}

describe("api", () => {
  it("lists only finance markets", async () => {
    const { app } = setup();
    const r = await app.inject({ url: "/v1/markets" });
    expect(r.statusCode).toBe(200);
    expect(r.json().markets.map((m: { ticker: string }) => m.ticker)).toEqual([TICKER]);
    expect((await app.inject({ url: "/v1/markets/KXNFLGAME-1" })).statusCode).toBe(404);
  });

  it("quotes all-in cost for a market buy by walking the book", async () => {
    const { app } = setup();
    const r = await app.inject({ method: "POST", url: "/v1/quote", payload: { ticker: TICKER, side: "yes", action: "buy", count: 6, type: "market" } });
    const q = r.json();
    expect(q.priceCents).toBe(45); // 4 @ 43, then 45
    expect(q.taker).toBe(true);
    expect(q.cost.contractsCents).toBe(270);
    expect(q.cost.emporionFeeCents).toBe(6);
    expect(q.cost.totalCents).toBe(270 + q.cost.exchangeFeeCents + 6);
  });

  it("blocks Utah and unknown location before touching the exchange", async () => {
    const { app, orders } = setup();
    const body = { ticker: TICKER, side: "yes", action: "buy", count: 1, type: "limit", priceCents: 40 };
    expect((await app.inject({ method: "POST", url: "/v1/orders", payload: body, headers: { "x-emporion-state": "UT" } })).statusCode).toBe(451);
    expect((await app.inject({ method: "POST", url: "/v1/orders", payload: body })).statusCode).toBe(451);
    expect(orders).toHaveLength(0);
  });

  it("enforces kill switch, then places orders when allowed", async () => {
    const { app, orders, audit } = setup();
    const body = { ticker: TICKER, side: "yes", action: "buy", count: 2, type: "limit", priceCents: 40 };
    await app.inject({ method: "PUT", url: "/v1/safeguards", payload: { killSwitch: true } });
    const blocked = await app.inject({ method: "POST", url: "/v1/orders", payload: body, headers: { "x-emporion-state": "NY" } });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().reason).toBe("kill_switch");

    const off = await app.inject({ method: "PUT", url: "/v1/safeguards", payload: { killSwitch: false } });
    expect(off.json().killSwitch).toBe(true); // turning off waits 24h
    expect(off.json().pending.change).toEqual({ killSwitch: false });

    const { app: app2, orders: o2 } = setup();
    const ok = await app2.inject({ method: "POST", url: "/v1/orders", payload: body, headers: { "x-emporion-state": "NY" } });
    expect(ok.statusCode).toBe(200);
    expect(o2[0]).toMatchObject({ ticker: TICKER, side: "bid", count: "2", price: "0.40", time_in_force: "good_till_canceled" });
    expect(ok.json().quote.cost.exchangeFeeCents).toBe(0); // resting maker order at 40c
    expect(orders).toHaveLength(0);
    expect(verifyChain(await audit.all())).toBe(true);
  });

  it("rejects when price moved past the quoted total", async () => {
    const { app, orders } = setup();
    const r = await app.inject({ method: "POST", url: "/v1/orders", headers: { "x-emporion-state": "CA" },
      payload: { ticker: TICKER, side: "yes", action: "buy", count: 6, type: "market", quotedTotalCents: 100 } });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe("price_moved");
    expect(orders).toHaveLength(0);
  });

  it("forces reduce_only on sells", async () => {
    const { app, orders } = setup();
    await app.inject({ method: "POST", url: "/v1/orders", headers: { "x-emporion-state": "TX" },
      payload: { ticker: TICKER, side: "yes", action: "sell", count: 1, type: "limit", priceCents: 50 } });
    expect(orders[0]).toMatchObject({ side: "ask", price: "0.50", reduce_only: true });
  });
});
