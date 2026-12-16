import { DEFAULT_SAFEGUARDS, type SafeguardSettings } from "@emporion/core";

/**
 * User state Emporion keeps. Note what is NOT here: no balances, no deposits, no ledger of
 * user money. Funds and positions live at the exchange partner (Letter 26-25 condition).
 * In-memory for now; Postgres before beta.
 */
export interface UserState {
  safeguards: SafeguardSettings;
  pending: { change: Partial<SafeguardSettings>; effectiveAt: number } | null;
}

export class Store {
  private users = new Map<string, UserState>();
  get(userId: string, now = Date.now()): UserState {
    let u = this.users.get(userId);
    if (!u) {
      u = { safeguards: { ...DEFAULT_SAFEGUARDS }, pending: null };
      this.users.set(userId, u);
    }
    if (u.pending && now >= u.pending.effectiveAt) {
      u.safeguards = { ...u.safeguards, ...u.pending.change };
      u.pending = null;
    }
    return u;
  }
}
