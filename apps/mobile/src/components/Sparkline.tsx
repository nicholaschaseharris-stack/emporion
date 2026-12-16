import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { c } from "../theme";

export function Sparkline({ points, width, height = 110 }: { points: number[]; width: number; height?: number }) {
  if (points.length < 2) return null;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * width, height - 4 - ((p - min) / span) * (height - 8)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const up = points.at(-1)! >= points[0]!;
  const stroke = up ? c.yes : c.no;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stroke} stopOpacity={0.18} />
          <Stop offset="1" stopColor={stroke} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`${line}L${width} ${height}L0 ${height}Z`} fill="url(#fill)" />
      <Path d={line} stroke={stroke} strokeWidth={2} fill="none" />
    </Svg>
  );
}
