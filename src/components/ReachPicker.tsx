import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import { PlaceBlock, usePlace } from "@/components/PlaceBlock";
import { Heading } from "@/components/FormKit";
import { RADIUS_OPTIONS } from "@/lib/place";
import { colors, spacing, typography } from "@/theme";

// "Who can see it": all of Ghana, or only Novas within N km of the business's verified place.
// value: null = all of Ghana, a number = that many km.
export function ReachPicker({ value, onChange, error }: { value: number | null; onChange: (v: number | null) => void; error?: string }) {
  const { place, setPlace } = usePlace();
  const near = value !== null;
  return (
    <View style={styles.box}>
      <Heading>Who can see it</Heading>
      <View style={styles.row}>
        <Chip label="All of Ghana" selected={!near} onPress={() => onChange(null)} />
        <Chip label="Near me" selected={near} onPress={() => onChange(value ?? 15)} />
      </View>
      {near && (
        <>
          <View style={styles.row}>
            {RADIUS_OPTIONS.map((km) => <Chip key={km} label={`${km} km`} selected={value === km} onPress={() => onChange(km)} />)}
          </View>
          <PlaceBlock place={place} onPlace={setPlace} compact />
          {!place?.verified && <Text style={styles.hint}>Set your location so "near me" means something.</Text>}
        </>
      )}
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
