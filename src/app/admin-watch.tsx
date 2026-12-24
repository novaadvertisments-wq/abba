// Admin: signs of one person running many accounts, and people who cancel a lot.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/AppText";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { isAdmin } from "@/lib/admin";
import { Canceller, PlaceFlag, Shared, loadWatch } from "@/lib/adminWatch";
import { colors, spacing, typography } from "@/theme";

export default function AdminWatch() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [data, setData] = useState<{ shared: Shared[]; cancels: Canceller[]; places: PlaceFlag[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const ok = await isAdmin();
      setAllowed(ok);
      if (!ok) return;
      const r = await loadWatch();
      if (r.ok) setData(r);
      else setError(r.message);
    })();
  }, []);

  if (allowed === false) return <SafeAreaView style={styles.safe}><Text style={styles.body}>This page is for admins.</Text></SafeAreaView>;
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Watch list</Text>
        <Text style={styles.body}>Shared numbers are not proof of anything: families share phones. Look, then decide.</Text>
        <FormMessage message={error} />
        {data === null ? <SkeletonCard /> : (
          <>
            <Text style={styles.heading}>Shared by more than one person</Text>
            {data.shared.length === 0 ? <Text style={styles.body}>Nothing shared.</Text> : data.shared.map((s, i) => (
              <Card key={i}>
                <Text style={styles.name}>{s.kind}: {s.detail}</Text>
                <Text style={styles.body}>{s.accounts} accounts: {s.names}</Text>
              </Card>
            ))}
            <Text style={styles.heading}>Places that change a lot (last 7 days)</Text>
            {data.places.length === 0 ? <Text style={styles.body}>Nobody stands out.</Text> : data.places.map((p) => (
              <Card key={p.user_id}>
                <Text style={styles.name}>{p.name || "Someone"} ({p.role})</Text>
                <Text style={styles.body}>{p.changes_7d} changes, {p.cities_7d} cities, fastest {p.fastest_kmh} km/h, now in {p.last_city}</Text>
              </Card>
            ))}
            <Text style={styles.heading}>Cancelled deals (last 90 days)</Text>
            {data.cancels.length === 0 ? <Text style={styles.body}>No cancels.</Text> : data.cancels.map((c) => (
              <Card key={c.user_id + c.role}>
                <Text style={styles.name}>{c.name || "Someone"} ({c.role})</Text>
                <Text style={styles.body}>{c.cancels_90d} cancels, {c.after_payment} after the business had paid</Text>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  name: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.textMuted },
});
