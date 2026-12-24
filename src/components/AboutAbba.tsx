import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { colors, spacing, typography } from "@/theme";

// The "what we are about" panel in both profiles. It says what ABBA is for, and nothing about how prices are worked out.
export function AboutAbba({ role }: { role: "nova" | "business" }) {
  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        ABBA connects Ghanaian businesses with Novas: everyday creators with real followers. Businesses
        post an offer, choose the reach they want, and Novas accept it and post. Prices are fixed by ABBA,
        so nobody has to haggle and everybody knows where they stand.
      </Text>
      <Text style={styles.text}>
        {role === "nova"
          ? "Your Rank grows as ABBA confirms your real views, and a higher Rank means better offers."
          : "You only pay for reach that is checked. Novas prove their views with screenshots that ABBA confirms."}
      </Text>
      <Text style={styles.small}>Questions? Write to novaadvertisments@gmail.com</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  text: { ...typography.body, color: colors.text, lineHeight: 22 },
  small: { ...typography.caption, color: colors.textMuted },
});
