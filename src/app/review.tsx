// The human review queue (Day 15), redesigned on Day 20: first a tidy list of usernames, then one username at a time.
// Only reviewers (set in the database) see anything here.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { ServiceTile } from "@/components/ServiceTile";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { platformLabel } from "@/lib/novaProfile";
import {
  FLAG_TEXT,
  RecheckItem,
  ReviewItem,
  SHOT_KINDS,
  decideRecheck,
  decideShot,
  isReviewer,
  loadQueue,
  loadRecheckQueue,
  shotUrl,
} from "@/lib/verification";
import { shortNumber } from "@/lib/validation";
import { colors, spacing, typography } from "@/theme";

// How long ago, in a few letters.
function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / (60 * 24))}d`;
}

type Person = { key: string; service: string; handle: string; nova: string; items: ReviewItem[]; foul: boolean; oldest: string };

const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function ReviewScreen() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [rechecks, setRechecks] = useState<RecheckItem[]>([]);
  const [tab, setTab] = useState<"shots" | "rechecks">("shots");
  const [personKey, setPersonKey] = useState("");
  const [recheckId, setRecheckId] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [updated, setUpdated] = useState<Date | null>(null);
  const firstLoad = useRef(true);

  const load = useCallback(async () => {
    const ok = await isReviewer();
    setAllowed(ok);
    if (!ok) {
      setLoading(false);
      return;
    }
    const [q, r] = await Promise.all([loadQueue(), loadRecheckQueue()]);
    if (q.ok) {
      setItems(q.items);
      // Whatever is waiting when the inbox first opens counts as seen; later arrivals are "new".
      if (firstLoad.current) setSeen(new Set(q.items.map((i) => i.shot_id)));
    }
    if (r.ok) setRechecks(r.items);
    firstLoad.current = false;
    setError(!q.ok ? q.message : !r.ok ? r.message : "");
    setUpdated(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // The inbox updates itself every 15 seconds while it is open, so new screenshots simply appear.
  useEffect(() => {
    if (allowed !== true) return;
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [allowed, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // One row per account: its waiting screenshots together, the oldest waiting first.
  const people = useMemo<Person[]>(() => {
    const map = new Map<string, Person>();
    for (const it of items) {
      const key = `${it.service}|${it.handle}|${it.nova_name ?? ""}`;
      const p = map.get(key) ?? { key, service: it.service, handle: it.handle, nova: it.nova_name ?? "A Nova", items: [], foul: false, oldest: it.created_at };
      p.items.push(it);
      p.foul = p.foul || it.outcome === "foul";
      if (it.created_at < p.oldest) p.oldest = it.created_at;
      map.set(key, p);
    }
    return [...map.values()].sort((a, b) => a.oldest.localeCompare(b.oldest));
  }, [items]);

  const newCount = items.filter((i) => !seen.has(i.shot_id)).length;
  const person = people.find((p) => p.key === personKey);
  const openPerson = (p: Person) => {
    setPersonKey(p.key);
    setSeen((cur) => new Set([...cur, ...p.items.map((i) => i.shot_id)]));
  };
  const recheck = rechecks.find((r) => r.id === recheckId);
  const inDetail = !!(tab === "shots" ? person : recheck);

  // Back from a detail to the list. If the person has nothing left, the list is shown anyway.
  const goBack = () => {
    if (inDetail) {
      setPersonKey("");
      setRecheckId("");
    } else {
      router.back();
    }
  };

  const shotDone = (id: string) => setItems((l) => l.filter((x) => x.shot_id !== id));
  const recheckDone = (id: string) => {
    setRechecks((l) => l.filter((x) => x.id !== id));
    setRecheckId("");
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View style={styles.head}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {tab === "shots" && person ? `@${person.handle.replace(/^@/, "")}` : tab === "rechecks" && recheck ? `@${recheck.handle.replace(/^@/, "")}` : "Screenshot inbox"}
          </Text>
          {!inDetail && updated ? <Text style={styles.live}>● Live · {clock(updated)}</Text> : null}
        </View>

        {!inDetail && allowed === true && (
          <Button title="Delivery screenshots (paid deals)" variant="secondary" onPress={() => router.push("/review-deliveries")} />
        )}

        {loading ? (
          <SkeletonCard lines={4} />
        ) : allowed === false ? (
          <Card style={styles.card}>
            <Text style={styles.body}>This area is only for ABBA reviewers.</Text>
          </Card>
        ) : (
          <>
            <FormMessage message={error} />
            {!inDetail && (
              <View style={styles.tabs}>
                <Chip label={`Screenshots (${items.length})`} selected={tab === "shots"} onPress={() => setTab("shots")} />
                <Chip label={`Re-checks (${rechecks.length})`} selected={tab === "rechecks"} onPress={() => setTab("rechecks")} />
              </View>
            )}

            {tab === "shots" && !person && (
              <>
                {newCount > 0 ? (
                  <View style={styles.banner}>
                    <Ionicons name="notifications" size={18} color={colors.onAccent} />
                    <Text style={styles.bannerText}>{newCount} new {newCount === 1 ? "screenshot" : "screenshots"} just arrived</Text>
                  </View>
                ) : null}
                {!error && people.length === 0 ? (
                  <Card style={styles.card}>
                    <Text style={styles.cardTitle}>Nothing waiting</Text>
                    <Text style={styles.body}>Every screenshot has been decided. Pull down to check again.</Text>
                  </Card>
                ) : null}
                {people.map((p) => (
                  <PersonRow key={p.key} p={p} newIds={new Set(p.items.filter((i) => !seen.has(i.shot_id)).map((i) => i.shot_id))} onOpen={() => openPerson(p)} />
                ))}
              </>
            )}

            {tab === "shots" && person &&
              person.items.map((it) => <ShotReview key={it.shot_id} item={it} onDone={() => shotDone(it.shot_id)} />)}

            {tab === "rechecks" && !recheck && (
              <>
                {!error && rechecks.length === 0 ? (
                  <Card style={styles.card}>
                    <Text style={styles.cardTitle}>No re-check requests</Text>
                    <Text style={styles.body}>When a Nova asks for an early re-check it shows up here.</Text>
                  </Card>
                ) : null}
                {rechecks.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => setRecheckId(r.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Re-check request from @${r.handle.replace(/^@/, "")}`}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <ServiceTile id={r.service} size={46} label={platformLabel(r.service)} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>@{r.handle.replace(/^@/, "")}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {r.nova_name ?? "A Nova"} · {ago(r.created_at)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.iconMuted} />
                  </Pressable>
                ))}
              </>
            )}

            {tab === "rechecks" && recheck && <RecheckReview item={recheck} onDone={() => recheckDone(recheck.id)} />}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// One Nova in the inbox: who they are, and a strip of their waiting screenshots as they come in.
