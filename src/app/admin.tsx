// The admin dashboard (Day 30): numbers at a glance, the screenshot inbox, and the people on ABBA.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { AdminUser, Overview, isAdmin, loadAdminUsers, loadOverview } from "@/lib/admin";
import { isReviewer, loadQueue, loadRecheckQueue } from "@/lib/verification";
import { colors, gold, spacing, typography } from "@/theme";

const n = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toLocaleString("en-GH"));
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "never");
const ROLE: Record<AdminUser["role"], string> = { business: "Business", nova: "Nova", both: "Business + Nova", new: "No profile yet" };

export default function AdminDashboard() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [ov, setOv] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [waiting, setWaiting] = useState<{ shots: number; rechecks: number } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const ok = await isAdmin();
    setAllowed(ok);
    if (!ok) return setLoading(false);
    const [o, u, rev] = await Promise.all([loadOverview(), loadAdminUsers(search), isReviewer()]);
    if (o.ok) setOv(o.data);
    if (u.ok) setUsers(u.users);
    setError(!o.ok ? o.message : !u.ok ? u.message : "");
    if (rev) {
      const [q, r] = await Promise.all([loadQueue(), loadRecheckQueue()]);
      setWaiting({ shots: q.ok ? q.items.length : 0, rechecks: r.ok ? r.items.length : 0 });
    } else setWaiting(null);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}>
        <View style={styles.head}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>Admin</Text>
        </View>

        {loading && !ov ? (
          <SkeletonCard lines={4} />
        ) : allowed === false ? (
          <Card><Text style={styles.body}>This area is only for ABBA admins.</Text></Card>
        ) : (
          <>
            <FormMessage message={error} />

            <Pressable onPress={() => router.push("/review")} accessibilityRole="button" style={({ pressed }) => [styles.inbox, pressed && { opacity: 0.8 }]}>
              <Ionicons name="images-outline" size={28} color={colors.onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inboxTitle}>Screenshot inbox</Text>
                <Text style={styles.inboxSub}>
                  {waiting === null ? "Open the inbox" : `${waiting.shots} waiting · ${waiting.rechecks} re-check ${waiting.rechecks === 1 ? "request" : "requests"}`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onAccent} />
            </Pressable>

            <Pressable onPress={() => router.push("/admin-money")} accessibilityRole="button" style={({ pressed }) => [styles.inbox, pressed && { opacity: 0.8 }]}>
              <Ionicons name="cash-outline" size={28} color={colors.onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inboxTitle}>Money desk</Text>
                <Text style={styles.inboxSub}>Who to pay, refunds, and what is left for ABBA</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onAccent} />
            </Pressable>

            <Pressable onPress={() => router.push("/admin-terms")} accessibilityRole="button" style={({ pressed }) => [styles.inbox, pressed && { opacity: 0.8 }]}>
              <Ionicons name="document-text-outline" size={28} color={colors.onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inboxTitle}>How payments work</Text>
                <Text style={styles.inboxSub}>The wording people agree to, and who agreed</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onAccent} />
            </Pressable>

            <Pressable onPress={() => router.push("/admin-hidden")} accessibilityRole="button" style={({ pressed }) => [styles.inbox, pressed && { opacity: 0.8 }]}>
              <Ionicons name="eye-off-outline" size={28} color={colors.onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inboxTitle}>Quietly hidden</Text>
                <Text style={styles.inboxSub}>Businesses whose deals vanish after a chat</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onAccent} />
            </Pressable>

            <Pressable onPress={() => router.push("/admin-watch")} accessibilityRole="button" style={({ pressed }) => [styles.inbox, pressed && { opacity: 0.8 }]}>
              <Ionicons name="search-outline" size={28} color={colors.onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inboxTitle}>Watch list</Text>
                <Text style={styles.inboxSub}>Shared numbers and accounts, and who cancels a lot</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onAccent} />
            </Pressable>

            <Text style={styles.heading}>Right now</Text>
            <View style={styles.grid}>
              <Tile label="People" value={n(ov?.users)} sub={`${n(ov?.new_users_7d)} new this week`} />
              <Tile label="Businesses" value={n(ov?.businesses)} />
              <Tile label="Novas" value={n(ov?.novas)} sub={`${n(ov?.verified)} of ${n(ov?.accounts)} accounts verified`} />
              <Tile label="Open offers" value={n(ov?.offers_open)} sub={`${n(ov?.offers_total)} ever`} />
              <Tile label="Agreed deals" value={n(ov?.deals_agreed)} />
              <Tile label="Messages today" value={n(ov?.messages_today)} />
              <Tile label="Group campaigns" value={n(ov?.groups)} />
              <Tile label="Bundle deals" value={n(ov?.bundles)} />
              <Tile label="Ambassador deals" value={n(ov?.ambassadors)} />
              <Tile label="Ratings given" value={n(ov?.ratings)} />
            </View>
            <Text style={styles.meta}>A dash means that number could not be read. Pull down to refresh.</Text>

            <Text style={styles.heading}>People</Text>
            <TextField label="Search by email or business name" value={search} onChangeText={setSearch} autoCapitalize="none" />
            {users.map((u) => (
              <View key={u.id} style={styles.user}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName} numberOfLines={1}>{u.name || u.email}</Text>
                  {!!u.name && <Text style={styles.meta} numberOfLines={1}>{u.email}</Text>}
                  <Text style={styles.meta}>{ROLE[u.role]}{u.city ? ` · ${u.city}` : ""} · joined {day(u.created_at)} · last seen {day(u.last_seen)}</Text>
                </View>
              </View>
            ))}
            {users.length === 0 && !loading && <Text style={styles.meta}>No one found.</Text>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
      {!!sub && <Text style={styles.meta}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  body: { ...typography.body, color: colors.textMuted },
  meta: { ...typography.caption, color: colors.textMuted },
  inbox: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.accent, borderRadius: 24, padding: spacing.lg },
  inboxTitle: { ...typography.heading, color: colors.onAccent },
  inboxSub: { ...typography.caption, color: colors.onAccent },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { width: "48%", flexGrow: 1, backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md, gap: 2 },
  tileValue: { fontSize: 28, fontWeight: "800", color: gold, fontVariant: ["tabular-nums"] },
  tileLabel: { ...typography.label, color: colors.text },
  user: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md },
  userName: { ...typography.label, color: colors.text },
});
