import { useEffect, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { ApiError, api, type OrderInput, type Quote } from "../../api";
import { Card, ErrorNote, GoldButton, H2, Loading, Meta, Num, RiskNote, Row } from "../../components/ui";
import { Sparkline } from "../../components/Sparkline";
import { ChanceChart } from "../../components/Chart";
import { sheet } from "../../components/Toast";
import { useAsync } from "../../components/useAsync";
import { currentState } from "../../location";
import { underlyingSeries } from "../../underlying";
import { c, chanceOf, cleanTitle, f, money, pct, shadow } from "../../theme";

export default function MarketScreen() {
  const { ticker } = useLocalSearchParams<{ ticker: string }>();
  const { width } = useWindowDimensions();
  const detail = useAsync(() => api.market(ticker), [ticker], 4000);
  const u = detail.data?.market.underlying;
  const chart = useAsync(() => (u && !api.preview ? underlyingSeries(u) : Promise.resolve(null)), [u], 30_000);
  const hist = useAsync(() => api.history(ticker), [ticker], 60_000);

  if (detail.loading && !detail.data) return <Loading />;
  if (!detail.data) return <View style={{ padding: 16 }}><ErrorNote error={detail.error ?? "Not found"} onRetry={detail.reload} /></View>;
  const { market: m, book, rules, contractTermsUrl } = detail.data;
  const maxSize = Math.max(1, ...book.yesBids.map((l) => l.size), ...book.yesAsks.map((l) => l.size));

  const chance = chanceOf(m);
  const cw = Math.min(width, 640) - 32 - 26;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, maxWidth: 640, width: "100%", alignSelf: "center" }}>
      <Stack.Screen options={{ title: m.underlying === "SPX" ? "S&P 500" : m.underlying === "NDX" ? "Nasdaq-100" : m.underlying === "BTC" ? "Bitcoin" : m.underlying === "ETH" ? "Ether" : m.underlying === "FED" ? "Fed" : "CPI" }} />
      <View style={s.hero}>
        <Text style={s.title}>{cleanTitle(m.title)}</Text>
        <Meta>{m.subtitle ? `${cleanTitle(m.subtitle)} · ` : ""}closes {new Date(m.closeTime).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</Meta>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 8 }}>
          <Num size={60}>{chance != null ? `${chance}%` : "--"}</Num>
          <Meta style={{ marginBottom: 12 }}>chance, from the order book</Meta>
        </View>
        <ChanceChart points={hist.data?.points ?? []} width={cw} />
        <Meta style={{ marginTop: 2 }}>Contract price, last 3 days (hourly). Data, not a recommendation.</Meta>
      </View>

      {api.preview ? null : <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
          <View>
            <Meta>{chart.data?.label ?? "Underlying"}</Meta>
            <Num size={28}>{chart.data?.last != null ? chart.data.last.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "--"}</Num>
          </View>
          <Meta style={{ maxWidth: 170, textAlign: "right" }}>{chart.data?.source ?? (api.preview ? "Live underlying feed shows in the app" : u === "SPX" || u === "NDX" ? "Index feed coming soon" : "No continuous underlying")}</Meta>
        </View>
        {chart.data && chart.data.points.length > 1 ? <Sparkline points={chart.data.points} width={cw} /> : null}
      </Card>}

      <Card>
        <H2>Order book</H2>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Meta>Yes bids</Meta>
            {book.yesBids.slice(0, 6).map((l) => <BookRow key={`b${l.priceCents}`} price={l.priceCents} size={l.size} max={maxSize} color={c.yes} />)}
          </View>
          <View style={{ flex: 1 }}>
            <Meta>Yes asks</Meta>
            {book.yesAsks.slice(0, 6).map((l) => <BookRow key={`a${l.priceCents}`} price={l.priceCents} size={l.size} max={maxSize} color={c.no} />)}
          </View>
        </View>
        <Meta style={{ marginTop: 6 }}>Spread {book.spreadCents != null ? `${book.spreadCents}¢` : "--"} · open interest {Math.round(m.openInterest).toLocaleString()}</Meta>
      </Card>

      <Ticket ticker={m.ticker} bestYesAsk={book.yesAsks[0]?.priceCents ?? null} bestYesBid={book.yesBids[0]?.priceCents ?? null} />

      <Card>
        <H2>Rules</H2>
        <Text style={{ color: c.ink, fontSize: 14, lineHeight: 20 }}>{rules}</Text>
        {contractTermsUrl ? <Text style={s.link} onPress={() => Linking.openURL(contractTermsUrl)}>Full contract terms</Text> : null}
      </Card>
    </ScrollView>
  );
}

