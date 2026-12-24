import { useState } from "react";
import { useRouter } from "expo-router";
import { StyleSheet } from "react-native";
import { Text } from "@/components/AppText";

import { PreviewBox } from "@/components/PreviewBox";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { NovaAmbassador, applyAmbassador, exitAmbassador, ghs, monthsLabel, respondAmbassador, withdrawAmbassador } from "@/lib/ambassadors";
import { platformLabel } from "@/lib/novaProfile";
import { colors, gold, spacing, typography } from "@/theme";

// An ambassador deal as a Nova sees it: apply, wait to be chosen, accept.
export function NovaAmbassadorCard({ a, onChanged }: { a: NovaAmbassador; onChanged: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    setBusy(true);
    setError("");
    const r = await fn();
    setBusy(false);
    if (r.ok) onChanged();
    else setError(r.message);
  };
  const s = a.my_status;
  const total = a.earn_per_post_pesewas * a.posts_each;
  return (
    <Card>
      <Text style={styles.title}>{a.title}</Text>
      <Text style={styles.meta}>{a.business_name || "A business"} · {platformLabel(a.service)}{a.city ? ` · ${a.city}` : ""}</Text>
      {!!a.description && <Text style={styles.body}>{a.description}</Text>}
      <PreviewBox target={{ ambassadorId: a.id }} />
      <Text style={styles.price}>{ghs(total)}</Text>
      <Text style={styles.meta}>{a.posts_each} posts over {monthsLabel(a.months)} · {ghs(a.earn_per_post_pesewas)} per post · at least {a.min_views.toLocaleString("en-GH")} views per post</Text>
      <Text style={styles.meta}>{a.spots_left} of {a.slots} places left{a.exclusive ? " · no competitor promotion" : ""}</Text>

      {(s === null || s === "declined" || s === "withdrawn") && <Button title="Apply" loading={busy} onPress={() => run(() => applyAmbassador(a.id))} />}
      {s === "applied" && (
        <>
          <Text style={styles.status}>You applied. The business will choose.</Text>
          <Button title="Take back my application" variant="secondary" loading={busy} onPress={() => run(() => withdrawAmbassador(a.id))} />
        </>
      )}
      {s === "chosen" && (
        <>
          <Text style={styles.good}>You were chosen. Do you accept?</Text>
          <Button title="Accept" loading={busy} onPress={() => run(() => respondAmbassador(a.id, true))} />
          <Button title="No thanks" variant="secondary" loading={busy} onPress={() => run(() => respondAmbassador(a.id, false))} />
        </>
      )}
      {s === "accepted" && (
        <>
          <Text style={styles.good}>You accepted. It starts once the business has paid.</Text>
          <Button title="Leave this deal" variant="secondary" loading={busy} onPress={() => run(() => exitAmbassador(a.id))} />
        </>
      )}
      {s === "paused" && (
        <>
          <Text style={styles.status}>Your place is on hold because your views are below this deal's minimum. Verify your account again to come back.</Text>
          <Button title="Leave this deal" variant="secondary" loading={busy} onPress={() => run(() => exitAmbassador(a.id))} />
        </>
      )}
      {s === "leaving" && <Text style={styles.status}>You are leaving. Finish the posts already paid for, then you are free.</Text>}
      {(s === "accepted" || s === "paused" || s === "leaving") && (
        <Button title="Open dashboard" onPress={() => router.push({ pathname: "/ambassador", params: { id: a.id } })} />
      )}
      <FormMessage message={error} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.heading, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  body: { ...typography.body, color: colors.text },
  price: { fontSize: 30, fontWeight: "800", color: gold, marginVertical: spacing.xs },
  status: { ...typography.label, color: colors.text },
  good: { ...typography.label, color: gold },
});
