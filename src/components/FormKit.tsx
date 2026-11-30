// Building blocks for the offer forms: header with a back button, a solid panel, headings, tiles, price adjuster.
import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ServiceTile } from "@/components/ServiceTile";
import { VIEWS_PER_LUMEN } from "@/lib/pricing";
import { PLATFORMS } from "@/lib/novaProfile";
import { colors, gold, radius, spacing, typography } from "@/theme";

export function FormHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
        <Ionicons name="chevron-back" size={22} color={colors.text} />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );
}

// Everything sits on one solid panel, on top of the background (nothing see-through).
export function FormPanel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

export const Heading = ({ children }: { children: ReactNode }) => <Text style={styles.heading}>{children}</Text>;
export const Hint = ({ children }: { children: ReactNode }) => <Text style={styles.hint}>{children}</Text>;

// Services as big tiles with their full name. `main` gets a star (bundles).
export function ServiceGrid({ ids, selected, onToggle, main }: { ids: string[]; selected: string[]; onToggle: (id: string) => void; main?: string }) {
  return (
    <View style={styles.grid}>
      {ids.map((id) => {
        const on = selected.includes(id);
        const label = PLATFORMS.find((p) => p.id === id)?.label ?? id;
        return (
          <Pressable
            key={id}
            onPress={() => onToggle(id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[styles.service, on && styles.serviceOn]}
          >
            <ServiceTile id={id} size={34} label={label} />
            <Text style={styles.serviceText}>{label}</Text>
            {main === id && (
              <View style={styles.star}>
                <Ionicons name="star" size={13} color={colors.onAccent} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

// "Lumens" tiles: the number big, the views underneath.
export function LumenTiles({ values, selected, onPick, label = "Lumens" }: { values: number[]; selected: number | null; onPick: (n: number) => void; label?: string }) {
  return (
    <View style={styles.lumenWrap}>
      <Text style={styles.lumenLabel}>{label.toUpperCase()}</Text>
      <View style={styles.row}>
        {values.map((v) => {
          const on = v === selected;
          const views = v * VIEWS_PER_LUMEN;
          return (
            <Pressable key={v} onPress={() => onPick(v)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.lumen, on && styles.lumenOn]}>
              <Text style={[styles.lumenNum, on && { color: colors.onAccent }]}>{v}</Text>
              <Text style={[styles.lumenViews, on && { color: colors.onAccent }]}>{views >= 1000 ? `${views / 1000}K` : views} views</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// The price we worked out, large, with minus and plus. What we recommended stays small underneath.
export function PriceAdjuster({ price, recommended, top, step = 10, min = 10, onChange, hint }: { price: number; recommended: number; top?: string; step?: number; min?: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <View style={styles.priceBox}>
      {!!top && <Text style={styles.priceTop}>{top}</Text>}
      <View style={styles.priceRow}>
        <Pressable onPress={() => onChange(Math.max(min, price - step))} accessibilityRole="button" accessibilityLabel="Lower the price" style={styles.priceBtn}>
          <Ionicons name="remove" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.price}>GHS {price.toLocaleString("en-GH")}</Text>
        <Pressable onPress={() => onChange(price + step)} accessibilityRole="button" accessibilityLabel="Raise the price" style={styles.priceBtn}>
          <Ionicons name="add" size={26} color={colors.text} />
        </Pressable>
      </View>
      <Text style={styles.reco}>Recommended GHS {recommended.toLocaleString("en-GH")}</Text>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm + 4, marginTop: spacing.sm },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  headerTitle: { ...typography.title, color: colors.text, flex: 1 },
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg + 8, borderCurve: "continuous", padding: spacing.md, gap: spacing.sm + 4 },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  service: { width: "48%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, minHeight: 62, borderRadius: radius.md + 4, borderCurve: "continuous", backgroundColor: colors.surfaceRaised, borderWidth: 2, borderColor: colors.surfaceRaised },
  serviceOn: { borderColor: gold },
  serviceText: { ...typography.caption, color: colors.text, fontWeight: "600", flex: 1, lineHeight: 16 },
  star: { position: "absolute", right: 8, top: 8, width: 22, height: 22, borderRadius: 7, backgroundColor: gold, alignItems: "center", justifyContent: "center" },
  lumenWrap: { gap: 8 },
  lumenLabel: { ...typography.caption, color: colors.textMuted, fontWeight: "700", letterSpacing: 1 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  lumen: { flexGrow: 1, minWidth: 64, alignItems: "center", paddingVertical: 10, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: colors.surfaceRaised },
  lumenOn: { backgroundColor: gold },
  lumenNum: { fontSize: 20, fontWeight: "800", color: colors.text },
  lumenViews: { fontSize: 11, color: colors.textMuted },
  priceBox: { alignItems: "center", gap: 10, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderCurve: "continuous", padding: spacing.md },
  priceTop: { ...typography.caption, color: colors.textMuted },
  priceRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  priceBtn: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  price: { fontSize: 34, fontWeight: "800", color: gold },
  reco: { ...typography.caption, color: colors.textMuted, opacity: 0.7 },
});