function BookRow({ price, size, max, color }: { price: number; size: number; max: number; color: string }) {
  return (
    <View style={{ paddingVertical: 3 }}>
      <View style={[StyleSheet.absoluteFill, { width: `${(size / max) * 100}%`, backgroundColor: color, opacity: 0.12, borderRadius: 4, marginVertical: 2 }]} />
      <Text style={{ fontSize: 13, color: c.ink }}>{pct(price)}  <Text style={{ color: c.mut }}>{Math.round(size).toLocaleString()}</Text></Text>
    </View>
  );
}

function Ticket({ ticker, bestYesAsk, bestYesBid }: { ticker: string; bestYesAsk: number | null; bestYesBid: number | null }) {
  const [side, setSide] = useState<"yes" | "no">("yes");
  const [action, setAction] = useState<"buy" | "sell">("buy");
  const [type, setType] = useState<"market" | "limit">("limit");
  const [count, setCount] = useState("10");
  const [price, setPrice] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [qErr, setQErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Default limit price: join the best bid on the chosen side.
  useEffect(() => {
    const yesBid = bestYesBid, noBid = bestYesAsk != null ? 100 - bestYesAsk : null;
    const p = action === "buy" ? (side === "yes" ? yesBid : noBid) : side === "yes" ? (bestYesAsk ?? null) : (bestYesBid != null ? 100 - bestYesBid : null);
    if (p) setPrice(String(p));
  }, [side, action]); // eslint-disable-line react-hooks/exhaustive-deps

  const input: OrderInput | null = useMemo(() => {
    const n = parseInt(count, 10), p = parseInt(price, 10);
    if (!n || n < 1) return null;
    if (type === "limit" && (!p || p < 1 || p > 99)) return null;
    return { ticker, side, action, count: n, type, ...(type === "limit" ? { priceCents: p } : {}) };
  }, [ticker, side, action, count, price, type]);

  useEffect(() => {
    if (!input) { setQuote(null); return; }
    let live = true;
    const t = setTimeout(() => {
      api.quote(input).then((q) => { if (live) { setQuote(q); setQErr(null); } })
        .catch((e) => { if (live) { setQuote(null); setQErr(e instanceof ApiError && e.body.error === "insufficient_liquidity" ? "Not enough liquidity for that size." : String(e.message)); } });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [input]);

  async function submit() {
    if (!input || !quote) return;
    setBusy(true);
    try {
      const loc = api.preview ? { state: "NY" } : await currentState();
      if (!loc.state) { sheet({ title: "Location needed", body: ("error" in loc && loc.error) || "We could not confirm your state." }); return; }
      const r = await api.order({ ...input, quotedTotalCents: quote.cost.totalCents }, loc.state);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const filled = Number(r.order.fill_count), resting = Number(r.order.remaining_count);
      sheet({
        ok: true,
        title: r.simulated ? "Order simulated" : "Order sent to Kalshi",
        body: `${action === "buy" ? "Buy" : "Sell"} ${input.count} ${side.toUpperCase()} at ${quote.priceCents}¢. ${filled ? `Filled ${filled}. ` : ""}${resting ? `${resting} resting on the book. ` : ""}All-in ${money(quote.cost.totalCents)}.${r.simulated ? " Preview only: nothing was sent." : ""}`,
      });
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      const b = e instanceof ApiError ? e.body : {};
      const msg =
        b.error === "location_blocked" ? (b.reason === "state_blocked" ? `Trading is not available in ${String(b.state)} yet.` : "We could not confirm you are in an eligible US state.")
        : b.error === "safeguard" ? `${String(b.detail)}. Change this in Safeguards.`
        : b.error === "price_moved" ? "The price moved. Review the new total and try again."
        : e instanceof Error ? e.message : String(e);
      sheet({ title: "Order not sent", body: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card featured>
      <H2>Order ticket</H2>
      <Seg options={["buy", "sell"]} value={action} onChange={(v) => setAction(v as "buy" | "sell")} />
      <View style={{ flexDirection: "row", gap: 8, marginVertical: 8 }}>
        <SideBtn label={`Yes ${pct(bestYesAsk)}`} on={side === "yes"} color={c.yes} onPress={() => setSide("yes")} />
        <SideBtn label={`No ${pct(bestYesBid != null ? 100 - bestYesBid : null)}`} on={side === "no"} color={c.no} onPress={() => setSide("no")} />
      </View>
      <Seg options={["limit", "market"]} value={type} onChange={(v) => setType(v as "limit" | "market")} />
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        <Field label="Contracts" value={count} onChange={setCount} />
        {type === "limit" ? <Field label="Limit price (¢)" value={price} onChange={setPrice} /> : null}
      </View>

      <View style={s.box}>
        {quote ? (
          <>
            <Row k={`Contracts (${input?.count} × ${quote.priceCents}¢${type === "market" ? " worst" : ""})`} v={money(quote.cost.contractsCents)} />
            <Row k={`Kalshi fee${quote.taker ? " (taker)" : " (maker)"}`} v={money(quote.cost.exchangeFeeCents)} />
            <Row k="Emporion fee" v={money(quote.cost.emporionFeeCents)} />
            <Row k={action === "buy" ? "All-in cost" : "Est. proceeds before fees"} v={money(action === "buy" ? quote.cost.totalCents : quote.cost.contractsCents)} bold />
            {action === "buy" ? <Row k="Pays if right" v={money(quote.cost.maxPayoutCents)} /> : null}
          </>
        ) : (
          <Meta>{qErr ?? "Enter an order to see the all-in cost."}</Meta>
        )}
      </View>
      <GoldButton title={`${action === "buy" ? "Buy" : "Sell"} ${side.toUpperCase()}`} onPress={submit} disabled={!quote} loading={busy} />
      <RiskNote />
    </Card>
  );
}

function Seg({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={[s.segBtn, value === o && s.segOn]}>
          <Text style={[{ fontFamily: f.displayMed, fontSize: 13, color: c.mut, letterSpacing: 1 }, value === o && { color: c.goldDark }]}>{o.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function SideBtn({ label, on, color, onPress }: { label: string; on: boolean; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.side, on && { borderColor: color, backgroundColor: color === c.yes ? c.yesBg : c.noBg }]}>
      <Text style={{ fontWeight: "700", color: on ? color : c.ink }}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Meta>{label}</Meta>
      <TextInput value={value} onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={s.input} />
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "700", color: c.ink, lineHeight: 26, marginBottom: 4 },
  hero: { borderWidth: 1, borderColor: c.gold, borderRadius: 20, padding: 14, backgroundColor: c.cream, marginBottom: 10, ...shadow },
  link: { color: c.goldDark, fontWeight: "700", marginTop: 8 },
  box: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, marginVertical: 10 },
  seg: { flexDirection: "row", gap: 6 },
  segBtn: { borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: c.card },
  segOn: { borderColor: c.gold, backgroundColor: "#fff7de" },
  side: { flex: 1, alignItems: "center", paddingVertical: 11, borderRadius: 10, borderWidth: 2, borderColor: c.line, backgroundColor: c.card },
  input: { borderWidth: 1, borderColor: c.line, borderRadius: 10, backgroundColor: c.card, padding: 12, fontSize: 18, fontWeight: "600", color: c.ink, marginTop: 4 },
});
