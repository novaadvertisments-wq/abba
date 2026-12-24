import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/AppText";

import { colors, gold, radius, typography } from "@/theme";

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

// A small rounded button for picking one option from a row, for example a
// city or a platform. The chosen one turns silver.
export function Chip({ label, selected, onPress, disabled }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={[styles.chip, selected && styles.selected, disabled && styles.disabled]}
    >
      <Text style={[styles.text, { color: selected ? colors.onAccent : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    boxShadow: `3px 3px 0 ${gold}`,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    ...typography.label,
  },
});
