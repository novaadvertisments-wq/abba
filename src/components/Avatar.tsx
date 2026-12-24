import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { PictureViewer } from "@/components/PictureViewer";

import { colors, typography } from "@/theme";

// Soft colours for people without a picture, picked from their name so the
// same person always gets the same colour.
const DEFAULTS = ["#4B6F73", "#6B5B8C", "#8C5B6E", "#8C7A4B", "#4B7A8C", "#5B8C6B"];

function pick(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DEFAULTS[h % DEFAULTS.length];
}

type Props = {
  uri?: string;
  name: string;
  size?: number;
  // The colour of the ring: a Nova's tier colour or a business's category colour.
  ring?: string;
  // When true, tapping the picture opens a big view of it (for pictures of other people).
  enlargeable?: boolean;
  subtitle?: string;
};

// A round picture, or a coloured circle with the first letter when there is none.
export function Avatar({ uri, name, size = 44, ring, enlargeable, subtitle }: Props) {
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  const ringWidth = ring ? 3 : 0;
  const inner = size - ringWidth * 2;
  const picture = (
    <View
      style={[
        styles.outer,
        { width: size, height: size, borderRadius: size / 2, borderWidth: ringWidth, borderColor: ring ?? "transparent" },
      ]}
      accessibilityLabel={`${name || "Profile"} picture`}
    >
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailed(true)} style={{ width: inner, height: inner, borderRadius: inner / 2 }} />
      ) : (
        <View style={[styles.fallback, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: pick(name || "?") }]}>
          <Text style={[styles.letter, { fontSize: Math.max(12, inner * 0.42) }]}>{(name || "?").trim().charAt(0).toUpperCase()}</Text>
        </View>
      )}
    </View>
  );
  if (!enlargeable) return picture;
  return (
    <>
      <Pressable onPress={() => setBig(true)} accessibilityRole="button" accessibilityLabel={`Show ${name || "profile"} picture bigger`}>
        {picture}
      </Pressable>
      <PictureViewer visible={big} onClose={() => setBig(false)} uri={uri && !failed ? uri : ""} name={name} subtitle={subtitle} ring={ring} />
    </>
  );
}

const styles = StyleSheet.create({
  outer: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  fallback: { alignItems: "center", justifyContent: "center" },
  letter: { ...typography.heading, color: colors.text },
});
