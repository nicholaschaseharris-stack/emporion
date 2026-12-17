import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { c } from "../theme";

/** Contract "chance" chart (0-100) with gridlines and a live end dot. */
export function ChanceChart({ points, width, height = 170 }: { points: { ts: number; cents: number }[]; width: number; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) {
    return (
      <View style={{ height: 80, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: c.mut, fontSize: 13 }}>Not enough trading yet to chart.</Text>
      </View>
    );
  }
  const padL = 30, padR = 10, padT = 10, padB = 18;
  const W = width - padL - padR, H = height - padT - padB;
  const vals = points.map((p) => p.cents);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 5) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...vals) + 5) / 10) * 10);
  const t0 = points[0]!.ts, t1 = points.at(-1)!.ts;
  const X = (t: number) => padL + ((t - t0) / (t1 - t0 || 1)) * W;
  const Y = (v: number) => padT + (1 - (v - lo) / (hi - lo || 1)) * H;
  const line = points.map((p, i) => `${i ? "L" : "M"}${X(p.ts).toFixed(1)} ${Y(p.cents).toFixed(1)}`).join("");
  const up = vals.at(-1)! >= vals[0]!;
  const col = up ? c.yes : c.no;
  const grid = [lo, Math.round((lo + hi) / 2), hi];
  const last = points.at(-1)!;
  const h = hover != null ? points[hover] : null;
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderMove={(e) => setHover(Math.max(0, Math.min(points.length - 1, Math.round(((e.nativeEvent.locationX - padL) / W) * (points.length - 1)))))}
      onResponderRelease={() => setHover(null)}
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="cf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={col} stopOpacity={0.22} />
            <Stop offset="1" stopColor={col} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {grid.map((g) => (
          <Line key={g} x1={padL} x2={width - padR} y1={Y(g)} y2={Y(g)} stroke={c.line} strokeDasharray="3 4" />
        ))}
        {grid.map((g) => (
          <SvgText key={`t${g}`} x={padL - 6} y={Y(g) + 4} fontSize={10} fill={c.mut} textAnchor="end">{`${g}%`}</SvgText>
        ))}
        <Path d={`${line}L${X(t1)} ${padT + H}L${X(t0)} ${padT + H}Z`} fill="url(#cf)" />
        <Path d={line} stroke={col} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
        <Circle cx={X(last.ts)} cy={Y(last.cents)} r={4} fill={col} />
        <Circle cx={X(last.ts)} cy={Y(last.cents)} r={8} fill={col} opacity={0.18} />
        {h ? <Line x1={X(h.ts)} x2={X(h.ts)} y1={padT} y2={padT + H} stroke={c.gold} /> : null}
        <SvgText x={padL} y={height - 4} fontSize={10} fill={c.mut}>{fmt(t0)}</SvgText>
        <SvgText x={width - padR} y={height - 4} fontSize={10} fill={c.mut} textAnchor="end">{fmt(t1)}</SvgText>
      </Svg>
      {h ? <Text style={{ position: "absolute", top: 0, right: 10, fontSize: 12, color: c.goldDark, fontWeight: "700" }}>{h.cents}% · {fmt(h.ts)}</Text> : null}
    </View>
  );
}

function fmt(ts: number) {
  return new Date(ts * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "numeric" });
}
