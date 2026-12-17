import { useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { api, type MarketSummary, type Underlying } from "../../api";
import { TickerTape } from "../../components/Brand";
import { ChanceChart } from "../../components/Chart";
import { Sparkline } from "../../components/Sparkline";
import { Chip, Coin, ErrorNote, GreekKey, Loading, Meta, Num } from "../../components/ui";
import { useAsync } from "../../components/useAsync";
import { c, chanceOf, cleanTitle, f, pct, shadow } from "../../theme";

const FILTERS: { key?: Underlying; label: string }[] = [
  { label: "All" }, { key: "SPX", label: "S&P 500" }, { key: "NDX", label: "Nasdaq" }, { key: "BTC", label: "Bitcoin" },
  { key: "ETH", label: "Ether" }, { key: "FED", label: "Fed" }, { key: "CPI", label: "CPI" },
];


const closes = (iso: string) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function Markets() {
  const [u, setU] = useState<Underlying | undefined>();
  const { data, error, loading, reload } = useAsync(() => api.markets(u), [u], 5000);
  const all = useAsync(() => api.markets(), [], 15000);
  const list = data?.markets ?? [];
  // Hero: the tightest two-sided market (most tradable), then most volume.
  const spread = (m: MarketSummary) => (m.yesBidCents != null && m.yesAskCents != null ? m.yesAskCents - m.yesBidCents : 999);
  const hero = [...list].sort((a, b) => spread(a) - spread(b) || b.volume24h - a.volume24h)[0];
  const rest = list.filter((m) => m !== hero);
  return (
    <View style={{ flex: 1 }}>
      <TickerTape markets={all.data?.markets ?? []} />
      {api.preview ? (
        <Text style={st.banner}>Preview with real Kalshi demo prices from {new Date(api.preview.capturedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Orders are simulated.</Text>
      ) : null}
      {loading && !data ? <Loading /> : error && !data ? <View style={{ padding: 16 }}><ErrorNote error={error} onRetry={reload} /></View> : (
        <FlatList
          data={rest}
          keyExtractor={(m) => m.ticker}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, maxWidth: 640, width: "100%", alignSelf: "center" }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={c.gold} />}
          ListHeaderComponent={
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12 }}>
                {FILTERS.map((x) => <Chip key={x.label} label={x.label} on={u === x.key} onPress={() => setU(x.key)} />)}
              </ScrollView>
              {hero ? <Hero m={hero} /> : <Meta style={{ textAlign: "center", marginTop: 30 }}>No open markets in this group right now.</Meta>}
              {rest.length ? <Text style={st.section}>More markets</Text> : null}
            </View>
          }
          renderItem={({ item }) => <MarketCard m={item} />}
        />
      )}
    </View>
  );
}

function Hero({ m }: { m: MarketSummary }) {
  const { width } = useWindowDimensions();
  const h = useAsync(() => api.history(m.ticker), [m.ticker], 60_000);
  const chance = chanceOf(m);
  const w = Math.min(width, 640) - 32 - 34;
  return (
    <Pressable onPress={() => router.push(`/market/${encodeURIComponent(m.ticker)}`)} style={({ pressed }) => [st.hero, pressed && { transform: [{ scale: 0.99 }] }]}>
      <View style={st.ring} />
      <Text style={st.kicker}>Tightest market · {m.underlying}</Text>
      <Text style={st.heroTitle}>{cleanTitle(m.title)}</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 6 }}>
        <Num size={56}>{chance != null ? `${chance}%` : "--"}</Num>
        <Meta style={{ marginBottom: 10 }}>chance · closes {closes(m.closeTime)}</Meta>
      </View>
      <ChanceChart points={h.data?.points ?? []} width={w} height={130} />
      <View style={st.px}>
        <Text style={[st.pxBox, { backgroundColor: c.yesBg, color: c.yes }]}>Buy Yes {pct(m.yesAskCents)}</Text>
        <Text style={[st.pxBox, { backgroundColor: c.noBg, color: c.no }]}>Buy No {pct(m.yesBidCents != null ? 100 - m.yesBidCents : null)}</Text>
      </View>
    </Pressable>
  );
}

function MarketCard({ m }: { m: MarketSummary }) {
  const h = useAsync(() => api.history(m.ticker), [m.ticker], 120_000);
  const chance = chanceOf(m);
  return (
    <Pressable onPress={() => router.push(`/market/${encodeURIComponent(m.ticker)}`)} style={({ pressed }) => [st.card, pressed && { transform: [{ scale: 0.99 }], borderColor: c.gold }]}>
      <View style={st.top}>
        <Coin label={m.underlying} />
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={2}>{cleanTitle(m.title)}</Text>
          <Meta>closes {closes(m.closeTime)}</Meta>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Num size={28}>{chance != null ? `${chance}%` : "--"}</Num>
          {h.data && h.data.points.length > 1 ? <Sparkline points={h.data.points.map((p) => p.cents)} width={64} height={22} /> : <Meta>chance</Meta>}
        </View>
      </View>
      <View style={st.px}>
        <Text style={[st.pxBox, { backgroundColor: c.yesBg, color: c.yes }]}>Yes {pct(m.yesAskCents)}</Text>
        <Text style={[st.pxBox, { backgroundColor: c.noBg, color: c.no }]}>No {pct(m.yesBidCents != null ? 100 - m.yesBidCents : null)}</Text>
      </View>
      <Meta style={{ marginTop: 6 }}>24h volume {Math.round(m.volume24h).toLocaleString()} · spread {m.yesAskCents != null && m.yesBidCents != null ? `${m.yesAskCents - m.yesBidCents}¢` : "--"}</Meta>
    </Pressable>
  );
}

const st = StyleSheet.create({
  banner: { backgroundColor: "#fff7de", color: c.goldDark, fontSize: 12, textAlign: "center", paddingVertical: 6, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: c.gold2 },
  hero: { borderWidth: 1, borderColor: c.gold, borderRadius: 20, padding: 16, backgroundColor: c.cream, overflow: "hidden", marginBottom: 6, ...shadow },
  ring: { position: "absolute", right: -40, top: -40, width: 150, height: 150, borderRadius: 75, borderWidth: 16, borderColor: "rgba(184,144,47,0.12)" },
  kicker: { fontFamily: f.displayMed, fontSize: 12, color: c.goldDark, letterSpacing: 1, marginBottom: 6 },
  heroTitle: { fontSize: 18, fontWeight: "600", color: c.ink, lineHeight: 24 },
  section: { fontFamily: f.display, fontSize: 15, letterSpacing: 1.2, color: c.ink, marginTop: 18, marginBottom: 10 },
  card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  top: { flexDirection: "row", gap: 12, alignItems: "center" },
  title: { fontWeight: "600", fontSize: 15, color: c.ink, lineHeight: 20 },
  px: { flexDirection: "row", gap: 8, marginTop: 10 },
  pxBox: { flex: 1, textAlign: "center", borderRadius: 8, paddingVertical: 7, fontWeight: "700", fontSize: 14, overflow: "hidden" },
});
