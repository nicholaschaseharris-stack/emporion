/**
 * State geofence. Default deny: a state trades only if it is not blocked.
 * UT is blocked until a written opinion from Utah counsel (launch plan gate).
 * PARTNER_BLOCKED mirrors whatever the exchange partner blocks; update from partner terms.
 */
export const EMPORION_BLOCKED: ReadonlySet<string> = new Set(["UT"]);
export const PARTNER_BLOCKED: ReadonlySet<string> = new Set<string>([]);

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN",
  "MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA",
  "WV","WI","WY",
] as const;

export type GeoDecision = { allowed: true } | { allowed: false; reason: "unknown_location" | "not_us" | "state_blocked"; state?: string };

export function checkState(state: string | null | undefined): GeoDecision {
  if (!state) return { allowed: false, reason: "unknown_location" };
  const s = state.toUpperCase();
  if (!(US_STATES as readonly string[]).includes(s)) return { allowed: false, reason: "not_us", state: s };
  if (EMPORION_BLOCKED.has(s) || PARTNER_BLOCKED.has(s)) return { allowed: false, reason: "state_blocked", state: s };
  return { allowed: true };
}
