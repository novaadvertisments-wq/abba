import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { FormHeader, FormPanel, Heading, Hint } from "@/components/FormKit";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { loadWrapup, setFavourite, type WrapKind, type WrapNova } from "@/lib/favourites";
import { ghs } from "@/lib/reports";
import { colors, gold, radius, spacing, typography } from "@/theme";

const n = (v: number) => v.toLocaleString("en-GH");

// After a deal: how each Nova did, and a tick to work with them again.
export default function Wrapup() {
  const router = useRouter();
  const { kind, id } = useLocalSearchParams<{ kind: WrapKind; id: string }>();
  const [novas, setNovas] = useState<WrapNova[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!kind || !id) return;
    loadWrapup(kind, id).then((r) => (r.ok ? setNovas(r.novas) : setError(r.message)));
  }, [kind, id]);

  const toggle = async (x: WrapNova) => {
    setBusyId(x.nova_id);
    setError("");
    const r = await setFavourite(x.nova_id, !x.saved);
    setBusyId("");
    if (!r.ok) return setError(r.message);
    setNovas((cur) => (cur ?? []).map((v) => (v.nova_id === x.nova_id ? { ...v, saved: !x.saved } : v)));
  };

  const saved = (novas ?? []).filter((x) => x.saved).length;
  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <FormHeader title="Results and work again" onBack={() => router.back()} />
          <Hint>Here is how each Nova did. Tick the ones you want to work with again. Next time you post a group or bundle deal, they get the first places.</Hint>
          <FormMessage message={error} />
          {novas === null && !error ? <ActivityIndicator color={gold} /> : null}
          {novas && novas.length === 0 ? (
            <FormPanel><Heading>No Novas yet</Heading><Hint>Nobody has joined this deal.</Hint></FormPanel>
          ) : null}
          {(novas ?? []).map((x) => (
            <FormPanel key={x.nova_id}>
              <Heading>{x.nova}</Heading>
              {x.deals === 0 ? (
                <Hint>No results yet. They show here once the Nova starts posting.</Hint>
              ) : (
                <View style={styles.stats}>
                  <Stat label="Verified views" value={n(x.views)} />
                  <Stat label="Days kept" value={`${x.verified_days} of ${x.promised_days}`} />
                  <Stat label="Cost per 1,000 views" value={x.cost_per_1000_pesewas !== null ? ghs(x.cost_per_1000_pesewas) : "-"} />
                  <Stat label="Money returned" value={ghs(x.refunded_pesewas)} />
                </View>
              )}
              {x.my_stars ? <Text style={styles.sub}>You gave {x.my_stars} star{x.my_stars === 1 ? "" : "s"}</Text> : null}
              {x.low_views ? <Text style={styles.sub}>Fewer views than this Nova usually gets.</Text> : null}
              <Button
                title={x.saved ? "Saved. Tap to remove" : "Work with again"}
                variant={x.saved ? "secondary" : "primary"}
                loading={busyId === x.nova_id}
                onPress={() => toggle(x)}
              />
            </FormPanel>
          ))}
          {novas && novas.length > 0 ? (
            <Button title={saved > 0 ? `Done (${saved} saved)` : "Done, no one to save"} variant="secondary" onPress={() => router.back()} />
          ) : null}
          <Hint>Only views ABBA has checked are counted.</Hint>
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
