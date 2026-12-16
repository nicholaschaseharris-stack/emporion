import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { c, f, shadow } from "../theme";

/** Greek key (meander) border strip. */
export function GreekKey({ width = 360 }: { width?: number }) {
  const n = Math.ceil(width / 16);
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = i * 16;
    d += `M${x} 7.5H${x + 13}V.5H${x + 3}V4.5H${x + 9}V3`;
  }
  return (
    <Svg width={width} height={8} style={{ alignSelf: "stretch" }}>
      <Path d={d} stroke={c.gold} strokeWidth={1} fill="none" />
    </Svg>
  );
}

export function Card({ children, style, featured }: { children: ReactNode; style?: ViewStyle; featured?: boolean }) {
  return <View style={[s.card, featured && s.featured, style]}>{children}</View>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={s.h2}>{children}</Text>;
}

export function Meta({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.meta, style]}>{children}</Text>;
}

export function Num({ children, size = 30, color = c.ink }: { children: ReactNode; size?: number; color?: string }) {
  return <Text style={{ fontFamily: f.num, fontSize: size, lineHeight: size * 1.05, color }}>{children}</Text>;
}

export function GoldButton({ title, onPress, disabled, loading }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [s.gbWrap, (disabled || loading) && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.gold2} />
            <Stop offset="0.55" stopColor={c.gold} />
            <Stop offset="1" stopColor={c.goldDark} />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill="url(#g)" />
      </Svg>
      {loading ? <ActivityIndicator color={c.goldInk} /> : <Text style={s.gbText}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && { color: c.goldDark, fontWeight: "700" }]}>{label}</Text>
    </Pressable>
  );
}

export function Coin({ label }: { label: string }) {
  return (
    <View style={s.coin}>
      <Text style={{ fontFamily: f.display, fontSize: 10, color: c.goldDark }}>{label}</Text>
    </View>
  );
}

export function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={[s.rowK, bold && { color: c.ink, fontWeight: "700" }]}>{k}</Text>
      <Text style={[s.rowV, bold && { fontWeight: "700" }]}>{v}</Text>
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator color={c.gold} style={{ marginTop: 40 }} />;
}

export function ErrorNote({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <Card style={{ borderColor: c.no }}>
      <Text style={{ color: c.no, fontWeight: "600" }}>{error}</Text>
      {onRetry && <Text onPress={onRetry} style={{ color: c.goldDark, marginTop: 6, fontWeight: "700" }}>Try again</Text>}
    </Card>
  );
}

/** Required risk disclosure, shown on every ticket and marketing surface (NFA 2-29). */
export function RiskNote() {
  return (
    <Text style={s.risk}>
      Event contracts are risky. You can lose the full amount you pay. Past prices do not predict results. Emporion does not give
      recommendations. Orders route to Kalshi, a CFTC-regulated exchange; your funds and positions stay in your Kalshi account.
    </Text>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  featured: { borderColor: c.gold, backgroundColor: c.cream, ...shadow },
  h2: { fontFamily: f.display, fontSize: 17, letterSpacing: 1.4, color: c.ink, marginBottom: 8 },
  meta: { fontSize: 13, color: c.mut },
  gbWrap: { borderRadius: 10, overflow: "hidden", paddingVertical: 14, alignItems: "center", justifyContent: "center", ...shadow },
  gbText: { fontFamily: f.display, fontSize: 16, letterSpacing: 1, color: c.goldInk },
  chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.card, borderRadius: 99, paddingVertical: 6, paddingHorizontal: 14, marginRight: 8 },
  chipOn: { borderColor: c.gold, backgroundColor: "#fff7de" },
  chipText: { fontSize: 14, color: c.ink },
  coin: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.gold, alignItems: "center", justifyContent: "center", backgroundColor: "#faf3df" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  rowK: { color: c.mut, fontSize: 14 },
  rowV: { color: c.ink, fontSize: 14 },
  risk: { fontSize: 11, lineHeight: 15, color: c.mut, marginTop: 10 },
});
