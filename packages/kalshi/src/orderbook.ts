import type { Orderbook } from "./types.js";
import { dollarsToCents } from "./fees.js";

export interface Level { priceCents: number; size: number }
export interface Book {
  yesBids: Level[]; // best first
  yesAsks: Level[]; // best (lowest) first; derived from NO bids
  spreadCents: number | null;
}

/** Kalshi returns bids only. A NO bid at p is a YES ask at 100 - p. */
export function normalizeBook(ob: Orderbook): Book {
  const toLevels = (rows?: [string, string][]) =>
    (rows ?? []).map(([p, s]) => ({ priceCents: dollarsToCents(p), size: Number(s) }));
  const yesBids = toLevels(ob.yes_dollars).sort((a, b) => b.priceCents - a.priceCents);
  const yesAsks = toLevels(ob.no_dollars)
    .map((l) => ({ priceCents: 100 - l.priceCents, size: l.size }))
    .sort((a, b) => a.priceCents - b.priceCents);
  const bb = yesBids[0]?.priceCents;
  const ba = yesAsks[0]?.priceCents;
  return { yesBids, yesAsks, spreadCents: bb != null && ba != null ? ba - bb : null };
}

/** Walk the book to estimate the average fill for a marketable buy of YES (or NO). */
export function estimateFill(book: Book, side: "yes" | "no", count: number) {
  const asks = side === "yes" ? book.yesAsks : book.yesBids.map((l) => ({ priceCents: 100 - l.priceCents, size: l.size }));
  let left = count, cost = 0, worst = 0;
  for (const l of asks) {
    const take = Math.min(left, l.size);
    cost += take * l.priceCents;
    worst = l.priceCents;
    left -= take;
    if (left === 0) break;
  }
  return { filled: count - left, unfilled: left, costCents: cost, worstPriceCents: worst || null };
}

/** Maps an Emporion (side, action, price-of-that-side) to Kalshi's v2 single YES book. */
export function toYesBook(side: "yes" | "no", action: "buy" | "sell", priceCents: number): { bookSide: "bid" | "ask"; yesPriceCents: number } {
  const yesPriceCents = side === "yes" ? priceCents : 100 - priceCents;
  const bookSide = (side === "yes") === (action === "buy") ? "bid" : "ask";
  return { bookSide, yesPriceCents };
}
