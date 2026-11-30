import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { Applicant, BusinessAmbassador, chooseAmbassador, closeAmbassador, ghs, loadApplicants, loadMyAmbassadors, monthsLabel } from "@/lib/ambassadors";
import { platformLabel } from "@/lib/novaProfile";
import { shortNumber } from "@/lib/validation";
import { colors, gold, spacing, typography } from "@/theme";

// The business's ambassador deals: who applied, who is chosen, who accepted.
export function BusinessAmbassadors({ refreshKey = 0 }: { refreshKey?: number }) {
  const [items, setItems] = useState<BusinessAmbassador[]>([]);
  const [open, setOpen] = useState("");
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(() => {
    loadMyAmbassadors().then((r) => r.ok && setItems(r.items));
  }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh, refreshKey]));

  const toggle = async (id: string) => {
    if (open === id) return setOpen("");
    setOpen(id);
    setApplicants([]);
    const r = await loadApplicants(id);
    if (r.ok) setApplicants(r.items);
  };
  const choose = async (offerId: string, novaId: string) => {
    setBusy(novaId);
    setError("");
    const r = await chooseAmbassador(offerId, novaId);
    setBusy("");
    if (!r.ok) return setError(r.message);
    const a = await loadApplicants(offerId);
    if (a.ok) setApplicants(a.items);
    refresh();
  };
  const close = async (id: string) => {
    const r = await closeAmbassador(id);
    if (!r.ok) setError(r.message);
    refresh();
  };

  if (items.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Your ambassador deals</Text>
      {items.map((a) => (
        <Card key={a.id}>
          <View style={styles.top}>
            <Text style={[styles.title, { flex: 1 }]}>{a.title}</Text>
            {a.status === "open" && (
              <Pressable onPress={() => close(a.id)} accessibilityRole="button" accessibilityLabel="Close deal" hitSlop={10}>
                <Ionicons name="trash-outline" size={22} color={colors.textMuted} />
              </Pressable>
            )}
          </View>
          <Text style={styles.meta}>{platformLabel(a.service)} · {monthsLabel(a.months)} · {a.posts_each} posts each · {ghs(a.price_per_post_pesewas * a.posts_each)} per Nova</Text>
          <Text style={styles.status}>
            {a.status === "closed" ? "Closed" : a.status === "filled" ? "All Novas accepted. Waiting for payment to start" : `${a.applicants} applied · ${a.chosen} chosen · ${a.accepted} of ${a.slots} accepted`}
          </Text>
          {a.status !== "closed" && (a.applicants + a.chosen + a.accepted > 0) && (
            <Button title={open === a.id ? "Hide Novas" : "See Novas"} variant="secondary" onPress={() => toggle(a.id)} />
          )}
          {open === a.id && applicants.map((n) => (
            <View key={n.nova_id} style={styles.novaRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.novaName}>{n.handle || "A Nova"}</Text>
                <Text style={styles.meta}>{shortNumber(n.followers)} followers · {shortNumber(n.avg_views)} views per post{n.city ? ` · ${n.city}` : ""}</Text>
              </View>
              {n.status === "applied" && a.status === "open" ? (
                <Button title="Choose" loading={busy === n.nova_id} onPress={() => choose(a.id, n.nova_id)} style={styles.chooseBtn} />
              ) : (
                <Text style={styles.status}>{n.status === "accepted" ? "Accepted" : "Chosen, waiting"}</Text>
              )}
            </View>
          ))}
        </Card>
      ))}
      <FormMessage message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, marginTop: spacing.md },
  heading: { ...typography.heading, color: colors.text },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  status: { ...typography.label, color: gold },
  novaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingTop: spacing.sm },
  novaName: { ...typography.label, color: colors.text },
  chooseBtn: { minWidth: 90 },
});
