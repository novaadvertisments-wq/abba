import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { FormHeader, FormPanel, Heading, Hint } from "@/components/FormKit";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { loadFavourites, setFavourite, type Favourite } from "@/lib/favourites";
import { ghs } from "@/lib/reports";
import { colors, gold, radius, spacing, typography } from "@/theme";

const n = (v: number) => v.toLocaleString("en-GH");

// The Novas you chose to work with again.
export default function MyNovas() {
  const router = useRouter();
  const [list, setList] = useState<Favourite[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    const r = await loadFavourites();
    if (r.ok) { setList(r.list); setError(""); } else setError(r.message);
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const remove = async (f: Favourite) => {
    setBusyId(f.nova_id);
    const r = await setFavourite(f.nova_id, false);
    setBusyId("");
    if (!r.ok) return setError(r.message);
    setList((cur) => (cur ?? []).filter((x) => x.nova_id !== f.nova_id));
  };

  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <FormHeader title="My Novas" onBack={() => router.back()} />
          <Hint>Novas you want to work with again. When you post a group or bundle deal they get the first places and are told straight away. Any space left is filled by other Novas.</Hint>
          <FormMessage message={error} />
          {list === null && !error ? <ActivityIndicator color={gold} /> : null}
          {list && list.length === 0 ? (
            <FormPanel>
              <Heading>No saved Novas yet</Heading>
              <Hint>After a deal, open Results and work again and tick the Novas you liked.</Hint>
            </FormPanel>
          ) : null}
          {(list ?? []).map((f) => (
            <FormPanel key={f.nova_id}>
              <Heading>{f.nova_name}{f.city ? ` · ${f.city}` : ""}</Heading>
              <View style={styles.stats}>
                <Stat label="Deals" value={`${f.finished} done of ${f.deals}`} />
                <Stat label="Verified views" value={n(f.views)} />
                <Stat label="Days kept" value={f.promised_days > 0 ? `${f.verified_days} of ${f.promised_days}` : "-"} />
                <Stat label="Cost per 1,000 views" value={f.cost_per_1000_pesewas !== null ? ghs(f.cost_per_1000_pesewas) : "-"} />
              </View>
              {f.my_stars ? <Text style={styles.sub}>You gave {f.my_stars} star{f.my_stars === 1 ? "" : "s"}</Text> : null}
              <Button title="Remove from my Novas" variant="secondary" loading={busyId === f.nova_id} onPress={() => remove(f)} />
            </FormPanel>
          ))}
          <Hint>To send one Nova a direct offer, open the offer you want on the Offers tab and choose Work with this Nova again.</Hint>
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { width: "48%", flexGrow: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  statValue: { fontSize: 18, fontWeight: "800", color: gold },
  statLabel: { ...typography.caption, color: colors.textMuted },
  sub: { ...typography.caption, color: colors.textMuted },
});
