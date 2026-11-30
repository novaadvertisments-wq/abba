import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { serviceColors } from "@/theme";

type Look = { icon: keyof typeof Ionicons.glyphMap; bg: string; fg: string; edge?: string };

// One small coloured tile per service, so people spot "Snapchat" or "TikTok" at a glance.
const LOOKS: Record<string, Look> = {
  snapchat: { icon: "logo-snapchat", ...serviceColors.snapchat },
  whatsapp: { icon: "logo-whatsapp", ...serviceColors.whatsapp },
  instagram: { icon: "logo-instagram", ...serviceColors.instagram },
  tiktok: { icon: "logo-tiktok", ...serviceColors.tiktok },
  x: { icon: "logo-twitter", ...serviceColors.x },
  facebook: { icon: "logo-facebook", ...serviceColors.facebook },
};
const BUNDLE: Look = { icon: "layers", ...serviceColors.bundle };

export function serviceLook(id: string, bundle?: boolean): Look {
  if (bundle) return BUNDLE;
  const base = id.startsWith("instagram") ? "instagram" : id.startsWith("tiktok") ? "tiktok" : id;
  return LOOKS[base] ?? BUNDLE;
}

export function ServiceTile({ id, bundle, size = 50, label }: { id: string; bundle?: boolean; size?: number; label?: string }) {
  const look = serviceLook(id, bundle);
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.34, borderCurve: "continuous", backgroundColor: look.bg },
        look.edge ? { borderWidth: 1.5, borderColor: look.edge } : null,
      ]}
    >
      <Ionicons name={look.icon} size={size * 0.56} color={look.fg} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { alignItems: "center", justifyContent: "center" } });
