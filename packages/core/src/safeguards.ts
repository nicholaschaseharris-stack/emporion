/**
 * Responsible-trading safeguards, enforced server-side before any order reaches the exchange.
 * Users can always make limits stricter instantly; loosening waits LOOSEN_DELAY_MS.
 */
export const LOOSEN_DELAY_MS = 24 * 60 * 60 * 1000;

export interface SafeguardSettings {
  dailyLossLimitCents: number | null; // null = no limit
  maxOrderCostCents: number | null;
  killSwitch: boolean; // blocks new opening orders immediately
  coolOffUntil: number | null; // epoch ms
  selfExcludedUntil: number | null; // epoch ms; cannot be shortened
}

export const DEFAULT_SAFEGUARDS: SafeguardSettings = {
  dailyLossLimitCents: 10_000,
  maxOrderCostCents: 5_000,
  killSwitch: false,
  coolOffUntil: null,
  selfExcludedUntil: null,
};

export interface OrderIntent {
  action: "buy" | "sell";
  totalCostCents: number; // all-in cost for buys; 0 for sells
}

export type SafeguardBlock =
  | "self_excluded" | "cool_off" | "kill_switch" | "daily_loss_limit" | "max_order_cost";

export type SafeguardDecision = { ok: true } | { ok: false; reason: SafeguardBlock; detail: string };

/**
 * `realizedLossTodayCents` is a positive number for losses (net realized P&L today, ET day).
 * Sells (closing) are always allowed because they reduce risk; every block applies to buys only.
 */
export function checkOrder(
  s: SafeguardSettings,
  intent: OrderIntent,
  realizedLossTodayCents: number,
  now = Date.now(),
): SafeguardDecision {
  const opening = intent.action === "buy";
  if (!opening) return { ok: true };
  if (s.selfExcludedUntil && now < s.selfExcludedUntil)
    return { ok: false, reason: "self_excluded", detail: `Self-excluded until ${new Date(s.selfExcludedUntil).toISOString()}` };
  if (s.coolOffUntil && now < s.coolOffUntil)
    return { ok: false, reason: "cool_off", detail: `Cool-off until ${new Date(s.coolOffUntil).toISOString()}` };
  if (s.killSwitch) return { ok: false, reason: "kill_switch", detail: "Kill switch is on" };
  if (s.maxOrderCostCents != null && intent.totalCostCents > s.maxOrderCostCents)
    return { ok: false, reason: "max_order_cost", detail: "Order exceeds your max order size" };
  if (s.dailyLossLimitCents != null && realizedLossTodayCents + intent.totalCostCents > s.dailyLossLimitCents)
    return { ok: false, reason: "daily_loss_limit", detail: "Order could push today's loss past your daily limit" };
  return { ok: true };
}

/** Applies a settings change. Stricter changes apply now; looser ones are scheduled. */
export function applyChange(
  current: SafeguardSettings,
  next: Partial<SafeguardSettings>,
  now = Date.now(),
): { applied: SafeguardSettings; pending: Partial<SafeguardSettings> | null; effectiveAt: number | null } {
  const applied = { ...current };
  const pending: Partial<SafeguardSettings> = {};
  const limit = (k: "dailyLossLimitCents" | "maxOrderCostCents") => {
    if (!(k in next)) return;
    const v = next[k] ?? null, c = current[k];
    const stricter = v != null && (c == null || v <= c);
    if (stricter) applied[k] = v; else pending[k] = v;
  };
  limit("dailyLossLimitCents");
  limit("maxOrderCostCents");
  if (next.killSwitch === true) applied.killSwitch = true;
  if (next.killSwitch === false && current.killSwitch) pending.killSwitch = false;
  if (next.coolOffUntil && (!current.coolOffUntil || next.coolOffUntil > current.coolOffUntil)) applied.coolOffUntil = next.coolOffUntil;
  if (next.selfExcludedUntil && (!current.selfExcludedUntil || next.selfExcludedUntil > current.selfExcludedUntil))
    applied.selfExcludedUntil = next.selfExcludedUntil;
  const has = Object.keys(pending).length > 0;
  return { applied, pending: has ? pending : null, effectiveAt: has ? now + LOOSEN_DELAY_MS : null };
}
