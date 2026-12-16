import { useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { api, type MarketSummary, type Underlying } from "../../api";
import { Chip, Coin, ErrorNote, GreekKey, Loading, Meta, Num } from "../../components/ui";
import { useAsync } from "../../components/useAsync";
import { c, pct, shadow } from "../../theme";

const FILTERS: { key?: Underlying; label: string }[] = [
  { label: "All" }, { key: "SPX", label: "S&P 500" }, { key: "NDX", label: "Nasdaq" }, { key: "BTC", label: "Bitcoin" },
  { key: "ETH", label: "Ether" }, { key: "FED", label: "Fed" }, { key: "CPI", label: "CPI" },
];

export default function Markets() {
  const [u, setU] = useState<Underlying | undefined>();
  const { data, error, loading, reload } = useAsync(() => api.markets(u), [u], 5000);
  return (
    <View style={{ flex: 1 }}>
      <GreekKey width={500} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12 }}>
          {FILTERS.map((x) => <Chip key={x.label} label={x.label} on={u === x.key} onPress={() => setU(x.key)} />)}
        </ScrollView>
      </View>
      {loading && !data ? <Loading /> : error && !data ? <View style={{ padding: 16 }}><ErrorNote error={error} onRetry={reload} /></View> : (
        <FlatList
          data={data?.markets ?? []}
          keyExtractor={(m) => m.ticker}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={c.gold} />}
          ListEmptyComponent={<Meta style={{ textAlign: "center", marginTop: 30 }}>No open markets right now.</Meta>}
          renderItem={({ item, index }) => <MarketCard m={item} featured={index === 0} />}
        />
      )}
    </View>
  );
}

function MarketCard({ m, featured }: { m: MarketSummary; featured?: boolean }) {
  const mid = m.yesBidCents != null && m.yesAskCents != null ? Math.round((m.yesBidCents + m.yesAskCents) / 2) : m.lastCents;
  return (
    <Pressable onPress={() => router.push(`/market/${encodeURIComponent(m.ticker)}`)} style={({ pressed }) => [st.card, featured && st.featured, pressed && { transform: [{ scale: 0.99 }] }]}>
      <View style={st.top}>
        <Coin label={m.underlying} />
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={2}>{m.title}</Text>
          <Meta>{m.subtitle} · closes {new Date(m.closeTime).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</Meta>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Num size={featured ? 40 : 28}>{mid != null ? `${mid}%` : "--"}</Num>
          <Meta>chance</Meta>
        </View>
      </View>
      <View style={st.px}>
        <Text style={[st.pxBox, { backgroundColor: c.yesBg, color: c.yes }]}>Yes {pct(m.yesAskCents)}</Text>
        <Text style={[st.pxBox, { backgroundColor: c.noBg, color: c.no }]}>No {pct(m.yesBidCents != null ? 100 - m.yesBidCents : null)}</Text>
      </View>
      <Meta style={{ marginTop: 6 }}>24h vol {Math.round(m.volume24h).toLocaleString()} · spread {m.yesAskCents != null && m.yesBidCents != null ? `${m.yesAskCents - m.yesBidCents}¢` : "--"}</Meta>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  featured: { borderColor: c.gold, backgroundColor: c.cream, borderRadius: 18, padding: 16, ...shadow },
  top: { flexDirection: "row", gap: 12, alignItems: "center" },
  title: { fontWeight: "600", fontSize: 15, color: c.ink, lineHeight: 20 },
  px: { flexDirection: "row", gap: 8, marginTop: 10 },
  pxBox: { flex: 1, textAlign: "center", borderRadius: 8, paddingVertical: 6, fontWeight: "600", fontSize: 14, overflow: "hidden" },
});
