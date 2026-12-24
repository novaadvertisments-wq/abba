import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { colors, radius, spacing, typography } from "@/theme";

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  // Shows a small dot, to say "this still needs you".
  needsAttention?: boolean;
  // What the closed row shows instead of the title and subtitle, for example a big value or a row of service logos.
  summary?: ReactNode;
  // Something small on the right, before the arrow.
  right?: ReactNode;
  children?: ReactNode;
};

// One row of a tidy list: an icon, a title and a short summary. Tap the arrow to open it and see the details.
export function Collapsible({ icon, title, subtitle, open, onToggle, needsAttention, summary, right, children }: Props) {
  return (
    <View style={styles.box}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        style={styles.head}
      >
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={20} color={colors.icon} />
        </View>
        <View style={styles.texts}>
          {!open && summary ? (
            summary
          ) : (
            <>
              <Text style={styles.title}>{title}</Text>
              {!!subtitle && <Text style={styles.sub} numberOfLines={open ? 3 : 1}>{subtitle}</Text>}
            </>
          )}
        </View>
        {!open && right ? right : null}
        {needsAttention && !open ? <View style={styles.dot} /> : null}
        <Ionicons name={open ? "chevron-down" : "chevron-forward"} size={18} color={colors.iconMuted} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderRadius: radius.lg, borderCurve: "continuous", borderWidth: 1.5, borderColor: colors.border },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1 },
  title: { ...typography.label, fontSize: 16, color: colors.text },
  value: { ...typography.label, fontSize: 18, fontWeight: "800", color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent },
  body: { paddingHorizontal: 14, paddingBottom: 16, gap: spacing.md },
});

// A big value with a small line under it, for the closed row.
export function RowValue({ value, sub }: { value: string; sub?: string }) {
  return (
    <View>
      <Text style={styles.value} numberOfLines={1}>{value}</Text>
      {!!sub && <Text style={styles.sub} numberOfLines={1}>{sub}</Text>}
    </View>
  );
}
