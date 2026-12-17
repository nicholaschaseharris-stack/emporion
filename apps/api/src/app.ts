import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  allInCost, estimateFill, toYesBook, financeSeriesFor, isFinanceMarket, normalizeBook, seriesOf, dollarsToCents,
  KalshiError, type KalshiClient, type Underlying,
} from "@emporion/kalshi";
import { applyChange, checkOrder, checkState } from "@emporion/core";
import type { AuditLog } from "./audit.js";
import { Store } from "./store.js";
import { TtlCache, listFinanceMarkets, seriesInfo, summarize } from "./markets.js";

export interface AppDeps {
  kalshi: KalshiClient;
  audit: AuditLog;
  store?: Store;
  /** Emporion's own per-contract fee, pending counsel. */
  emporionFeeCents?: number;
  /** Dev auth stand-in until real sign-in exists. */
  resolveUser?: (headers: Record<string, unknown>) => string;
}

const OrderBody = z.object({
  ticker: z.string().min(3),
  side: z.enum(["yes", "no"]),
  action: z.enum(["buy", "sell"]),
  count: z.number().int().positive().max(10_000),
  type: z.enum(["limit", "market"]),
  priceCents: z.number().int().min(1).max(99).optional(),
  /** Client must echo the all-in total it showed the user; we reject if it moved. */
  quotedTotalCents: z.number().int().nonnegative().optional(),
});

const SafeguardBody = z.object({
  dailyLossLimitCents: z.number().int().positive().nullable().optional(),
  maxOrderCostCents: z.number().int().positive().nullable().optional(),
  killSwitch: z.boolean().optional(),
  coolOffHours: z.number().positive().max(24 * 30).optional(),
  selfExcludeDays: z.number().int().positive().max(3650).optional(),
});

