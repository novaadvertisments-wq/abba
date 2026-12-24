import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { PreviewBox } from "@/components/PreviewBox";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { NovaBundle, closesText, ghs, placeBid, viewsText, withdrawBid } from "@/lib/bundles";
import { platformLabel } from "@/lib/novaProfile";
import { durationLabel } from "@/lib/pricing";
import { colors, gold, spacing, typography } from "@/theme";

// A bundle as a Nova sees it. The Nova only knows they bid, and later whether they got it.
// Nothing about how bids are sorted is ever shown.
export function NovaBundleCard({ b, onChanged }: { b: NovaBundle; onChanged: () => void }) {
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

  const open = closesText(b.closes_at) !== "Closed";
  const s = b.my_status;
  return (
    <Card>
      <Text style={styles.title}>{b.title}</Text>
      <Text style={styles.meta}>{b.business_name || "A business"} · {platformLabel(b.service)}{b.city ? ` · ${b.city}` : ""}</Text>
      {!!b.description && <Text style={styles.body}>{b.description}</Text>}
      <PreviewBox target={{ bundleId: b.bundle_id }} />
      <Text style={styles.price}>{ghs(b.earn_pesewas)}</Text>
      <Text style={styles.meta}>For about {viewsText(b.my_views)} views · stays up {durationLabel(b.duration_days)} · post within {b.post_within_days} days</Text>
      {s === null && open && <Text style={styles.meta}>{closesText(b.closes_at)}</Text>}

      {s === null && open && <Button title="I'm in" loading={busy} onPress={() => run(() => placeBid(b.slice_id, b.account_id))} />}
      {s === "bid" && open && (
        <>
          <Text style={styles.status}>You are in. We will tell you after {closesText(b.closes_at).replace("Closes in ", "")}.</Text>
          <Button title="Take me out" variant="secondary" loading={busy} onPress={() => run(() => withdrawBid(b.slice_id, b.account_id))} />
        </>
      )}
      {s === "bid" && !open && <Text style={styles.status}>You are in. We will tell you soon.</Text>}
      {s === "won" && (
        <>
          <Text style={styles.good}>You got it. Post within {b.post_within_days} days.</Text>
          <Button title="I can't do it any more" variant="secondary" loading={busy} onPress={() => run(() => withdrawBid(b.slice_id, b.account_id))} />
        </>
      )}
      {s === "lost" && <Text style={styles.meta}>Not this time.</Text>}
      {s === "dropped" && <Text style={styles.meta}>You pulled out.</Text>}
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
