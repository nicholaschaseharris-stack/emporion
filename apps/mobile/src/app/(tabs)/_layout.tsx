import { Tabs } from "expo-router/tabs";
import { Text, type ColorValue } from "react-native";
import { c, f } from "../../theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#ffffff" },
        headerTitleStyle: { fontFamily: f.display, letterSpacing: 3, color: c.ink },
        tabBarActiveTintColor: c.goldDark,
        tabBarInactiveTintColor: c.mut,
        tabBarLabelStyle: { fontFamily: f.displayMed, fontSize: 11, letterSpacing: 1 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Markets", headerTitle: "EMPORION", tabBarIcon: icon("◆") }} />
      <Tabs.Screen name="portfolio" options={{ title: "Portfolio", tabBarIcon: icon("▤") }} />
      <Tabs.Screen name="safeguards" options={{ title: "Safeguards", tabBarIcon: icon("⛨") }} />
    </Tabs>
  );
}
