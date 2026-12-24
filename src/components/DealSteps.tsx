import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ReactNode, useEffect, useState } from "react";
import { Image, Pressable, Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { DealChat } from "@/components/DealChat";
import { RateDeal } from "@/components/RateDeal";
import { useAuth } from "@/lib/auth";
import { DealBrief, fileLink, loadBrief, saveFileToPhone } from "@/lib/dealFiles";
import { openSafeLink } from "@/lib/safeLink";
import { colors, gold, radius, spacing, typography } from "@/theme";

type Props = {
  offerId: string;
  postBy: string; // for example "Post by 15 Nov", or empty
  details: ReactNode; // everything shown on the Details tab
  demo?: boolean; // a demonstrative ad: the Nova makes the content first
};

const STEPS = ["Save file", "Post it", "Send proof"];
const DEMO_STEPS = ["Make it", "Post it", "Send proof"];
const key = (id: string) => `abba.posted.${id}`;

// The Nova's view of an agreed deal: a 1-2-3 tracker, the file, the caption, one big button.
export function DealSteps({ offerId, postBy, details, demo }: Props) {
  const router = useRouter();
  const { profile } = useAuth();
  const [tab, setTab] = useState<"todo" | "details" | "chat">("todo");
  const [brief, setBrief] = useState<DealBrief | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [preview, setPreview] = useState("");
  const [saved, setSaved] = useState(false);
  const [posted, setPosted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [made, setMade] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    loadBrief({ offerId }).then(async (r) => {
      if (!alive) return;
      if (r.ok) {
        setBrief(r.brief);
        if (r.brief?.file_path && r.brief.file_kind !== "video") {
          const url = await fileLink(r.brief.file_path);
          if (alive && url) setPreview(url);
        }
      }
      setLoaded(true);
    });
    AsyncStorage.getItem(key(offerId))
      .then((v) => alive && setPosted(v === "1"))
      .catch(() => {});
    AsyncStorage.getItem(`abba.made.${offerId}`)
      .then((v) => alive && setMade(v === "1"))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [offerId]);

  const hasFile = !!brief?.file_path;
  const fileDone = demo ? made : saved || !!brief?.i_saved || (loaded && !hasFile);
  const current = !fileDone ? 1 : !posted ? 2 : 3;
  const copyText = [brief?.caption, brief?.tags].filter(Boolean).join("\n\n");

  const saveFile = async () => {
    if (!brief) return;
    setSaving(true);
    setError("");
    const r = await saveFileToPhone({ offerId }, brief);
    setSaving(false);
    if (r.ok) setSaved(true);
    else setError(r.message);
  };

  const markMade = async () => {
    setMade(true);
    try {
      await AsyncStorage.setItem(`abba.made.${offerId}`, "1");
    } catch {}
  };

  const markPosted = async () => {
    setPosted(true);
    try {
      await AsyncStorage.setItem(key(offerId), "1");
    } catch {}
  };

  const share = async () => {
    if (!copyText) return;
    await Share.share({ message: copyText }).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const primary =
    current === 1
      ? demo
        ? { title: "I've made it", onPress: markMade, loading: false }
        : { title: "Save file", onPress: saveFile, loading: saving }
      : current === 2
        ? { title: "I posted it", onPress: markPosted, loading: false }
        : { title: "Send proof", onPress: () => router.push("/nova/poster"), loading: false };

  return (
    <View style={styles.wrap}>
      <View style={styles.tabs}>
        {(["todo", "chat", "details"] as ("todo" | "details" | "chat")[]).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} style={[styles.tab, tab === t && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t === "todo" ? "To do" : t === "chat" ? "Chat" : "Details"}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "chat" ? (
        <DealChat offerId={offerId} demo={!!demo} />
      ) : tab === "details" ? (
        <View style={styles.details}>{details}{!!profile?.id && <RateDeal offerId={offerId} novaId={profile.id} who="the business" />}</View>
      ) : (
        <>
          <View style={styles.tracker}>
            {(demo ? DEMO_STEPS : STEPS).map((label, i) => {
              const n = i + 1;
              const done = n < current;
              const now = n === current;
              return (
                <View key={label} style={styles.stepRow}>
                  {i > 0 && <View style={styles.line} />}
                  <View style={styles.step}>
                    <View style={[styles.dot, (done || now) && styles.dotOn, !done && !now && styles.dotOff]}>
                      {done ? <Ionicons name="checkmark" size={18} color={colors.onAccent} /> : <Text style={[styles.dotText, now && { color: colors.onAccent }]}>{n}</Text>}
                    </View>
                    <Text style={[styles.stepLabel, now && { color: colors.text, fontWeight: "700" }]}>{label}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {!!postBy && (
            <View style={styles.deadline}>
              <Ionicons name="calendar-outline" size={20} color={gold} />
              <Text style={styles.deadlineText}>{postBy.replace(/^Post by /, "Post by ")}</Text>
            </View>
          )}

          {demo ? (
            <View style={styles.caption}>
              <Text style={styles.captionText}>Make your video or photos showing the product. Check the Details tab for what the business asked and where to meet.</Text>
            </View>
          ) : !loaded ? null : hasFile ? (
            <View style={styles.preview}>
              {!!preview ? <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
                <View style={styles.previewIcon}>
                  <Ionicons name={brief?.file_kind === "video" ? "videocam" : "image"} size={48} color={colors.textMuted} />
                </View>
              )}
              <View style={styles.badge}><Text style={styles.badgeText}>Your file</Text></View>
              <Pressable onPress={saveFile} accessibilityRole="button" accessibilityLabel="Save file" style={styles.fab}>
                <Ionicons name={fileDone ? "checkmark" : "download-outline"} size={24} color={colors.onAccent} />
              </Pressable>
            </View>
          ) : (
            <Text style={styles.hint}>No file to save for this deal.</Text>
          )}
          {!!brief?.file_name && !hasFile && <Text style={styles.hint}>The file was removed from ABBA to save space. Use the copy on your phone.</Text>}

          {!!copyText && (
            <View style={styles.caption}>
              <Text style={styles.captionText} numberOfLines={2}>{brief?.caption}{!!brief?.tags && <Text style={{ color: gold }}> {brief.tags}</Text>}</Text>
              <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Copy or share caption" style={styles.copyBtn}>
                <Ionicons name={copied ? "checkmark" : "copy-outline"} size={20} color={colors.text} />
              </Pressable>
            </View>
          )}
          {!!brief?.link && <Text style={styles.link} onPress={() => void openSafeLink(brief.link)}>{brief.link}</Text>}
          {!!error && <Text style={styles.hint}>{error}</Text>}

          <Button title={primary.title} onPress={primary.onPress} loading={primary.loading} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, marginTop: spacing.sm },
  tabs: { flexDirection: "row", backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: 4 },
  tab: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.text },
  tabText: { ...typography.label, color: colors.textMuted },
  tabTextOn: { color: colors.background },
  details: { gap: spacing.sm },
  tracker: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center", paddingHorizontal: 4 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", flex: 1 },
  line: { flex: 1, height: 2, backgroundColor: colors.surfaceRaised, marginTop: 15 },
  step: { alignItems: "center", gap: 8, width: 84 },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: gold },
  dotOff: { borderWidth: 2, borderColor: colors.textMuted },
  dotText: { fontSize: 14, fontWeight: "700", color: colors.textMuted },
  stepLabel: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  deadline: { flexDirection: "row", alignItems: "center", gap: 10 },
  deadlineText: { ...typography.label, color: colors.text, fontSize: 15 },
  preview: { height: 260, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surfaceRaised },
  previewIcon: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", left: 14, top: 14, backgroundColor: "rgba(0,0,0,0.65)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  badgeText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  fab: { position: "absolute", right: 14, bottom: 14, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  caption: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, paddingVertical: 10, paddingLeft: 14, paddingRight: 10 },
  captionText: { flex: 1, ...typography.body, fontSize: 14, color: colors.text },
  copyBtn: { width: 44, height: 44, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  hint: { ...typography.caption, color: colors.textMuted },
  link: { ...typography.label, color: colors.accent, textDecorationLine: "underline" },
});
