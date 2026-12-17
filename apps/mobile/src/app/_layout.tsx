import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useFonts, Cinzel_500Medium, Cinzel_700Bold } from "@expo-google-fonts/cinzel";
import { CormorantGaramond_700Bold } from "@expo-google-fonts/cormorant-garamond";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, G, LinearGradient as SvgLinearGradient, Path, Rect, Stop } from "react-native-svg";
import { c, f } from "../theme";
import { GoldButton, GreekKey, RiskNote } from "../components/ui";
import { Overlays } from "../components/Toast";
import { TempleMark } from "../components/Brand";

const ACK_KEY = "emporion.ack.v1";
// SecureStore is native-only; the web preview falls back to localStorage (may be unavailable in a sandbox).
const store = {
  get: async (k: string) => (Platform.OS === "web" ? (() => { try { return localStorage.getItem(k); } catch { return null; } })() : SecureStore.getItemAsync(k)),
  set: async (k: string, v: string) => { if (Platform.OS === "web") { try { localStorage.setItem(k, v); } catch { /* ignore */ } } else await SecureStore.setItemAsync(k, v); },
};

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Cinzel_500Medium, Cinzel_700Bold, CormorantGaramond_700Bold });
  const [acked, setAcked] = useState<boolean | null>(null);
  useEffect(() => {
    store.get(ACK_KEY).then((v) => setAcked(v === "yes")).catch(() => setAcked(false));
  }, []);
  if (!fontsLoaded || acked === null) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (!acked) return <Gate onAccept={() => store.set(ACK_KEY, "yes").finally(() => setAcked(true))} />;
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#ffffff" },
          headerTitleStyle: { fontFamily: f.display, color: c.ink },
          headerTintColor: c.goldDark,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="market/[ticker]" options={{ title: "Contract" }} />
        <Stack.Screen name="disclosures" options={{ title: "Disclosures", presentation: "modal" }} />
      </Stack>
      <Overlays />
    </>
  );
}

/** First-run gate: age and risk acknowledgement before any market data is shown. */
function Gate({ onAccept }: { onAccept: () => void }) {
  const [age, setAge] = useState(false);
  const [risk, setRisk] = useState(false);
  return (
    <SafeAreaView style={g.wrap}>
      <View style={{ alignItems: "center", marginTop: 40 }}>
        <TempleMark size={64} />
        <Text style={g.logo}>EMPORION</Text>
        <Text style={g.tag}>The temple for market traders. No sports. No noise.</Text>
      </View>
      <Colonnade />
      <View style={g.panel}>
        <GreekKey width={320} />
        <Check on={age} onPress={() => setAge(!age)} label="I am 18 or older and located in the United States." />
        <Check on={risk} onPress={() => setRisk(!risk)} label="I understand event contracts are risky and I can lose the full amount I pay." />
        <GoldButton title="Enter" onPress={onAccept} disabled={!age || !risk} />
        <RiskNote />
      </View>
    </SafeAreaView>
  );
}

/** Marble colonnade with gold capitals. */
function Colonnade() {
  const cols = [0, 1, 2, 3, 4];
  return (
    <Svg width="100%" height={200} viewBox="0 0 340 200" preserveAspectRatio="xMidYMax meet">
      <Defs>
        <SvgLinearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.gold2} />
          <Stop offset="1" stopColor={c.gold} />
        </SvgLinearGradient>
        <SvgLinearGradient id="marble" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.6" stopColor="#eef1f4" />
          <Stop offset="1" stopColor="#c9d0d7" />
        </SvgLinearGradient>
      </Defs>
      <Path d="M20 40 L170 6 L320 40 Z" fill="url(#marble)" stroke={c.gold} strokeWidth={1.5} />
      <Rect x={14} y={40} width={312} height={10} fill="url(#gold)" />
      {cols.map((i) => {
        const x = 30 + i * 62;
        return (
          <G key={i}>
            <Rect x={x - 4} y={50} width={36} height={8} fill="url(#gold)" />
            <Rect x={x} y={58} width={28} height={112} fill="url(#marble)" />
            {[6, 12, 18, 24].map((d) => <Rect key={d} x={x + d - 1} y={60} width={1.2} height={108} fill="#c9d0d7" />)}
          </G>
        );
      })}
      <Rect x={8} y={170} width={324} height={10} fill="url(#marble)" stroke="#c9d0d7" />
      <Rect x={0} y={180} width={340} height={12} fill="#eef1f4" stroke="#c9d0d7" />
    </Svg>
  );
}

function Check({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={g.check} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[g.box, on && { backgroundColor: c.gold, borderColor: c.gold }]}>{on && <Text style={{ color: "#fff", fontWeight: "700" }}>✓</Text>}</View>
      <Text style={{ flex: 1, fontSize: 14, color: c.ink }}>{label}</Text>
    </Pressable>
  );
}

const g = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#dfe8ef", justifyContent: "space-between", padding: 16, maxWidth: 560, width: "100%", alignSelf: "center" },
  logo: { fontFamily: f.display, fontSize: 38, letterSpacing: 6, color: c.goldDark },
  tag: { marginTop: 8, color: "#46505b", textAlign: "center" },
  panel: { backgroundColor: "rgba(255,255,255,0.9)", borderColor: c.gold, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  check: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: c.mut, alignItems: "center", justifyContent: "center" },
});
