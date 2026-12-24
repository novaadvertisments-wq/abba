import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DealFilesEditor } from "@/components/DealFilesEditor";
import { PreviewEditor } from "@/components/PreviewEditor";
import { FormMessage } from "@/components/FormMessage";
import { Applicant, BusinessAmbassador, chooseAmbassador, closeAmbassador, ghs, loadApplicants, loadMyAmbassadors, monthsLabel, releaseAmbassador, runAmbassadorChecks } from "@/lib/ambassadors";
import { platformLabel } from "@/lib/novaProfile";
import { shortNumber } from "@/lib/validation";
import { colors, gold, spacing, typography } from "@/theme";

// The business's ambassador deals: who applied, who is chosen, who accepted.
export function BusinessAmbassadors({ refreshKey = 0, hideHeading = false }: { refreshKey?: number; hideHeading?: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<BusinessAmbassador[]>([]);
  const [open, setOpen] = useState("");
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(() => {
    runAmbassadorChecks().then(() => loadMyAmbassadors()).then((r) => r.ok && setItems(r.items));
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
  const release = async (offerId: string, novaId: string) => {
    setBusy(novaId);
    setError("");
    const r = await releaseAmbassador(offerId, novaId);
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
      {!hideHeading && <Text style={styles.heading}>Your ambassador deals</Text>}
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
          {a.accepted > 0 && (
            <Button title="Open dashboard" onPress={() => router.push({ pathname: "/ambassador", params: { id: a.id } })} />
          )}
          {a.status === "open" && <PreviewEditor target={{ ambassadorId: a.id }} />}
          {a.status !== "closed" && <DealFilesEditor target={{ ambassadorId: a.id }} />}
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
              ) : n.status === "accepted" || n.status === "paused" ? (
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text style={styles.status}>{n.status === "paused" ? "On hold: views too low" : n.recheck_by ? "Re-checking views" : "Accepted"}</Text>
                  <Button title="Let go" variant="secondary" loading={busy === n.nova_id} onPress={() => release(a.id, n.nova_id)} style={styles.chooseBtn} />
                </View>
              ) : (
                <Text style={styles.status}>{n.status === "leaving" ? "Finishing paid posts, then leaving" : "Chosen, waiting"}</Text>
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
  wrap: { gap: spacing.sm },
  heading: { ...typography.heading, color: colors.text },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  status: { ...typography.label, color: gold },
  novaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingTop: spacing.sm },
  novaName: { ...typography.label, color: colors.text },
  chooseBtn: { minWidth: 90 },
});
