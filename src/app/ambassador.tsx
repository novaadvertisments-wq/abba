import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { SkeletonCard } from "@/components/Skeleton";
import { AmbassadorDashboard, DashboardMember, ghs, loadAmbassadorDashboard } from "@/lib/ambassadors";
import { platformLabel } from "@/lib/novaProfile";
import { colors, gold, radius, spacing, textOnArt, typography } from "@/theme";

// The dashboard of one ambassador deal: how far along it is. Businesses see every Nova, a Nova sees their own line.
export default function AmbassadorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<AmbassadorDashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!id) return;
    loadAmbassadorDashboard(id).then((r) => {
      setLoading(false);
      if (r.ok) { setData(r.data); setError(""); } else setError(r.message);
    });
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalPosts = data ? data.posts_each * Math.max(1, data.members.length) : 0;
  const donePosts = data ? data.members.reduce((s, m) => s + m.posts_done, 0) : 0;
  const pct = totalPosts > 0 ? Math.round((donePosts / totalPosts) * 100) : 0;

  return (
    <GraffitiBackground variant="campaigns" strength={1}>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
            <Text style={styles.title} numberOfLines={2}>{data?.title ?? "Ambassador deal"}</Text>
          </View>

          {loading ? (
            <View style={{ gap: spacing.sm }} accessibilityLabel="Loading the dashboard"><SkeletonCard lines={3} /><SkeletonCard lines={2} /></View>
          ) : error || !data ? (
            <View style={{ gap: spacing.sm }}>
              <FormMessage message={error || "We could not open this deal."} />
              <Button title="Try again" variant="secondary" onPress={() => { setLoading(true); load(); }} />
            </View>
          ) : (
            <>
              <Card style={styles.hero}>
                <Text style={styles.big}>{donePosts}<Text style={styles.bigOf}> of {totalPosts} posts done</Text></Text>
                <View style={styles.track}><View style={[styles.fill, { width: `${pct}%` }]} /></View>
                <View style={styles.chips}>
                  <Pill icon="calendar-outline" text={`Month ${Math.min(data.months_paid + (data.months_paid < data.months ? 1 : 0), data.months)} of ${data.months}`} />
                  <Pill icon="megaphone-outline" text={platformLabel(data.service)} />
                  <Pill icon="cash-outline" text={`${ghs(data.price_per_post_pesewas)} a post`} money />
                </View>
              </Card>

              {data.members.length === 0 ? (
                <Card><Text style={styles.empty}>No Nova has started yet. It begins once a Nova accepts and the first month is paid.</Text></Card>
              ) : (
                data.members.map((m) => <MemberCard key={m.nova_id} m={m} total={data.posts_each} business={data.role === "business"} />)
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

function Pill({ icon, text, money }: { icon: keyof typeof Ionicons.glyphMap; text: string; money?: boolean }) {
  return (
    <View style={styles.pill}>
      <Ionicons name={icon} size={14} color={money ? gold : colors.textMuted} />
      <Text style={[styles.pillText, money && { color: gold }]}>{text}</Text>
    </View>
  );
}

function MemberCard({ m, total, business }: { m: DashboardMember; total: number; business: boolean }) {
  const pct = total > 0 ? Math.round((m.posts_done / total) * 100) : 0;
  const note =
    m.status === "paused" ? "On hold: views too low"
    : m.status === "leaving" ? "Finishing paid posts, then leaving"
    : m.posts_running > 0 ? `${m.posts_running} up now`
    : m.next_due ? `Next post due ${new Date(m.next_due).toLocaleDateString("en-GH", { day: "numeric", month: "short" })}`
    : m.posts_paid > m.posts_done ? "Waiting to post" : "Up to date";
  return (
    <Card style={{ gap: spacing.xs }}>
      <View style={styles.row}>
        <Text style={styles.name}>{business ? (m.handle || "A Nova") : "Your progress"}</Text>
        <Text style={styles.count}>{m.posts_done}/{total}</Text>
      </View>
      <View style={styles.track}><View style={[styles.fill, { width: `${pct}%` }]} /></View>
      <Text style={styles.meta}>{m.posts_paid} paid for · {note}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm + 4, marginTop: spacing.sm },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  title: { ...textOnArt, ...typography.title, color: colors.text, flex: 1 },
  hero: { gap: spacing.sm },
  big: { fontSize: 34, fontWeight: "800", color: colors.text },
  bigOf: { ...typography.label, color: colors.textMuted },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.skeleton, overflow: "hidden" },
  fill: { height: 12, borderRadius: 6, backgroundColor: colors.accent },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { ...typography.caption, color: colors.text, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  name: { ...typography.heading, color: colors.text },
  count: { ...typography.heading, color: colors.accent },
  meta: { ...typography.caption, color: colors.textMuted },
  empty: { ...typography.body, color: colors.textMuted },
});
