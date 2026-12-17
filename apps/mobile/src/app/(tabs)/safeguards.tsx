import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { api, type Safeguards } from "../../api";
import { Card, ErrorNote, GoldButton, H2, Loading, Meta } from "../../components/ui";
import { useAsync } from "../../components/useAsync";
import { c, money } from "../../theme";
import { sheet, toast } from "../../components/Toast";

export default function SafeguardsScreen() {
  const { data, error, loading, reload } = useAsync(() => api.safeguards(), []);
  const [s, setS] = useState<Safeguards | null>(null);
  const cur = s ?? data;
  if (loading && !cur) return <Loading />;
  if (!cur) return <View style={{ padding: 16 }}><ErrorNote error={error ?? "Could not load"} onRetry={reload} /></View>;

  const save = async (b: Parameters<typeof api.setSafeguards>[0], msg?: string) => {
    try {
      const r = await api.setSafeguards(b);
      setS(r);
      if (r.pending) sheet({ title: "Scheduled", body: `Loosening a safeguard takes effect ${new Date(r.pending.effectiveAt).toLocaleString()}. Stricter settings always apply at once.` });
      else if (msg) toast(msg);
    } catch (e) {
      sheet({ title: "Not saved", body: e instanceof Error ? e.message : String(e) });
    }
  };

  const now = Date.now();
  const coolOn = cur.coolOffUntil != null && cur.coolOffUntil > now;
  const exclOn = cur.selfExcludedUntil != null && cur.selfExcludedUntil > now;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 640, width: "100%", alignSelf: "center" }}>
      <Pressable onPress={() => save({ killSwitch: !cur.killSwitch }, cur.killSwitch ? undefined : "Kill switch on. New buys are blocked.")} style={[st.sw, cur.killSwitch && { borderColor: c.no }]}>
        <View style={{ flex: 1 }}>
          <Text style={st.swTitle}>Kill switch</Text>
          <Meta>Blocks every new buy at once. Selling to close stays open. Turning it off waits 24 hours.</Meta>
        </View>
        <View style={[st.tgl, cur.killSwitch && { backgroundColor: c.no }]}><View style={[st.knob, cur.killSwitch && { transform: [{ translateX: 20 }] }]} /></View>
      </Pressable>

      <Card>
        <H2>Limits</H2>
        <Limit label="Daily loss limit" cents={cur.dailyLossLimitCents} onSave={(v) => save({ dailyLossLimitCents: v }, "Daily loss limit updated.")} />
        <Limit label="Max cost per order" cents={cur.maxOrderCostCents} onSave={(v) => save({ maxOrderCostCents: v }, "Max order size updated.")} />
        <Meta style={{ marginTop: 6 }}>Lower limits apply now. Higher limits apply after 24 hours.</Meta>
      </Card>

      <Card>
        <H2>Take a break</H2>
        <Meta>{coolOn ? `Cool-off until ${new Date(cur.coolOffUntil!).toLocaleString()}` : "Pause new buys for a set time."}</Meta>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {[24, 72, 168].map((h) => <Small key={h} label={h === 168 ? "7 days" : `${h / 24} day${h > 24 ? "s" : ""}`} onPress={() => save({ coolOffHours: h }, "Cool-off started.")} />)}
        </View>
      </Card>

      <Card>
        <H2>Self-exclusion</H2>
        <Meta>{exclOn ? `Excluded until ${new Date(cur.selfExcludedUntil!).toLocaleDateString()}. This cannot be shortened.` : "Block all new buys for months or years. This cannot be undone early."}</Meta>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {[{ d: 180, l: "6 months" }, { d: 365, l: "1 year" }, { d: 1825, l: "5 years" }].map((x) => (
            <Small key={x.d} label={x.l} onPress={() => sheet({ title: "Self-exclude?", body: `No new buys for ${x.l}. You cannot reverse this.`, confirm: { label: "Exclude me", onConfirm: () => save({ selfExcludeDays: x.d }, "Self-exclusion is on.") } })} />
          ))}
        </View>
      </Card>

      {cur.pending ? <Meta>Pending change takes effect {new Date(cur.pending.effectiveAt).toLocaleString()}.</Meta> : null}
      <Text onPress={() => router.push("/disclosures")} style={{ color: c.goldDark, fontWeight: "700", marginTop: 12 }}>Risk disclosures and help</Text>
    </ScrollView>
  );
}

function Limit({ label, cents, onSave }: { label: string; cents: number | null; onSave: (v: number) => void }) {
  const [v, setV] = useState(cents != null ? String(cents / 100) : "");
  const n = Math.round(Number(v) * 100);
  return (
    <View style={{ marginBottom: 10 }}>
      <Meta>{label} (now {money(cents)})</Meta>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
        <TextInput value={v} onChangeText={(t) => setV(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="$" style={st.input} />
        <View style={{ width: 100 }}><GoldButton title="Set" onPress={() => n > 0 && onSave(n)} disabled={!(n > 0)} /></View>
      </View>
    </View>
  );
}

function Small({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.small}>
      <Text style={{ color: c.goldDark, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  sw: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, marginBottom: 12 },
  swTitle: { fontWeight: "700", fontSize: 16, color: c.ink, marginBottom: 2 },
  tgl: { width: 46, height: 26, borderRadius: 13, backgroundColor: c.line, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" },
  input: { flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 10, backgroundColor: c.card, paddingHorizontal: 12, fontSize: 16, color: c.ink },
  small: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: c.gold },
});
