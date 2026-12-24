import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Animated, Image, KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { chooseAndUpload, loadMyPictures, removePicture } from "@/lib/pictures";
import { colors, radius, spacing, typography } from "@/theme";

type Props = {
  userId: string;
  name: string;
  email?: string;
  ring: string;
  subtitle?: string;
  children: ReactNode;
};

const TALL = 236; // header height at the top of the page
const SHORT = 108; // header height once scrolled
const SCROLL_RANGE = TALL - SHORT;

// A profile screen like a modern app: the black header with the picture stays at the top and
// shrinks as you scroll, while the list slides underneath it.
export function ProfileShell({ userId, name, email, ring, subtitle, children }: Props) {
  const scroll = useRef(new Animated.Value(0)).current;
  const [avatar, setAvatar] = useState("");
  const [banner, setBanner] = useState("");
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    const r = await loadMyPictures(userId);
    if (r.ok) {
      setAvatar(r.avatar);
      setBanner(r.banner);
      // If a picture is saved but cannot be fetched, say why instead of silently showing a blank.
      const url = r.avatar || r.banner;
      if (url) {
        try {
          const res = await fetch(url, { method: "HEAD" });
          const len = res.headers.get("content-length");
          if (!res.ok) setError(`Your picture is saved but cannot be loaded (error ${res.status}). Tell ABBA support.`);
          else if (len !== null && Number(len) < 1024) setError("Your picture uploaded empty. Please choose it again.");
        } catch {
          // offline: nothing to say
        }
      }
    }
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (what: "avatar" | "banner", remove: boolean) => {
    setMenu(false);
    setBusy(true);
    setError("");
    const r = remove ? await removePicture(userId, what) : await chooseAndUpload(userId, what);
    setBusy(false);
    if (!r.ok) setError(r.message);
    else if (remove || (r as { changed?: boolean }).changed) load();
  };

  const height = scroll.interpolate({ inputRange: [0, SCROLL_RANGE], outputRange: [TALL, SHORT], extrapolate: "clamp" });
  const bigAvatar = scroll.interpolate({ inputRange: [0, SCROLL_RANGE], outputRange: [1, 0.55], extrapolate: "clamp" });
  const fade = scroll.interpolate({ inputRange: [0, SCROLL_RANGE * 0.6], outputRange: [1, 0], extrapolate: "clamp" });

  return (
    <GraffitiBackground variant="profile" strength={1}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <Animated.View style={[styles.header, { height }]}>
          {!!banner && <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
          <View style={styles.veil} />
          <SafeAreaView edges={["top"]} style={styles.headerInner}>
            <Pressable
              onPress={() => setMenu(true)}
              style={styles.pencil}
              accessibilityRole="button"
              accessibilityLabel="Edit picture and banner"
            >
              <Ionicons name="pencil" size={18} color={colors.text} />
            </Pressable>
            <Animated.View style={{ transform: [{ scale: bigAvatar }], alignItems: "center" }}>
              <Avatar uri={avatar} name={name} size={96} ring={ring} />
            </Animated.View>
            <Text style={styles.name} numberOfLines={1}>{name || "Your name"}</Text>
            <Animated.View style={{ opacity: fade, alignItems: "center" }}>
              {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
              {!!email && <Text style={styles.email} numberOfLines={1}>{email}</Text>}
            </Animated.View>
          </SafeAreaView>
        </Animated.View>

        <Animated.ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: false })}
        >
          {busy ? <Text style={styles.note}>Saving your picture...</Text> : null}
          <FormMessage message={error} />
          {children}
        </Animated.ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenu(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Your pictures</Text>
            <SheetRow text={avatar ? "Change picture" : "Add picture"} onPress={() => act("avatar", false)} />
            {!!avatar && <SheetRow text="Remove picture" onPress={() => act("avatar", true)} muted />}
            <SheetRow text={banner ? "Change banner" : "Add banner"} onPress={() => act("banner", false)} />
            {!!banner && <SheetRow text="Remove banner" onPress={() => act("banner", true)} muted />}
          </View>
        </Pressable>
      </Modal>
    </GraffitiBackground>
  );
}

function SheetRow({ text, onPress, muted }: { text: string; onPress: () => void; muted?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.sheetRow} accessibilityRole="button">
      <Text style={[styles.sheetText, muted && { color: colors.textMuted }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { backgroundColor: colors.background, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, borderCurve: "continuous", overflow: "hidden", zIndex: 2 },
  veil: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim },
  headerInner: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: spacing.lg },
  pencil: { position: "absolute", top: 40, left: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center", zIndex: 3 },
  name: { ...typography.heading, color: colors.text, marginTop: 2 },
  sub: { ...typography.caption, color: colors.textMuted },
  email: { ...typography.caption, color: colors.textFaint },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: FLOAT_BAR_SPACE },
  note: { ...typography.caption, color: colors.textMuted },
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surfaceSolid, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 4 },
  sheetTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  sheetRow: { paddingVertical: 14 },
  sheetText: { ...typography.body, color: colors.text },
});
