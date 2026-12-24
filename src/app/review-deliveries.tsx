// Reviewers decide delivery screenshots (Day 34) that the automatic checks could not pass: a different account name,
// a post age that does not match, an edited or AI-looking picture, or a post made late.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { DeliveryReview, decideDelivery, loadDeliveryReviews, whenText } from "@/lib/deals";
import { platformLabel } from "@/lib/novaProfile";
import { isReviewer, shotUrl } from "@/lib/verification";
import { colors, spacing, typography } from "@/theme";

const FLAG_WORDS: Record<string, string> = {
  handle_mismatch: "The account name on the screenshot is not the Nova's account.",
  age_mismatch: "The age of this post does not match the first screenshot.",
  looks_edited: "The automatic check thinks the screenshot was edited.",
  ai_suspected: "The automatic check thinks the picture may be generated or fake.",
  low_confidence: "The automatic check was not sure what it saw.",
  start_proof_too_old: "The post was already old when the start screenshot was sent.",
  posted_before_payment: "The post is older than the payment.",
  posted_too_late: "The post was made after the allowed time.",
  ai_unavailable: "The automatic reader was not available.",
};

export default function ReviewDeliveries() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [items, setItems] = useState<DeliveryReview[]>([]);
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const ok = await isReviewer();
    setAllowed(ok);
    if (!ok) return;
    const r = await loadDeliveryReviews();
    if (!r.ok) return setError(r.message);
    setItems(r.items);
    const entries = await Promise.all(r.items.map(async (i) => [i.shot_id, await shotUrl(i.file_path)] as const));
    setUrls(Object.fromEntries(entries));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (i: DeliveryReview, accept: boolean) => {
    setBusy(i.shot_id);
    const r = await decideDelivery(i.shot_id, accept, "");
    setBusy("");
    if (!r.ok) setError(r.message);
    else {
      setError("");
      await load();
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>Delivery screenshots</Text>
        </View>
        {allowed === null ? <SkeletonCard lines={3} /> : allowed === false ? (
          <Card><Text style={styles.body}>This area is only for ABBA reviewers.</Text></Card>
        ) : (
          <>
            <FormMessage message={error} />
            {items.length === 0 && <Card><Text style={styles.body}>Nothing waiting. Flagged delivery screenshots appear here.</Text></Card>}
            {items.map((i) => (
              <Card key={i.shot_id} style={{ gap: 8 }}>
                <Text style={styles.name}>{i.title || "Deal"} · {i.kind === "start" ? "START" : "END"}</Text>
                <Text style={styles.meta}>{i.nova_name} · {platformLabel(i.service)} · sent {whenText(i.created_at)}</Text>
                {i.age_hours !== null && <Text style={styles.meta}>The check read the post age as {Math.round(i.age_hours * 10) / 10} hours{i.views !== null ? ` and ${i.views} views` : ""}.</Text>}
                {i.flags.map((f) => <Text key={f} style={styles.flag}>• {FLAG_WORDS[f] ?? f}</Text>)}
                {urls[i.shot_id] ? <Image source={{ uri: urls[i.shot_id] as string }} style={styles.img} resizeMode="contain" /> : <Text style={styles.meta}>The picture could not be loaded.</Text>}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}><Button title="Accept" loading={busy === i.shot_id} onPress={() => decide(i, true)} /></View>
                  <View style={{ flex: 1 }}><Button title="Send back" variant="secondary" loading={busy === i.shot_id} onPress={() => decide(i, false)} /></View>
                </View>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBtn: { padding: 6 },
  title: { ...typography.heading, color: colors.text, flex: 1 },
  body: { ...typography.body, color: colors.text },
  name: { ...typography.label, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  flag: { ...typography.caption, color: colors.danger },
  img: { width: "100%", height: 420, borderRadius: 12 },
  row: { flexDirection: "row", gap: spacing.sm },
});
