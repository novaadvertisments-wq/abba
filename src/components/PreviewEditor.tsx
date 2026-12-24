import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { FormMessage } from "@/components/FormMessage";
import { useAuth } from "@/lib/auth";
import { Preview, PreviewTarget, choosePreview, loadPreview, previewUrl, removePreview } from "@/lib/previews";
import { colors, radius, spacing, typography } from "@/theme";

// The small picture Novas see before they agree. One row: the picture (or an empty tile), a button to add or change it,
// and a small bin to remove it. The long explanation lives behind the (i) so the card stays short.
export function PreviewEditor({ target }: { target: PreviewTarget }) {
  const { profile } = useAuth();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [note, setNote] = useState("");
  const [help, setHelp] = useState(false);

  useEffect(() => {
    let live = true;
    loadPreview(target).then(async (p) => {
      if (!live) return;
      setPreview(p);
      setUrl(p ? await previewUrl(p.path) : "");
    });
    return () => { live = false; };
  }, [target.offerId, target.groupId, target.bundleId, target.ambassadorId, tick]);

  const pick = async () => {
    setBusy(true);
    setError("");
    setNote("");
    const r = await choosePreview(profile?.id ?? "", target);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    if (r.note) setNote(r.note);
    if (r.saved) setTick((t) => t + 1);
  };
  const remove = async () => {
    setBusy(true);
    const r = await removePreview(target);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    setTick((t) => t + 1);
  };

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        {!!preview && !!url ? (
          <Image source={{ uri: url }} style={styles.img} contentFit="cover" accessibilityLabel="Your preview" />
        ) : (
          <View style={[styles.img, styles.empty]}><Ionicons name="image-outline" size={22} color={colors.textMuted} /></View>
        )}
        <Pressable onPress={pick} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }, busy && { opacity: 0.5 }]}>
          <Ionicons name={preview ? "swap-horizontal" : "eye-outline"} size={18} color={colors.accent} />
          <Text style={styles.btnText}>{preview ? "Change preview" : "Add preview"}</Text>
        </Pressable>
        {!!preview && (
          <Pressable onPress={remove} disabled={busy} accessibilityRole="button" accessibilityLabel="Remove the preview" style={styles.bin}>
            <Ionicons name="trash-outline" size={18} color={colors.text} />
          </Pressable>
        )}
        <Pressable onPress={() => setHelp((h) => !h)} accessibilityRole="button" accessibilityLabel="What is a preview?" style={styles.bin}>
          <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      {help && <Text style={styles.hint}>Novas see this before they agree. A video of 5 seconds or less plays silently; a longer one becomes a picture. They get the full file once the deal is paid.</Text>}
      {!!note && <Text style={styles.hint}>{note}</Text>}
      <FormMessage message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, marginTop: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  img: { width: 48, height: 48, borderRadius: radius.md, borderCurve: "continuous" },
  empty: { backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.border },
  btn: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: radius.md, borderCurve: "continuous", borderWidth: 2, borderColor: colors.accent },
  btnText: { ...typography.label, color: colors.accent },
  bin: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  hint: { ...typography.caption, color: colors.textMuted },
});