/** Start of today in US Eastern, as epoch seconds. */
function startOfEtDaySec(now = new Date()) {
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const offset = now.getTime() - et.getTime();
  et.setHours(0, 0, 0, 0);
  return Math.floor((et.getTime() + offset) / 1000);
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" });
  const store = deps.store ?? new Store();
  const cache = new TtlCache(3_000);
  const feeCache = new TtlCache(60 * 60_000);
  const userOf = deps.resolveUser ?? (() => "dev-user");
  const emporionFee = deps.emporionFeeCents ?? 0;
  app.register(cors, { origin: true });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof z.ZodError) return reply.code(400).send({ error: "bad_request", issues: err.issues });
    if (err instanceof KalshiError) return reply.code(502).send({ error: "exchange_error", status: err.status, detail: err.body.slice(0, 500) });
    app.log.error(err);
    return reply.code(500).send({ error: "internal" });
  });

  app.get("/health", async () => ({ ok: true }));

  app.get("/v1/markets", async (req) => {
    const q = z.object({ underlying: z.enum(["SPX", "NDX", "BTC", "ETH", "FED", "CPI"]).optional(), limit: z.coerce.number().int().max(500).default(100) }).parse(req.query);
    const markets = await listFinanceMarkets(deps.kalshi, cache, q.underlying as Underlying | undefined);
    return { markets: markets.slice(0, q.limit) };
  });

  app.get("/v1/markets/:ticker", async (req, reply) => {
    const { ticker } = req.params as { ticker: string };
    const fs = financeSeriesFor(ticker);
    if (!fs) return reply.code(404).send({ error: "not_listed" });
    const [m, ob, series] = await Promise.all([
      cache.get(`m:${ticker}`, () => deps.kalshi.getMarket(ticker)),
      cache.get(`ob:${ticker}`, () => deps.kalshi.getOrderbook(ticker, 10)),
      seriesInfo(deps.kalshi, feeCache, seriesOf(ticker)),
    ]);
    return {
      market: summarize(m, fs.ticker, fs.underlying),
      rules: m.rules_primary,
      contractTermsUrl: series.contract_terms_url,
      fee: { type: series.fee_type, multiplier: series.fee_multiplier },
      book: normalizeBook(ob),
    };
  });

  /** Contract price history ("chance" over time): last trade close, else bid/ask midpoint. */
  app.get("/v1/markets/:ticker/history", async (req, reply) => {
    const { ticker } = req.params as { ticker: string };
    if (!isFinanceMarket(ticker)) return reply.code(404).send({ error: "not_listed" });
    const { days } = z.object({ days: z.coerce.number().int().min(1).max(30).default(3) }).parse(req.query);
    const end = Math.floor(Date.now() / 1000);
    const candles = await cache.get(`h:${ticker}:${days}`, () =>
      deps.kalshi.getCandles(seriesOf(ticker), ticker, { start_ts: end - days * 86400, end_ts: end, period_interval: 60 }));
    const points = candles.map((k) => {
      const last = k.price.close_dollars ? dollarsToCents(k.price.close_dollars) : null;
      const bid = dollarsToCents(k.yes_bid.close_dollars), ask = dollarsToCents(k.yes_ask.close_dollars);
      const mid = bid > 0 && ask < 100 ? Math.round((bid + ask) / 2) : null;
      return { ts: k.end_period_ts, cents: last ?? mid };
    }).filter((p): p is { ts: number; cents: number } => p.cents != null);
    return { ticker, points };
  });

  /** All-in quote. Same math the order endpoint uses, so the ticket can't drift from what we submit. */
  async function quote(body: z.infer<typeof OrderBody>) {
    const [ob, series] = await Promise.all([
      deps.kalshi.getOrderbook(body.ticker, 50),
      seriesInfo(deps.kalshi, feeCache, seriesOf(body.ticker)),
    ]);
    const book = normalizeBook(ob);
    let priceCents: number;
    let taker: boolean;
    if (body.type === "market") {
      if (body.action === "buy") {
        const f = estimateFill(book, body.side, body.count);
        if (f.unfilled > 0 || f.worstPriceCents == null) return { error: "insufficient_liquidity" as const, available: f.filled };
        priceCents = f.worstPriceCents; // limit at worst level walked, IOC
      } else {
        // selling YES hits YES bids; selling NO hits NO bids (= 100 - YES asks)
        const bids = body.side === "yes" ? book.yesBids : book.yesAsks.map((l) => ({ priceCents: 100 - l.priceCents, size: l.size }));
        let left = body.count, worst = 0;
        for (const l of bids) { const t = Math.min(left, l.size); left -= t; worst = l.priceCents; if (!left) break; }
        if (left > 0 || !worst) return { error: "insufficient_liquidity" as const, available: body.count - left };
        priceCents = worst;
      }
      taker = true;
    } else {
      if (!body.priceCents) throw new z.ZodError([{ code: "custom", path: ["priceCents"], message: "required for limit" }]);
      priceCents = body.priceCents;
      const bestOpp = body.side === "yes"
        ? (body.action === "buy" ? book.yesAsks[0]?.priceCents : book.yesBids[0]?.priceCents)
        : (body.action === "buy" ? (book.yesBids[0] ? 100 - book.yesBids[0].priceCents : undefined) : (book.yesAsks[0] ? 100 - book.yesAsks[0].priceCents : undefined));
      taker = bestOpp != null && (body.action === "buy" ? priceCents >= bestOpp : priceCents <= bestOpp);
    }
    const cost = allInCost({ priceCents, count: body.count, taker, feeType: series.fee_type, feeMultiplier: series.fee_multiplier, emporionFeePerContractCents: emporionFee });
    return { priceCents, taker, cost, spreadCents: book.spreadCents };
  }

  app.post("/v1/quote", async (req, reply) => {
    const body = OrderBody.parse(req.body);
    if (!isFinanceMarket(body.ticker)) return reply.code(404).send({ error: "not_listed" });
    const q = await quote(body);
    if ("error" in q) return reply.code(409).send(q);
    return q;
  });

  app.get("/v1/portfolio", async () => {
    const [balance, positions, settlements] = await Promise.all([
      deps.kalshi.getBalance(),
      deps.kalshi.getPositions({ limit: 200, count_filter: "position" }),
      deps.kalshi.getSettlements({ limit: 50 }),
    ]);
    return {
      balanceCents: balance.balance,
      portfolioValueCents: balance.portfolio_value,
      positions: positions.market_positions.filter((p) => Number(p.position_fp) !== 0),
      settlements: settlements.settlements,
      custodyNote: "Funds and positions are held in your Kalshi account, not by Emporion.",
    };
  });

  app.get("/v1/safeguards", async (req) => {
    const u = store.get(userOf(req.headers));
    return { ...u.safeguards, pending: u.pending };
  });

  app.put("/v1/safeguards", async (req) => {
    const userId = userOf(req.headers);
    const b = SafeguardBody.parse(req.body);
    const now = Date.now();
    const u = store.get(userId, now);
    const r = applyChange(u.safeguards, {
      ...("dailyLossLimitCents" in b ? { dailyLossLimitCents: b.dailyLossLimitCents ?? null } : {}),
      ...("maxOrderCostCents" in b ? { maxOrderCostCents: b.maxOrderCostCents ?? null } : {}),
      ...(b.killSwitch != null ? { killSwitch: b.killSwitch } : {}),
      ...(b.coolOffHours ? { coolOffUntil: now + b.coolOffHours * 3_600_000 } : {}),
      ...(b.selfExcludeDays ? { selfExcludedUntil: now + b.selfExcludeDays * 86_400_000 } : {}),
    }, now);
    u.safeguards = r.applied;
    if (r.pending && r.effectiveAt) u.pending = { change: { ...(u.pending?.change ?? {}), ...r.pending }, effectiveAt: r.effectiveAt };
    await deps.audit.write(userId, "safeguards.change", { request: b, applied: r.applied, pending: r.pending });
    return { ...u.safeguards, pending: u.pending };
  });

  /** Net cash spent today (buys + fees - sells) from the user's Kalshi fills: a conservative loss proxy. */
  async function spentTodayCents() {
    const { fills } = await deps.kalshi.getFills({ min_ts: startOfEtDaySec(), limit: 200 });
    let c = 0;
    for (const f of fills) {
      const px = dollarsToCents(f.side === "no" ? f.no_price_dollars : f.yes_price_dollars);
      const n = Number(f.count_fp);
      c += (f.action === "sell" ? -1 : 1) * px * n + dollarsToCents(f.fee_cost);
    }
    return Math.max(0, c);
  }

  app.post("/v1/orders", async (req, reply) => {
    const userId = userOf(req.headers);
    const body = OrderBody.parse(req.body);
    const state = String(req.headers["x-emporion-state"] ?? "") || null; // from device location; server IP check TODO
    await deps.audit.write(userId, "order.attempt", { body, state });

    if (!isFinanceMarket(body.ticker)) return reply.code(404).send({ error: "not_listed" });
    const geo = checkState(state);
    if (!geo.allowed) {
      await deps.audit.write(userId, "geo.blocked", geo);
      return reply.code(451).send({ error: "location_blocked", ...geo });
    }

    const q = await quote(body);
    if ("error" in q) return reply.code(409).send(q);
    if (body.quotedTotalCents != null && body.action === "buy" && q.cost.totalCents > body.quotedTotalCents)
      return reply.code(409).send({ error: "price_moved", quote: q });

    const u = store.get(userId);
    const decision = checkOrder(u.safeguards, { action: body.action, totalCostCents: body.action === "buy" ? q.cost.totalCents : 0 }, body.action === "buy" ? await spentTodayCents() : 0);
    if (!decision.ok) {
      await deps.audit.write(userId, "order.blocked", decision);
      return reply.code(403).send({ error: "safeguard", ...decision });
    }

    const { bookSide, yesPriceCents } = toYesBook(body.side, body.action, q.priceCents);
    const order = {
      ticker: body.ticker,
      client_order_id: randomUUID(),
      side: bookSide,
      count: String(body.count),
      price: (yesPriceCents / 100).toFixed(2),
      time_in_force: body.type === "market" ? ("immediate_or_cancel" as const) : ("good_till_canceled" as const),
      self_trade_prevention_type: "taker_at_cross" as const,
      ...(body.action === "sell" ? { reduce_only: true } : {}),
    };
    try {
      const placed = await deps.kalshi.createOrder(order);
      await deps.audit.write(userId, "order.placed", { request: order, response: placed, quote: q });
      return { order: placed, quote: q };
    } catch (e) {
      await deps.audit.write(userId, "order.error", { request: order, error: String(e) });
      throw e;
    }
  });

  app.delete("/v1/orders/:id", async (req) => {
    const { id } = req.params as { id: string };
    const { ticker } = z.object({ ticker: z.string() }).parse(req.query);
    const r = await deps.kalshi.cancelOrder(id, ticker);
    await deps.audit.write(userOf(req.headers), "order.cancel", { cancel: id, ticker, response: r });
    return r;
  });

  return app;
}
