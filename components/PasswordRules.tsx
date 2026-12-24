import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { colors, gold, spacing, typography } from "@/theme";

// Live checklist under a new-password field. Met rules turn sky blue (never green).
export function PasswordRules({ value }: { value: string }) {
  const rules: [string, boolean][] = [
    ["At least 12 characters", value.length >= 12],
    ["A capital letter", /[A-Z]/.test(value)],
    ["A small letter", /[a-z]/.test(value)],
    ["A number", /\d/.test(value)],
    ["A symbol, like ! ? # @", /[^A-Za-z0-9]/.test(value)],
  ];
  return (
    <View style={styles.box}>
      {rules.map(([label, ok]) => (
        <Text key={label} style={[styles.line, ok && { color: gold }]}>{ok ? "✓ " : "○ "}{label}</Text>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({ box: { gap: 2, paddingHorizontal: spacing.xs }, line: { ...typography.caption, color: colors.textMuted } });
