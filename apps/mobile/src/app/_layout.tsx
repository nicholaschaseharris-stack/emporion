import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { useFonts, Cinzel_500Medium, Cinzel_700Bold } from "@expo-google-fonts/cinzel";
import { CormorantGaramond_700Bold } from "@expo-google-fonts/cormorant-garamond";
import { SafeAreaView } from "react-native-safe-area-context";
import { c, f } from "../theme";
import { GoldButton, GreekKey, RiskNote } from "../components/ui";

const ACK_KEY = "emporion.ack.v1";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Cinzel_500Medium, Cinzel_700Bold, CormorantGaramond_700Bold });
  const [acked, setAcked] = useState<boolean | null>(null);
  useEffect(() => {
    SecureStore.getItemAsync(ACK_KEY).then((v) => setAcked(v === "yes")).catch(() => setAcked(false));
  }, []);
  if (!fontsLoaded || acked === null) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (!acked) return <Gate onAccept={() => SecureStore.setItemAsync(ACK_KEY, "yes").finally(() => setAcked(true))} />;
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
        <Text style={g.logo}>EMPORION</Text>
        <Text style={g.tag}>The temple for market traders. No sports. No noise.</Text>
      </View>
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

function Check({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={g.check} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[g.box, on && { backgroundColor: c.gold, borderColor: c.gold }]}>{on && <Text style={{ color: "#fff", fontWeight: "700" }}>✓</Text>}</View>
      <Text style={{ flex: 1, fontSize: 14, color: c.ink }}>{label}</Text>
    </Pressable>
  );
}

const g = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#dfe8ef", justifyContent: "space-between", padding: 16 },
  logo: { fontFamily: f.display, fontSize: 38, letterSpacing: 6, color: c.goldDark },
  tag: { marginTop: 8, color: "#46505b", textAlign: "center" },
  panel: { backgroundColor: "rgba(255,255,255,0.9)", borderColor: c.gold, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  check: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: c.mut, alignItems: "center", justifyContent: "center" },
});
