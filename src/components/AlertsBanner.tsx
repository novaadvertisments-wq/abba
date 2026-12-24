import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Alert, loadAlerts, markAlertsRead } from "@/lib/deals";
import { colors, radius, spacing, typography } from "@/theme";

// Reminders and "pay now" / "you can start" messages, shown at the top of a screen. Tap one to dismiss it.
export function AlertsBanner() {
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadAlerts().then((r) => {
        if (live && r.ok) setAlerts(r.alerts.filter((a) => a.unread).slice(0, 3));
      });
      return () => {
        live = false;
      };
    }, []),
  );

  if (alerts.length === 0) return null;
  return (
    <View style={styles.wrap}>
      {alerts.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          accessibilityLabel={`${a.title}. Tap to dismiss.`}
          onPress={() => {
            setAlerts((x) => x.filter((y) => y.id !== a.id));
            void markAlertsRead(a.id);
          }}
          style={styles.alert}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{a.title}</Text>
            {!!a.body && <Text style={styles.body}>{a.body}</Text>}
          </View>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  alert: {
    flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12,
    borderRadius: radius.md, borderCurve: "continuous", borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.surface,
  },
  title: { ...typography.body, fontWeight: "700", color: colors.text },
  body: { ...typography.caption, color: colors.textMuted },
});
