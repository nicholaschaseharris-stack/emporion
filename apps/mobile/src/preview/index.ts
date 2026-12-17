// Preview data layer: real Kalshi demo data captured by `pnpm --filter @emporion/api snapshot`.
// Used when EXPO_PUBLIC_PREVIEW=1 (hosted web preview with no API). Orders are simulated, never sent.
import snapshot from "./snapshot.json";
import { allInCost } from "@emporion/kalshi/src/fees";
import type { Api, MarketDetail, MarketSummary, OrderInput, Portfolio, Quote, Safeguards } from "../api";
import { ApiError } from "../errors";

const snap = snapshot as unknown as {
  capturedAt: string;
  markets: MarketSummary[];
  details: Record<string, MarketDetail>;
  history: Record<string, { points: { ts: number; cents: number }[] }>;
  portfolio: Portfolio | null;
};

let safeguards: Safeguards = { dailyLossLimitCents: 10_000, maxOrderCostCents: 5_000, killSwitch: false, coolOffUntil: null, selfExcludedUntil: null, pending: null };
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 180));

function quote(o: OrderInput): Quote {
  const d = snap.details[o.ticker];
  if (!d) throw new ApiError(404, { error: "not_listed" });
  const asks = o.side === "yes" ? d.book.yesAsks : d.book.yesBids.map((l) => ({ priceCents: 100 - l.priceCents, size: l.size }));
  let price = o.priceCents ?? 0, taker = false;
  if (o.type === "market") {
    let left = o.count;
    for (const l of asks) { left -= Math.min(left, l.size); price = l.priceCents; if (!left) break; }
    if (left > 0 || !price) throw new ApiError(409, { error: "insufficient_liquidity" });
    taker = true;
  } else taker = asks[0] != null && price >= asks[0].priceCents;
  const cost = allInCost({ priceCents: price, count: o.count, taker, feeType: d.fee.type, feeMultiplier: d.fee.multiplier });
  return { priceCents: price, taker, cost, spreadCents: d.book.spreadCents };
}

export const previewApi: Api = {
  preview: { capturedAt: snap.capturedAt },
  markets: (u) => wait({ markets: snap.markets.filter((m) => !u || m.underlying === u) }),
  market: (t) => (snap.details[t] ? wait(snap.details[t]!) : Promise.reject(new ApiError(404, { error: "not_listed" }))),
  history: (t) => wait({ ticker: t, points: snap.history[t]?.points ?? [] }),
  quote: async (o) => wait(quote(o)),
  order: async (o, state) => {
    if (!state || state === "UT") throw new ApiError(451, { error: "location_blocked", reason: "state_blocked", state });
    const q = quote(o);
    if (o.action === "buy" && safeguards.killSwitch) throw new ApiError(403, { error: "safeguard", reason: "kill_switch", detail: "Kill switch is on" });
    if (o.action === "buy" && safeguards.maxOrderCostCents != null && q.cost.totalCents > safeguards.maxOrderCostCents)
      throw new ApiError(403, { error: "safeguard", reason: "max_order_cost", detail: "Order exceeds your max order size" });
    return wait({ order: { order_id: "preview", fill_count: o.type === "market" ? String(o.count) : "0", remaining_count: o.type === "market" ? "0" : String(o.count) }, quote: q, simulated: true });
  },
  portfolio: () => wait(snap.portfolio ?? { balanceCents: 10_000, portfolioValueCents: 0, positions: [], settlements: [], custodyNote: "Preview: shows the Kalshi demo account. Funds stay at Kalshi, never with Emporion." }),
  safeguards: () => wait(safeguards),
  setSafeguards: async (b) => {
    const now = Date.now();
    const next = { ...safeguards };
    let pending: Record<string, unknown> | null = null;
    if (b.killSwitch === true) next.killSwitch = true;
    if (b.killSwitch === false && safeguards.killSwitch) pending = { killSwitch: false };
    for (const k of ["dailyLossLimitCents", "maxOrderCostCents"] as const) {
      if (b[k] === undefined) continue;
      const v = b[k] ?? null, c = safeguards[k];
      if (v != null && (c == null || v <= c)) next[k] = v; else pending = { ...(pending ?? {}), [k]: v };
    }
    if (b.coolOffHours) next.coolOffUntil = now + b.coolOffHours * 3_600_000;
    if (b.selfExcludeDays) next.selfExcludedUntil = now + b.selfExcludeDays * 86_400_000;
    next.pending = pending ? { change: pending, effectiveAt: now + 86_400_000 } : safeguards.pending;
    safeguards = next;
    return wait(safeguards);
  },
};
