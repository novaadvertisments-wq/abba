import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/AppText";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { MAX_NICHES, NICHES, loadMyNiches, saveMyNiches } from "@/lib/niches";
import { colors, spacing, typography } from "@/theme";

// For Novas: what do you post about? Up to 2 niches, or General for all-rounders. Saves as you tap.
export function NicheBlock() {
  const [niches, setNiches] = useState<string[]>([]);
  const [general, setGeneral] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void loadMyNiches().then((r) => {
      if (r.ok) { setNiches(r.niches); setGeneral(r.general); }
      setLoaded(true);
    });
  }, []);

  const save = async (n: string[], g: boolean) => {
    const before = { n: niches, g: general };
    setNiches(n); setGeneral(g); setMsg("");
    if (!g && n.length === 0) return; // nothing chosen yet: wait for the next tap
    const r = await saveMyNiches(n, g);
    if (!r.ok) { setNiches(before.n); setGeneral(before.g); setMsg(r.message); }
  };

  const toggle = (id: string) => {
    if (niches.includes(id)) return void save(niches.filter((x) => x !== id), false);
    void save(niches.length >= MAX_NICHES ? [...niches.slice(1), id] : [...niches, id], false);
  };

  const none = loaded && !general && niches.length === 0;
  return (
    <Card style={{ gap: spacing.sm }}>
      <Text style={styles.title}>What do you post about?</Text>
      <Text style={styles.hint}>
        {none ? "Pick up to 2 so businesses in your niche find you, or choose General. Until you do, you only see offers open to anyone."
              : "Businesses pick Novas by niche. Pick up to 2, or General if you do a bit of everything."}
      </Text>
      <View style={styles.row}>
        <Chip label="General (all-rounder)" selected={general} onPress={() => void save([], true)} />
        {NICHES.map((n) => <Chip key={n.id} label={n.label} selected={niches.includes(n.id)} onPress={() => toggle(n.id)} />)}
      </View>
      <FormMessage message={msg} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.label, color: colors.text, fontSize: 18 },
  hint: { ...typography.body, color: colors.textMuted, fontSize: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