function PersonRow({ p, newIds, onOpen }: { p: Person; newIds: Set<string>; onOpen: () => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const shown = p.items.slice(0, 4);
  const ids = shown.map((i) => i.shot_id).join(",");

  useEffect(() => {
    let live = true;
    shown.forEach((it) => {
      if (urls[it.shot_id]) return;
      shotUrl(it.file_path).then((u) => live && u && setUrls((cur) => ({ ...cur, [it.shot_id]: u })));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`@${p.handle.replace(/^@/, "")}, ${p.items.length} waiting`}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}
    >
      <View style={styles.personTop}>
        <ServiceTile id={p.service} size={46} label={platformLabel(p.service)} />
        <View style={styles.flex}>
          <Text style={styles.rowTitle} numberOfLines={1}>@{p.handle.replace(/^@/, "")}</Text>
          <Text style={styles.meta} numberOfLines={1}>{p.nova} · waiting {ago(p.oldest)}</Text>
        </View>
        {newIds.size > 0 ? <View style={styles.newPill}><Text style={styles.newText}>{newIds.size} NEW</Text></View> : null}
        {p.foul ? <View style={styles.foulDot} accessibilityLabel="Suspected foul play" /> : null}
        <View style={styles.count}><Text style={styles.countText}>{p.items.length}</Text></View>
      </View>
      <View style={styles.strip}>
        {shown.map((it) => (
          <View key={it.shot_id} style={[styles.thumbWrap, newIds.has(it.shot_id) && styles.thumbNew]}>
            {urls[it.shot_id] ? <Image source={{ uri: urls[it.shot_id] }} style={styles.thumb} resizeMode="cover" /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
            <Text style={styles.thumbLabel} numberOfLines={1}>{SHOT_KINDS.find((k) => k.id === it.kind)?.label ?? it.kind}</Text>
          </View>
        ))}
        {p.items.length > shown.length ? <Text style={styles.more}>+{p.items.length - shown.length}</Text> : null}
      </View>
    </Pressable>
  );
}

// One screenshot: the picture first, then why it is here, then three choices. The note is only asked for when sending back.
function ShotReview({ item, onDone }: { item: ReviewItem; onDone: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [mode, setMode] = useState<"" | "back" | "fake">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    shotUrl(item.file_path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [item.file_path]);

  const ai = item.ai_result ?? {};
  const read = (k: string) => (ai[k] === undefined || ai[k] === null || ai[k] === "" ? "not read" : String(ai[k]));
  const kind = SHOT_KINDS.find((k) => k.id === item.kind)?.label ?? item.kind;
  const signs = typeof ai.ai_signs === "string" ? ai.ai_signs : "";

  const decide = async (decision: "approve" | "reject", cheating = false) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const r = await decideShot(item.shot_id, decision, note.trim(), cheating);
    setBusy(false);
    if (r.ok) onDone();
    else setError(r.message);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.shotHead}>
        <Text style={styles.cardTitle}>{kind}</Text>
        <Text style={styles.meta}>{ago(item.created_at)} ago</Text>
      </View>
      <Text style={styles.meta}>
        Says {item.followers > 0 ? `${shortNumber(item.followers)} followers, ` : ""}usual views {shortNumber(item.avg_views)} · poster code {item.poster_code}
      </Text>
      {url ? (
        <Pressable onPress={() => setZoom(true)} accessibilityRole="imagebutton" accessibilityLabel="Open the screenshot full screen">
          <Image source={{ uri: url }} style={styles.shot} resizeMode="contain" />
        </Pressable>
      ) : (
        <View style={[styles.shot, styles.shotEmpty]}>
          <Text style={styles.meta}>Loading the picture…</Text>
        </View>
      )}
      <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
        <Pressable style={styles.zoomBack} onPress={() => setZoom(false)} accessibilityLabel="Close the screenshot">
          {url ? <Image source={{ uri: url }} style={styles.zoomImg} resizeMode="contain" /> : null}
          <View style={styles.zoomClose}>
            <Ionicons name="close" size={26} color={colors.text} />
          </View>
        </Pressable>
      </Modal>

      {item.outcome === "foul" ? (
        <View style={styles.flagRow}>
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={styles.warn}>The checks suspect foul play on this one.</Text>
        </View>
      ) : null}
      {item.flags.length > 0 ? (
        item.flags.map((f) => (
          <View key={f} style={styles.flagRow}>
            <Ionicons name="flag-outline" size={16} color={colors.textMuted} />
            <Text style={styles.body}>{FLAG_TEXT[f] ?? f}</Text>
          </View>
        ))
      ) : (
        <Text style={styles.meta}>The automatic check could not decide, and raised no flags.</Text>
      )}
      {signs ? <Text style={styles.meta} selectable>Check note: {signs}</Text> : null}

      <Pressable onPress={() => setAiOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: aiOpen }} accessibilityLabel="Show what the check read" style={styles.aiHead}>
        <Ionicons name="sparkles-outline" size={16} color={colors.textMuted} />
        <Text style={styles.meta}>What the check read</Text>
        <View style={styles.flex} />
        <Ionicons name={aiOpen ? "chevron-down" : "chevron-forward"} size={16} color={colors.iconMuted} />
      </Pressable>
      {aiOpen ? (
        <Text style={styles.body} selectable>
          Code: {read("code_text")} · Views: {read("views")} · Followers: {read("followers")} · Handle: {read("handle")}
          {item.kind === "profile" ? ` · Posts read: ${read("posts_read")} · Median views: ${read("median_views")}` : ""}
        </Text>
      ) : null}

      {mode ? (
        <>
          <TextField label={mode === "fake" ? "Note for the Nova (they will read it)" : "Note for the Nova (needed to send it back)"} value={note} onChangeText={setNote} maxLength={300} multiline />
          <FormMessage message={error} />
          <Button
            title={mode === "fake" ? "Confirm: it is fake (locks it)" : "Confirm: send back"}
            loading={busy}
            onPress={() => decide("reject", mode === "fake")}
          />
          <Button title="Cancel" variant="secondary" disabled={busy} onPress={() => { setMode(""); setError(""); }} />
        </>
      ) : (
        <>
          <FormMessage message={error} />
          <View style={styles.actions}>
            <Pressable onPress={() => decide("approve")} disabled={busy} accessibilityRole="button" accessibilityLabel="Approve" style={[styles.act, styles.actMain, busy && styles.disabled]}>
              <Ionicons name="checkmark" size={22} color={colors.onAccent} />
              <Text style={styles.actMainText}>Approve</Text>
            </Pressable>
            <Pressable onPress={() => setMode("back")} disabled={busy} accessibilityRole="button" accessibilityLabel="Send back" style={[styles.act, styles.actSide]}>
              <Ionicons name="arrow-undo" size={22} color={colors.text} />
            </Pressable>
            <Pressable onPress={() => setMode("fake")} disabled={busy} accessibilityRole="button" accessibilityLabel="Send back as fake" style={[styles.act, styles.actSide]}>
              <Ionicons name="flag" size={22} color={colors.danger} />
            </Pressable>
          </View>
        </>
      )}
    </Card>
  );
}

// One re-check request: the reason first, then the numbers a person needs to answer fairly.
function RecheckReview({ item, onDone }: { item: RecheckItem; onDone: () => void }) {
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const decide = async (decision: "approve" | "decline") => {
    if (busy) return;
    setBusy(true);
    setError("");
    const r = await decideRecheck(item.id, decision, note.trim());
    setBusy(false);
    if (r.ok) onDone();
    else setError(r.message);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.shotHead}>
        <View style={styles.rowInline}>
          <ServiceTile id={item.service} size={40} label={platformLabel(item.service)} />
          <View>
            <Text style={styles.cardTitle}>{item.nova_name ?? "A Nova"}</Text>
            <Text style={styles.meta}>{platformLabel(item.service)}</Text>
          </View>
        </View>
        <Text style={styles.meta}>{ago(item.created_at)} ago</Text>
      </View>
      <Text style={styles.sub}>Their reason</Text>
      <Text style={styles.reason} selectable>{item.reason}</Text>
      <Text style={styles.sub}>Their numbers</Text>
      <Text style={styles.body}>
        {item.followers > 0 ? `${shortNumber(item.followers)} followers · ` : ""}usual views {shortNumber(item.avg_views)} · {item.lumens} Lumens · {item.verified ? "verified" : "not verified"} · {item.flags} {item.flags === 1 ? "flag" : "flags"}
      </Text>
      {declining ? (
        <>
          <TextField label="Note for the Nova (needed to decline)" value={note} onChangeText={setNote} maxLength={300} multiline />
          <FormMessage message={error} />
          <Button title="Confirm: decline" loading={busy} onPress={() => decide("decline")} />
          <Button title="Cancel" variant="secondary" disabled={busy} onPress={() => { setDeclining(false); setError(""); }} />
        </>
      ) : (
        <>
          <FormMessage message={error} />
          <View style={styles.actions}>
            <Pressable onPress={() => decide("approve")} disabled={busy} accessibilityRole="button" accessibilityLabel="Approve the re-check" style={[styles.act, styles.actMain, busy && styles.disabled]}>
              <Ionicons name="checkmark" size={22} color={colors.onAccent} />
              <Text style={styles.actMainText}>Approve</Text>
            </Pressable>
            <Pressable onPress={() => setDeclining(true)} disabled={busy} accessibilityRole="button" accessibilityLabel="Decline the re-check" style={[styles.act, styles.actSide]}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  flex: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  live: { ...typography.caption, color: colors.accent, marginLeft: "auto" },
  banner: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.accent, borderRadius: 18, paddingVertical: 10, paddingHorizontal: spacing.md },
  bannerText: { ...typography.label, color: colors.onAccent },
  person: { gap: spacing.sm, padding: spacing.md, borderRadius: 24, borderCurve: "continuous", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  personTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  newPill: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  newText: { fontSize: 11, fontWeight: "800", color: colors.onAccent },
  strip: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  thumbWrap: { width: 70, gap: 3, padding: 2, borderRadius: 12, borderWidth: 2, borderColor: "transparent" },
  thumbNew: { borderColor: colors.accent },
  thumb: { width: 62, height: 90, borderRadius: 8, backgroundColor: "#000" },
  thumbEmpty: { backgroundColor: colors.surfaceRaised },
  thumbLabel: { fontSize: 10, color: colors.textMuted },
  more: { ...typography.label, color: colors.textMuted, alignSelf: "center", marginLeft: 4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  title: { ...typography.title, color: colors.text, flexShrink: 1 },
  tabs: { flexDirection: "row", gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 24, borderCurve: "continuous", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  pressed: { opacity: 0.75 },
  rowTitle: { ...typography.heading, color: colors.text },
  rowInline: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  count: { minWidth: 30, height: 30, paddingHorizontal: 9, borderRadius: 15, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  countText: { ...typography.label, color: colors.text, fontVariant: ["tabular-nums"] },
  foulDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  card: { gap: spacing.sm },
  cardTitle: { ...typography.heading, color: colors.text },
  shotHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sub: { ...typography.label, color: colors.accent, marginTop: spacing.sm },
  body: { ...typography.body, color: colors.textMuted, flexShrink: 1 },
  reason: { ...typography.body, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  warn: { ...typography.label, color: colors.danger },
  flagRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  aiHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs },
  shot: { width: "100%", height: 420, borderRadius: 16, borderCurve: "continuous", backgroundColor: "#000" },
  shotEmpty: { alignItems: "center", justifyContent: "center" },
  zoomBack: { flex: 1, backgroundColor: colors.scrimStrong, alignItems: "center", justifyContent: "center" },
  zoomImg: { width: "100%", height: "88%" },
  zoomClose: { position: "absolute", top: 48, right: 20 },
  actions: { flexDirection: "row", gap: spacing.sm },
  act: { height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: spacing.sm },
  actMain: { flex: 1, backgroundColor: colors.accent },
  actMainText: { ...typography.label, fontSize: 16, fontWeight: "800", color: colors.onAccent },
  actSide: { width: 54, backgroundColor: colors.surfaceRaised, borderWidth: 1.5, borderColor: colors.borderStrong },
  disabled: { opacity: 0.5 },
});
