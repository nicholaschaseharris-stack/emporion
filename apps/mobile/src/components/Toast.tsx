import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { c, f } from "../theme";
import { GoldButton } from "./ui";

// Cross-platform toasts and sheets (Alert is a no-op on web).
type Sheet = { title: string; body: string; ok?: boolean; confirm?: { label: string; onConfirm: () => void } };
let showToast: (m: string) => void = () => {};
let showSheet: (s: Sheet) => void = () => {};
export const toast = (m: string) => showToast(m);
export const sheet = (s: Sheet) => showSheet(s);

export function Overlays() {
  const [msg, setMsg] = useState<string | null>(null);
  const [sh, setSh] = useState<Sheet | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(400)).current;
  useEffect(() => {
    showToast = (m) => {
      setMsg(m);
      op.setValue(0);
      Animated.sequence([
        Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(2200),
        Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start(() => setMsg(null));
    };
    showSheet = (s) => {
      setSh(s);
      slide.setValue(400);
      Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    };
  }, [op, slide]);
  return (
    <>
      {msg ? (
        <Animated.View pointerEvents="none" style={[st.toast, { opacity: op }]}>
          <Text style={{ color: "#fff", fontSize: 14, textAlign: "center" }}>{msg}</Text>
        </Animated.View>
      ) : null}
      {sh ? (
        <Pressable style={st.scrim} onPress={() => setSh(null)}>
          <Animated.View style={[st.sheet, { transform: [{ translateY: slide }] }]}>
            <Pressable>
              <View style={st.grab} />
              {sh.ok ? <Check /> : null}
              <Text style={st.title}>{sh.title}</Text>
              <Text style={st.body}>{sh.body}</Text>
              {sh.confirm ? (
                <View style={{ gap: 10 }}>
                  <GoldButton title={sh.confirm.label} onPress={() => { setSh(null); sh.confirm!.onConfirm(); }} />
                  <Text onPress={() => setSh(null)} style={st.cancel}>Cancel</Text>
                </View>
              ) : (
                <GoldButton title="Done" onPress={() => setSh(null)} />
              )}
            </Pressable>
          </Animated.View>
        </Pressable>
      ) : null}
    </>
  );
}

function Check() {
  return (
    <Svg width={84} height={84} viewBox="0 0 84 84" style={{ alignSelf: "center", marginBottom: 8 }}>
      <Circle cx={42} cy={42} r={38} stroke={c.gold} strokeWidth={3} fill="#fffaf0" />
      <Path d="M26 43l11 11 21-23" stroke={c.goldDark} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const st = StyleSheet.create({
  toast: { position: "absolute", bottom: 100, alignSelf: "center", maxWidth: "90%", backgroundColor: c.ink, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 99, zIndex: 60 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(20,23,28,0.45)", justifyContent: "flex-end", zIndex: 50 },
  sheet: { backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderTopWidth: 2, borderColor: c.gold, padding: 18, paddingBottom: 34, width: "100%", maxWidth: 520, alignSelf: "center" },
  grab: { width: 42, height: 4, borderRadius: 4, backgroundColor: c.line, alignSelf: "center", marginBottom: 14 },
  title: { fontFamily: f.display, fontSize: 20, color: c.ink, textAlign: "center", marginBottom: 6 },
  body: { fontSize: 15, color: c.mut, textAlign: "center", marginBottom: 16, lineHeight: 21 },
  cancel: { textAlign: "center", color: c.mut, fontWeight: "600", padding: 8 },
});
