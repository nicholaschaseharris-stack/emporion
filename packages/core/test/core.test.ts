import { describe, expect, it } from "vitest";
import { applyChange, checkOrder, checkState, DEFAULT_SAFEGUARDS, LOOSEN_DELAY_MS } from "../src/index.js";

describe("geofence", () => {
  it("blocks Utah, unknown and non-US", () => {
    expect(checkState("UT")).toEqual({ allowed: false, reason: "state_blocked", state: "UT" });
    expect(checkState(null).allowed).toBe(false);
    expect(checkState("ON").allowed).toBe(false);
    expect(checkState("ny").allowed).toBe(true);
  });
});

describe("safeguards", () => {
  const now = 1_000_000;
  it("blocks buys on kill switch but allows closing sells", () => {
    const s = { ...DEFAULT_SAFEGUARDS, killSwitch: true };
    expect(checkOrder(s, { action: "buy", totalCostCents: 100 }, 0, now)).toMatchObject({ ok: false, reason: "kill_switch" });
    expect(checkOrder(s, { action: "sell", totalCostCents: 0 }, 0, now).ok).toBe(true);
  });
  it("enforces daily loss and order size", () => {
    expect(checkOrder(DEFAULT_SAFEGUARDS, { action: "buy", totalCostCents: 6000 }, 0, now)).toMatchObject({ reason: "max_order_cost" });
    expect(checkOrder(DEFAULT_SAFEGUARDS, { action: "buy", totalCostCents: 2000 }, 9000, now)).toMatchObject({ reason: "daily_loss_limit" });
    expect(checkOrder(DEFAULT_SAFEGUARDS, { action: "buy", totalCostCents: 2000 }, 0, now).ok).toBe(true);
  });
  it("respects cool-off and self-exclusion", () => {
    expect(checkOrder({ ...DEFAULT_SAFEGUARDS, coolOffUntil: now + 1 }, { action: "buy", totalCostCents: 1 }, 0, now)).toMatchObject({ reason: "cool_off" });
    expect(checkOrder({ ...DEFAULT_SAFEGUARDS, selfExcludedUntil: now + 1 }, { action: "buy", totalCostCents: 1 }, 0, now)).toMatchObject({ reason: "self_excluded" });
  });
  it("applies stricter changes now and delays looser ones", () => {
    const r = applyChange(DEFAULT_SAFEGUARDS, { dailyLossLimitCents: 5000, maxOrderCostCents: 99_000, killSwitch: true }, now);
    expect(r.applied.dailyLossLimitCents).toBe(5000);
    expect(r.applied.killSwitch).toBe(true);
    expect(r.pending).toEqual({ maxOrderCostCents: 99_000 });
    expect(r.effectiveAt).toBe(now + LOOSEN_DELAY_MS);
    const off = applyChange(r.applied, { killSwitch: false }, now);
    expect(off.applied.killSwitch).toBe(true);
    expect(off.pending).toEqual({ killSwitch: false });
  });
  it("never shortens self-exclusion", () => {
    const s = { ...DEFAULT_SAFEGUARDS, selfExcludedUntil: now + 1000 };
    expect(applyChange(s, { selfExcludedUntil: now + 10 }, now).applied.selfExcludedUntil).toBe(now + 1000);
  });
});
