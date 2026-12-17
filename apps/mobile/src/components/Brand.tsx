import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { MarketSummary } from "../api";
import { c, f } from "../theme";

/** Temple mark: pediment over three fluted columns, in gold. */
export function TempleMark({ size = 26 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.gold2} />
          <Stop offset="0.6" stopColor={c.gold} />
          <Stop offset="1" stopColor={c.goldDark} />
        </LinearGradient>
      </Defs>
      <Path d="M16 3 L30 10 H2 Z" fill="url(#tg)" />
      <Rect x={4} y={12} width={4} height={13} fill="url(#tg)" />
      <Rect x={14} y={12} width={4} height={13} fill="url(#tg)" />
      <Rect x={24} y={12} width={4} height={13} fill="url(#tg)" />
      <Rect x={2} y={26} width={28} height={3} fill="url(#tg)" />
    </Svg>
  );
}

export function BrandTitle({ preview }: { preview?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <TempleMark />
      <Text style={st.logo}>EMPORION</Text>
      {preview ? <Text style={st.pill}>Preview</Text> : null}
    </View>
  );
}

/** Scrolling tape of live market chances. */
export function TickerTape({ markets }: { markets: MarketSummary[] }) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 28, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [w, x]);
  if (!markets.length) return null;
  const items = markets.slice(0, 12).map((m) => {
    const mid = m.yesBidCents != null && m.yesAskCents != null ? Math.round((m.yesBidCents + m.yesAskCents) / 2) : m.lastCents ?? m.yesAskCents;
    return { k: m.ticker, label: m.underlying, sub: m.subtitle, v: mid };
  });
  const row = (key: string, onLayout?: (n: number) => void) => (
    <View key={key} style={{ flexDirection: "row" }} onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.width) : undefined}>
      {items.map((i) => (
        <Text key={key + i.k} style={st.tk}>
          <Text style={{ fontFamily: f.display, color: c.ink }}>{i.label} </Text>
          <Text style={{ color: c.mut }}>{i.sub} </Text>
          <Text style={{ color: c.goldDark, fontWeight: "700" }}>{i.v != null ? `${i.v}%` : "--"}</Text>
        </Text>
      ))}
    </View>
  );
  return (
    <View style={st.tape}>
      <Animated.View style={{ flexDirection: "row", transform: [{ translateX: x }] }}>
        {row("a", setW)}
        {row("b")}
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  logo: { fontFamily: f.display, fontSize: 19, letterSpacing: 3.5, color: c.goldDark },
  pill: { fontSize: 11, borderWidth: 1, borderColor: c.gold, color: c.goldDark, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden" },
  tape: { height: 28, overflow: "hidden", backgroundColor: "#fbfbfc", borderBottomWidth: 1, borderColor: c.line, justifyContent: "center" },
  tk: { fontSize: 12, marginHorizontal: 14 },
});
