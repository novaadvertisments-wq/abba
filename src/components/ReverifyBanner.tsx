import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Hold, loadMyHolds } from "@/lib/holds";
import { platformLabel } from "@/lib/novaProfile";
import { colors, radius, spacing, typography } from "@/theme";

// Shown to a Nova whose account needs checking again. Their current deals carry on; they just do not see NEW offers until it passes.
export function ReverifyBanner() {
  const router = useRouter();
  const [holds, setHolds] = useState<Hold[]>([]);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadMyHolds().then((h) => live && setHolds(h));
      return () => { live = false; };
    }, []),
  );
  if (holds.length === 0) return null;
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Ionicons name="refresh-circle-outline" size={22} color={colors.accent} />
        <Text style={styles.title}>Please verify again</Text>
      </View>
      <Text style={styles.body}>
        Your last 3 posts on {holds.map((h) => platformLabel(h.service)).join(" and ")} got far fewer views than usual. Until you pass the check again, you will not see new offers. Your current deals carry on as normal.
      </Text>
      <Button title="Verify now" onPress={() => router.push("/nova/verification")} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: 12, borderRadius: radius.md, borderCurve: "continuous", borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { ...typography.body, fontWeight: "700", color: colors.text },
  body: { ...typography.caption, color: colors.textMuted },
});
