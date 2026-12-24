import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { FormMessage } from "@/components/FormMessage";
import { chooseAndUploadFile, fileLink, removeFile } from "@/lib/dealFiles";
import { colors, radius, spacing, typography } from "@/theme";

export type PickedFile = { path: string; kind: "image" | "video"; name: string };

// One big box: tap it, choose a photo or video, and it stays in the box.
export function AddBox({ userId, file, onChange }: { userId: string; file: PickedFile | null; onChange: (f: PickedFile | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    let alive = true;
    setPreview("");
    if (file && file.kind === "image") fileLink(file.path).then((u) => alive && setPreview(u));
    return () => { alive = false; };
  }, [file]);

  const pick = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const r = await chooseAndUploadFile(userId);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    if (!r.file) return;
    if (file) removeFile(file.path);
    onChange(r.file);
  };

  const clear = () => {
    if (file) removeFile(file.path);
    onChange(null);
  };

  return (
    <View style={styles.wrap}>
      <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel={file ? "Change the file" : "Add a video or flyer"} style={[styles.box, !file && styles.empty]}>
        {busy ? (
          <ActivityIndicator color={colors.textMuted} />
        ) : file ? (
          <>
            {!!preview && <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
            {!preview && (
              <View style={styles.center}>
                <Ionicons name={file.kind === "video" ? "play" : "image"} size={40} color={colors.text} />
                <Text style={styles.name} numberOfLines={1}>{file.name}</Text>
              </View>
            )}
          </>
        ) : (
          <Ionicons name="add" size={40} color={colors.textMuted} />
        )}
      </Pressable>
      {!!file && !busy && (
        <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="Remove the file" style={styles.x}>
          <Ionicons name="close" size={18} color={colors.text} />
        </Pressable>
      )}
      <FormMessage message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  box: { height: 200, borderRadius: radius.lg + 4, borderCurve: "continuous", overflow: "hidden", backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  empty: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.borderStrong },
  center: { alignItems: "center", gap: 8, paddingHorizontal: spacing.md },
  name: { ...typography.caption, color: colors.textMuted },
  x: { position: "absolute", right: 10, top: 10, width: 40, height: 40, borderRadius: 12, backgroundColor: "#000000", alignItems: "center", justifyContent: "center" },
});
