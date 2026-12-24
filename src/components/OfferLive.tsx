import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { ServiceTile } from "@/components/ServiceTile";
import { colors, gold, radius, spacing, typography } from "@/theme";

// Plays after a business posts: the map stays, pings spread from the business's spot, a rocket flies up,
// and a sheet rises with the offer. It never mentions counts or "no match".
const TOTAL = 8400; // ms
const PING_AT = [0, 900, 1800, 2700];
const PING_LEN = 2200;
const PILL_OUT = [5000, 5500];
const ROCKET = [5400, 7000];
const SHEET = [6900, 7800];
const MAP = "#0F1A2B";
const ROAD = "#1E3250";
const ROAD2 = "#17263E";
const SHEET_BG = "#17141F";
const PANEL = "#26222F";

const at = (ms: number) => ms / TOTAL;
const native = Platform.OS !== "web";

export type LiveSummary = { serviceId: string; bundle?: boolean; title: string; sub: string; price: string };
type Props = { summary: LiveSummary; where: string; onEdit: () => void; onDone: () => void };

export function OfferLive({ summary, where, onEdit, onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: TOTAL, easing: Easing.linear, useNativeDriver: native }).start();
  }, [t]);

  const between = (a: number, b: number, from: number, to: number) =>
    t.interpolate({ inputRange: [0, at(a), at(b), 1], outputRange: [from, from, to, to], extrapolate: "clamp" });

  const ringSize = Math.min(width * 0.78, 310);
  const cx = width / 2;
  const cy = height * 0.36;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: MAP }]}>
      <View style={[styles.road, { top: height * 0.18, left: -20, right: -20, height: 10, backgroundColor: ROAD, transform: [{ rotate: "-1deg" }] }]} />
      <View style={[styles.road, { top: height * 0.5, left: -20, right: -20, height: 10, backgroundColor: ROAD, transform: [{ rotate: "2deg" }] }]} />
      <View style={[styles.road, { top: height * 0.75, left: -20, right: -20, height: 10, backgroundColor: ROAD, transform: [{ rotate: "-2deg" }] }]} />
      <View style={[styles.road, { left: width * 0.28, top: -20, bottom: -20, width: 10, backgroundColor: ROAD, transform: [{ rotate: "3deg" }] }]} />
      <View style={[styles.road, { left: width * 0.76, top: -20, bottom: -20, width: 10, backgroundColor: ROAD, transform: [{ rotate: "-3deg" }] }]} />
      <View style={[styles.road, { top: height * 0.3, left: -20, right: -20, height: 5, backgroundColor: ROAD2 }]} />
      <View style={[styles.road, { left: width * 0.5, top: -20, bottom: -20, width: 5, backgroundColor: ROAD2 }]} />

      <Animated.View pointerEvents="none" style={[styles.pill, { opacity: between(PILL_OUT[0], PILL_OUT[1], 1, 0) }]}>
        <Text style={styles.pillText}>Posting your offer</Text>
        <Text style={styles.pillDots}>•••</Text>
      </Animated.View>

      {PING_AT.map((start) => (
        <Animated.View
          key={start}
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: ringSize, height: ringSize, borderRadius: ringSize / 2, left: cx - ringSize / 2, top: cy - ringSize / 2,
              opacity: t.interpolate({ inputRange: [0, at(start), at(start) + 0.0001, at(start + PING_LEN), 1], outputRange: [0, 0, 0.8, 0, 0], extrapolate: "clamp" }),
              transform: [{ scale: t.interpolate({ inputRange: [0, at(start), at(start + PING_LEN), 1], outputRange: [0.08, 0.08, 1, 1], extrapolate: "clamp" }) }],
            },
          ]}
        />
      ))}
      <View style={[styles.you, { left: cx - 13, top: cy - 13 }]} />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.rocket,
          {
            left: cx - 12,
            bottom: -90,
            opacity: t.interpolate({ inputRange: [0, at(ROCKET[0]) - 0.001, at(ROCKET[0]), at(ROCKET[1]), at(ROCKET[1]) + 0.001, 1], outputRange: [0, 0, 1, 1, 0, 0] }),
            transform: [{ translateY: between(ROCKET[0], ROCKET[1], 0, -(height + 260)) }],
          },
        ]}
      >
        <View style={styles.trail} />
        <View style={styles.body}><View style={styles.window} /></View>
        <View style={styles.flame} />
      </Animated.View>

      <Animated.View style={[styles.sheet, { transform: [{ translateY: between(SHEET[0], SHEET[1], 520, 0) }] }]}>
        <View style={styles.grab} />
        <View style={styles.top}>
          <ServiceTile id={summary.serviceId} bundle={summary.bundle} size={48} label={summary.title} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>{summary.title}</Text>
            <Text style={styles.sub}>{summary.sub}</Text>
          </View>
          <Text style={styles.price}>{summary.price}</Text>
        </View>
        <View style={styles.live}>
          <View style={styles.liveDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.liveTitle}>Your offer is live</Text>
            <Text style={styles.liveSub}>Open to Novas in {where} until one accepts</Text>
          </View>
        </View>
        <View style={styles.buttons}>
          <Button title="Edit offer" variant="secondary" onPress={onEdit} style={{ flex: 1 }} />
          <Button title="Done" onPress={onDone} style={{ flex: 1 }} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  road: { position: "absolute" },
  pill: { position: "absolute", top: 70, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: SHEET_BG, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 999 },
  pillText: { ...typography.label, color: colors.text },
  pillDots: { color: colors.textMuted, letterSpacing: 2 },
  ring: { position: "absolute", borderWidth: 2, borderColor: gold, backgroundColor: "rgba(140,208,255,0.12)" },
  you: { position: "absolute", width: 26, height: 26, borderRadius: 13, backgroundColor: gold, borderWidth: 4, borderColor: "#fff" },
  rocket: { position: "absolute", width: 24, alignItems: "center" },
  trail: { position: "absolute", top: 40, width: 4, height: 90, backgroundColor: "rgba(140,208,255,0.5)" },
  body: { width: 24, height: 42, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: "#F3F1EA", alignItems: "center", paddingTop: 12 },
  window: { width: 10, height: 10, borderRadius: 5, backgroundColor: SHEET_BG, borderWidth: 2, borderColor: gold },
  flame: { width: 12, height: 18, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: gold },
  // Sits above the floating tab bar (about 100 high) so both buttons stay visible and tappable.
  sheet: { position: "absolute", left: 12, right: 12, bottom: 108, backgroundColor: SHEET_BG, borderRadius: 28, borderCurve: "continuous", padding: spacing.md + 4, gap: spacing.md },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#3A3D44", alignSelf: "center", marginBottom: 4 },
  top: { flexDirection: "row", alignItems: "center", gap: 14 },
  title: { ...typography.heading, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  price: { fontSize: 26, fontWeight: "800", color: gold },
  live: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: PANEL, borderRadius: radius.md + 4, padding: spacing.md },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  liveTitle: { ...typography.heading, color: colors.text },
  liveSub: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  buttons: { flexDirection: "row", gap: 10 },
});
