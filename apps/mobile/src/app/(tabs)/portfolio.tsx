import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { api } from "../../api";
import { Card, ErrorNote, H2, Loading, Meta, Num } from "../../components/ui";
import { useAsync } from "../../components/useAsync";
import { c, money } from "../../theme";

const d2c = (d?: string) => Math.round(Number(d ?? 0) * 100);

export default function Portfolio() {
  const { data, error, loading, reload } = useAsync(() => api.portfolio(), [], 10_000);
  if (loading && !data) return <Loading />;
  if (!data) return <View style={{ padding: 16 }}><ErrorNote error={error ?? "Could not load portfolio"} onRetry={reload} /></View>;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 640, width: "100%", alignSelf: "center" }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={c.gold} />}>
      <Card featured>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <View>
            <Meta>Cash at Kalshi</Meta>
            <Num size={40}>{money(data.balanceCents)}</Num>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Meta>Positions value</Meta>
            <Num size={28}>{money(data.portfolioValueCents)}</Num>
          </View>
        </View>
        <Meta style={{ marginTop: 8 }}>{data.custodyNote}</Meta>
      </Card>

      <H2>Open positions</H2>
      {data.positions.length === 0 ? <Meta style={{ marginBottom: 14 }}>No open positions.</Meta> : data.positions.map((p) => {
        const n = Number(p.position_fp);
        return (
          <Card key={p.ticker}>
            <Text onPress={() => router.push(`/market/${encodeURIComponent(p.ticker)}`)} style={{ fontWeight: "600", color: c.ink }}>{p.ticker}</Text>
            <Meta>
              <Text style={{ color: n > 0 ? c.yes : c.no, fontWeight: "700" }}>{Math.abs(n)} {n > 0 ? "YES" : "NO"}</Text>
              {"  "}· exposure {money(d2c(p.market_exposure_dollars))} · realized {money(d2c(p.realized_pnl_dollars))} · fees {money(d2c(p.fees_paid_dollars))}
            </Meta>
          </Card>
        );
      })}

      <H2>Settlement history</H2>
      {data.settlements.length === 0 ? <Meta>No settlements yet.</Meta> : data.settlements.map((s) => (
        <Card key={s.ticker + s.settled_time}>
          <Text style={{ fontWeight: "600", color: c.ink }}>{s.ticker}</Text>
          <Meta>Result {s.market_result.toUpperCase()} · paid {money(d2c(s.revenue_dollars))} · {new Date(s.settled_time).toLocaleDateString()}</Meta>
        </Card>
      ))}
    </ScrollView>
  );
}
