import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { colors, radius, typography } from "@/theme";

type Props = {
  message: string;
  // "error" is red, "info" is black and white
  tone?: "error" | "info";
};

// A box for a message about the whole form, for example "Wrong email or password".
export function FormMessage({ message, tone = "error" }: Props) {
  if (!message) return null;

  const isError = tone === "error";
  return (
    <View style={[styles.box, isError ? styles.errorBox : styles.infoBox]}>
      <Text selectable style={[styles.text, { color: isError ? colors.danger : colors.text }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorBox: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBg,
  },
  infoBox: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceRaised,
  },
  text: {
    ...typography.body,
    fontSize: 15,
    lineHeight: 21,
  },
});
