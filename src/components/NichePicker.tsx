import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import { Heading } from "@/components/FormKit";
import { MAX_NICHES, NICHES } from "@/lib/niches";
import { colors, spacing, typography } from "@/theme";

// "Who is it for": the business must choose. Up to two niches, or General (whoever is available).
// value: null = not chosen yet, [] = General.
// priority: for bundles. Optional, and only decides who is placed FIRST; any space left is filled by other Novas.
export function NichePicker({ value, onChange, error, priority }: { value: string[] | null; onChange: (v: string[]) => void; error?: string; priority?: boolean }) {
  const list = value ?? [];
  const toggle = (id: string) => {
    if (list.includes(id)) return onChange(list.filter((x) => x !== id));
    onChange(list.length >= MAX_NICHES ? [...list.slice(1), id] : [...list, id]); // a third pick replaces the oldest
  };
  return (
    <View style={styles.box}>
      <Heading>{priority ? "Who gets first choice (optional)" : "Who is it for"}</Heading>
      <View style={styles.row}>
        <Chip label="General (whoever is available)" selected={priority ? list.length === 0 : value !== null && value.length === 0} onPress={() => onChange([])} />
        {NICHES.map((n) => <Chip key={n.id} label={n.label} selected={list.includes(n.id)} onPress={() => toggle(n.id)} />)}
      </View>
      <Text style={styles.hint}>
        {priority ? (list.length === 0 ? "No preference. Whoever bids can win." : "Novas who post about this are placed first. Any space left is filled by other Novas, so the total is still covered.")
          : value === null ? "Choose 1 or 2 niches so the right Novas see it, or General to reach whoever is available."
          : value.length === 0 ? "Any Nova can see it, whatever they post about."
          : "Only Novas who post about this, and all-rounders, can see it."}
      </Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm + 4 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.caption, color: colors.danger },
});
