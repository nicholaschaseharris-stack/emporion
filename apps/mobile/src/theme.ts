// Marble and gold design tokens (from the Emporion demo).
export const c = {
  bg: "#f5f6f8",
  card: "#ffffff",
  ink: "#14171c",
  mut: "#6a727c",
  line: "#e4e6ea",
  gold: "#b8902f",
  gold2: "#e6c978",
  goldDark: "#8a6a1e",
  goldInk: "#1b1405",
  cream: "#fbf6e8",
  yes: "#2f7d55",
  no: "#b0403f",
  yesBg: "rgba(47,125,85,0.10)",
  noBg: "rgba(176,64,63,0.10)",
};

export const f = {
  display: "Cinzel_700Bold",
  displayMed: "Cinzel_500Medium",
  num: "CormorantGaramond_700Bold",
};

export const shadow = {
  shadowColor: "#785a14",
  shadowOpacity: 0.18,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

export const money = (cents: number | null | undefined) =>
  cents == null ? "--" : `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toFixed(2)}`;
export const pct = (cents: number | null | undefined) => (cents == null ? "--" : `${cents}¢`);

/** Kalshi strike titles use values like 6974.9999; show them as traders would (6,975). */
export function cleanTitle(t: string) {
  return t
    .replace(/(\d+)\.9{3,}\d*/g, (_, n) => (Number(n) + 1).toLocaleString("en-US"))
    .replace(/\b(\d{5,})(\.\d+)?\b/g, (_m, n, d) => Number(n).toLocaleString("en-US") + (d && !/^\.0+$/.test(d) ? d : ""))
    .replace(/\s+/g, " ")
    .trim();
}

/** Market-implied chance: bid/ask midpoint, else last trade, else whichever side exists. */
export const chanceOf = (m: { yesBidCents: number | null; yesAskCents: number | null; lastCents: number | null }) =>
  m.yesBidCents != null && m.yesAskCents != null ? Math.round((m.yesBidCents + m.yesAskCents) / 2) : m.lastCents ?? m.yesAskCents ?? m.yesBidCents;
