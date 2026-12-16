/**
 * All-in cost for an order ticket. All money math is in integer cents.
 *
 * Kalshi trading fee (general schedule): ceil_to_cent(rate * C * P * (1 - P)) * fee_multiplier,
 * where P is price in dollars and C the contract count. Taker rate 0.07; maker rate 0.0175 on
 * series with maker fees, else 0. Confirm the schedule with Kalshi before launch.
 */
export const KALSHI_TAKER_RATE = 0.07;
export const KALSHI_MAKER_RATE = 0.0175;

export function kalshiFeeCents(opts: {
  priceCents: number;
  count: number;
  taker: boolean;
  feeType?: string;
  feeMultiplier?: number;
}): number {
  const { priceCents, count, taker, feeType = "quadratic", feeMultiplier = 1 } = opts;
  assertPrice(priceCents);
  if (!Number.isInteger(count) || count <= 0) throw new Error("count must be a positive integer");
  const rate = taker ? KALSHI_TAKER_RATE : feeType === "quadratic_with_maker_fees" ? KALSHI_MAKER_RATE : 0;
  if (rate === 0) return 0;
  const p = priceCents / 100;
  // fee in dollars, rounded UP to the next cent; tiny epsilon guards float noise
  const raw = rate * count * p * (1 - p) * 100;
  return Math.ceil(raw * feeMultiplier - 1e-9);
}

export interface AllInCost {
  contractsCents: number;
  exchangeFeeCents: number;
  emporionFeeCents: number;
  totalCents: number;
  maxPayoutCents: number;
  maxProfitCents: number;
}

/** Emporion's own fee is pending counsel review (Letter 26-25); default 0. */
export function allInCost(opts: {
  priceCents: number;
  count: number;
  taker: boolean;
  feeType?: string;
  feeMultiplier?: number;
  emporionFeePerContractCents?: number;
}): AllInCost {
  const contractsCents = opts.priceCents * opts.count;
  const exchangeFeeCents = kalshiFeeCents(opts);
  const emporionFeeCents = (opts.emporionFeePerContractCents ?? 0) * opts.count;
  const totalCents = contractsCents + exchangeFeeCents + emporionFeeCents;
  const maxPayoutCents = 100 * opts.count;
  return {
    contractsCents,
    exchangeFeeCents,
    emporionFeeCents,
    totalCents,
    maxPayoutCents,
    maxProfitCents: maxPayoutCents - totalCents,
  };
}

export function dollarsToCents(d: string | number): number {
  return Math.round(Number(d) * 100);
}

export function centsToDollars(c: number): string {
  const sign = c < 0 ? "-" : "";
  const a = Math.abs(c);
  return `${sign}$${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}`;
}

function assertPrice(p: number) {
  if (!Number.isInteger(p) || p < 1 || p > 99) throw new Error("price must be 1-99 cents");
}
