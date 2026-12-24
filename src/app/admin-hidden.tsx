// Admin: businesses that are quietly hidden from new opportunities.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { isAdmin } from "@/lib/admin";
import { ShadowBan, liftShadowBan, loadShadowBans } from "@/lib/shadowBans";
import { colors, spacing, typography } from "@/theme";

export default function AdminHidden() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [items, setItems] = useState<ShadowBan[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const ok = await isAdmin();
    setAllowed(ok);
    if (!ok) return;
    const r = await loadShadowBans();
    if (r.ok) setItems(r.items);
    else setError(r.message);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const lift = async (id: string) => {
    setBusy(id);
    const r = await liftShadowBan(id);
    setBusy("");
    if (!r.ok) return setError(r.message);
    await load();
  };

  if (allowed === false) return <SafeAreaView style={styles.safe}><Text style={styles.body}>This page is for admins.</Text></SafeAreaView>;
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Quietly hidden</Text>
        <Text style={styles.body}>These businesses do not appear in new opportunities for Novas. They are not told. A strike is an agreed price after a real chat with no payment in 7 days. Check each one before leaving it in place: a business may simply have changed its mind.</Text>
        <FormMessage message={error} />
        {items === null ? <SkeletonCard /> : items.length === 0 ? <Text style={styles.body}>Nobody is hidden.</Text> : items.map((b) => (
          <Card key={b.ban_id}>
            <Text style={styles.name}>{b.business_name || "A business"}</Text>
            <Text style={styles.body}>{b.reason}</Text>
            <Text style={styles.meta}>{b.strikes} strikes · {b.active ? (b.until_at ? `hidden until ${new Date(b.until_at).toLocaleDateString()}` : "hidden for good") : "no longer hidden"}</Text>
            {b.active && <Button title="Show them again" variant="secondary" loading={busy === b.ban_id} onPress={() => lift(b.ban_id)} />}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  title: { ...typography.title, color: colors.text },
  name: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.textMuted },
  meta: { ...typography.caption, color: colors.textFaint },
});
