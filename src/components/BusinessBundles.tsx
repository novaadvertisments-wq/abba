import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { BusinessBundle, ghs, loadBusinessBundles, servicesLine, viewsText } from "@/lib/bundles";
import { colors, gold, spacing, typography } from "@/theme";

// The business's own bundle deals. It never shows who bid or how views were sorted.
export function BusinessBundles({ refreshKey = 0 }: { refreshKey?: number }) {
  const [bundles, setBundles] = useState<BusinessBundle[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadBusinessBundles().then((r) => r.ok && setBundles(r.bundles));
    }, [refreshKey]),
  );

  if (bundles.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Your bundle deals</Text>
      {bundles.map((b) => {
        const status =
          b.status === "bidding" ? "Your deal is live"
          : b.status === "running" ? `Running: ${viewsText(b.filled_views)} of ${viewsText(b.total_views)} views`
          : b.status === "cancelled" ? "Not filled"
          : "Finished";
        return (
          <Card key={b.id}>
            <Text style={styles.title}>{b.title}</Text>
            <Text style={styles.meta}>{viewsText(b.total_views)} views · {servicesLine(b.services)}</Text>
            <Text style={styles.status}>{status}</Text>
            {(b.status === "running" || b.status === "cancelled") && b.refund_pesewas > 0 && (
              <Text style={styles.meta}>
                Due to certain issues we could not cover all the views. Your refund: {ghs(b.refund_pesewas)}
              </Text>
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, marginTop: spacing.md },
  heading: { ...typography.heading, color: colors.text },
  title: { ...typography.heading, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  status: { ...typography.label, color: gold },
});
