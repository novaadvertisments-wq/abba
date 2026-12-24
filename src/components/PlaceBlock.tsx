import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { MyPlace, loadMyPlace, placeText, setPlaceFromGps } from "@/lib/place";
import { colors, radius, spacing, typography } from "@/theme";

// Where you are, from the phone's GPS. Nothing is typed. Used on both profiles and inside the forms.
export function usePlace() {
  const [place, setPlace] = useState<MyPlace | null>(null);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => { setPlace(await loadMyPlace()); setLoaded(true); }, []);
  useEffect(() => { reload(); }, [reload]);
  return { place, loaded, reload, setPlace };
}

export function PlaceBlock({ place, onPlace, compact = false }: { place: MyPlace | null; onPlace: (p: MyPlace) => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const verified = !!place?.verified;
  const go = async () => {
    setBusy(true);
    setError("");
    const r = await setPlaceFromGps();
    setBusy(false);
    if (!r.ok) return setError(r.message);
    onPlace(r.place);
  };
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Ionicons name="location" size={22} color={verified ? colors.accent : colors.textMuted} />
        <Text style={[styles.place, !verified && { color: colors.textMuted }]} numberOfLines={2}>{verified ? placeText(place) : "Not set yet"}</Text>
        {verified && (
          <View style={styles.tag}><Ionicons name="checkmark" size={13} color={colors.onAccent} /><Text style={styles.tagText}>Verified</Text></View>
        )}
      </View>
      {!compact && !verified && <Text style={styles.hint}>ABBA reads your phone's real location. You can't type it.</Text>}
      <FormMessage message={error} />
      <Button title={verified ? "Update my location" : "Use my location"} variant={verified ? "secondary" : "primary"} loading={busy} onPress={go} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  place: { ...typography.heading, color: colors.text, flex: 1 },
  tag: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { ...typography.caption, color: colors.onAccent, fontWeight: "800" },
  hint: { ...typography.caption, color: colors.textMuted },
});
