import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { colors } from "@/theme";

// A small rounded chip with an icon and a short value, for example views, place or time left on an offer card.
export function InfoChip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.chip}>
      <Ionicons name={icon} size={15} color={colors.accent} />
      <Text style={styles.text} numberOfLines={1}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 30, paddingHorizontal: 11, borderRadius: 15, backgroundColor: colors.surfaceRaised },
  text: { fontSize: 13, fontWeight: "600", color: colors.chipText, maxWidth: 90 },
});
