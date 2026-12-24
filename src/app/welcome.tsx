import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { GraffitiBackground } from "@/components/GraffitiBackground";
import { homeFor, useAuth } from "@/lib/auth";
import { colors, gold, logo, logoRatio, spacing, textOnArt } from "@/theme";

// The first screen: the real ABBA logo, three icons that say what ABBA is about, and two big buttons.
export default function Welcome() {
  const router = useRouter();
  const { status, profile } = useAuth();

  // Already logged in? Go straight to the right part of the app.
  if (status === "signedIn") {
    return <Redirect href={homeFor(profile)} />;
  }

  return (
    <GraffitiBackground variant="auth" strength={1}>
      <View pointerEvents="none" style={styles.fade} />
      <SafeAreaView style={styles.screen}>
        <View style={styles.top}>
          <Image source={logo.markWhite} resizeMode="contain" accessibilityLabel="ABBA" style={{ width: 120, height: 120 / logoRatio.mark }} />
          <Image source={logo.wordmarkWhite} resizeMode="contain" style={{ width: 150, height: 150 / logoRatio.wordmark }} />
        </View>

        <View style={styles.tiles}>
          <View style={styles.tile} accessible accessibilityLabel="Verified">
            <Ionicons name="shield-checkmark-outline" size={34} color={colors.accent} />
          </View>
          <View style={styles.tile} accessible accessibilityLabel="Real views">
            <Ionicons name="eye-outline" size={34} color={colors.accent} />
          </View>
          <View style={styles.tile} accessible accessibilityLabel="Cedis">
            <Text style={styles.cedi}>GH₵</Text>
          </View>
        </View>

        <Text style={styles.headline}>Real views.{"\n"}Real pay.</Text>

        <View style={styles.bottom}>
          <Pressable onPress={() => router.push("/signup")} accessibilityRole="button" accessibilityLabel="Create account" style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <Text style={styles.primaryText}>Create account</Text>
            <Ionicons name="arrow-forward" size={22} color={colors.onAccent} />
          </Pressable>
          <Pressable onPress={() => router.push("/login")} accessibilityRole="button" accessibilityLabel="Log in" style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
            <Text style={styles.secondaryText}>Log in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

const styles = StyleSheet.create({
  // A dark fade from the middle of the screen down, so the writing and buttons are easy to read on the mural.
  fade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, experimental_backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.2) 35%, rgba(0,0,0,0.88) 72%, #000000 100%)" } as never,
  screen: { flex: 1, backgroundColor: "transparent", paddingHorizontal: spacing.lg },
  top: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  tiles: { flexDirection: "row", justifyContent: "center", gap: 14, marginBottom: spacing.lg },
  tile: { width: 72, height: 72, borderRadius: 24, borderCurve: "continuous", backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  cedi: { fontSize: 24, fontWeight: "800", color: gold },
  headline: { ...textOnArt, fontSize: 32, lineHeight: 38, fontWeight: "700", textAlign: "center", color: colors.text, marginBottom: spacing.lg },
  bottom: { gap: spacing.md, paddingBottom: spacing.lg },
  primary: { height: 58, borderRadius: 29, backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  primaryText: { fontSize: 18, fontWeight: "700", color: colors.onAccent },
  secondary: { height: 58, borderRadius: 29, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  secondaryText: { fontSize: 18, fontWeight: "600", color: colors.text },
  pressed: { opacity: 0.8 },
});
