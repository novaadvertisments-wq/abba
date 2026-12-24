import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Card } from "@/components/Card";
import { ghs } from "@/lib/deals";
import { MoneySummary as Summary, loadMoneySummary } from "@/lib/money";
import { colors, gold, spacing, typography } from "@/theme";

// Read-only totals, worked out by the server. There is no balance to top up, spend or edit: payments and payouts happen through Paystack.
export function MoneySummary({ role }: { role: "business" | "nova" }) {
  const [s, setS] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let on = true;
      void loadMoneySummary().then((r) => {
        if (!on) return;
        if (r.ok) {
          setS(r.summary);
          setFailed(false);
        } else setFailed(true);
      });
      return () => {
        on = false;
      };
    }, []),
  );

  const rows =
    role === "business"
      ? [
          ["Paid in", s?.paid_in],
          ["Spent on verified posting", s?.spent],
          ["Still held for running deals", s?.in_progress],
          ["Refunded to you", s?.refunded],
          ...(s && s.refund_waiting > 0 ? [["Refunds waiting for approval", s.refund_waiting]] : []),
        ]
      : [
          ["Sent to your Mobile Money", s?.received],
          ["On its way to you", s?.coming],
          ["Still to earn on running deals", s?.earning],
        ];

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Your money (live)</Text>
      {failed && <Text style={styles.meta}>Could not load your totals right now. Pull down to try again.</Text>}
      {rows.map(([label, v]) => (
        <View key={String(label)} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value}>{s ? ghs(Number(v ?? 0)) : "..."}</Text>
        </View>
      ))}
      <Text style={styles.meta}>These totals are read from ABBA's records. They cannot be changed from the app.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  label: { ...typography.body, color: colors.textMuted, flex: 1 },
  value: { ...typography.label, color: gold, fontVariant: ["tabular-nums"] },
  meta: { ...typography.caption, color: colors.textMuted },
});
