import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { useVideoPlayer, VideoView } from "expo-video";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Preview, PreviewTarget, loadPreview, previewUrl } from "@/lib/previews";
import { colors, radius, spacing, typography } from "@/theme";

function Clip({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.img} contentFit="cover" nativeControls={false} accessibilityLabel="Preview clip" />;
}

// What a Nova sees before agreeing: a small picture of what they would be asked to post.
export function PreviewBox({ target }: { target: PreviewTarget }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    loadPreview(target).then(async (p) => {
      if (!live || !p) return;
      setPreview(p);
      const u = await previewUrl(p.path);
      if (live) setUrl(u);
    });
    return () => { live = false; };
  }, [target.offerId, target.groupId, target.bundleId, target.ambassadorId]);
  if (!preview) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Preview of what you would post</Text>
      <View style={styles.frame}>
        {url && preview.kind === "clip" ? <Clip url={url} /> : url ? <Image source={{ uri: url }} style={styles.img} contentFit="cover" accessibilityLabel="Preview picture" /> : <View style={styles.img} />}
        {preview.kind === "video" && (
          <View style={styles.play}><Ionicons name="play" size={26} color={colors.onAccent} /></View>
        )}
      </View>
      <Text style={styles.note}>
        {preview.kind === "clip" ? "A 5-second silent clip. " : preview.kind === "video" ? "A picture from the video. " : ""}You get the full {preview.kind === "image" ? "flyer" : "video"} after the deal is agreed and paid.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs, marginTop: spacing.sm },
  title: { ...typography.label, color: colors.text },
  frame: { alignSelf: "flex-start", width: 220, height: 220, borderRadius: radius.md, borderCurve: "continuous", overflow: "hidden", backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  img: { width: "100%", height: "100%" },
  play: { position: "absolute", width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  note: { ...typography.caption, color: colors.textMuted },
});
