import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { StatusPill } from "@/components/StatusPill";
import { BusinessDelivery, DealKind, Payable, ghs, loadBusinessDeliveries, loadPayables, startPayment, whenText } from "@/lib/deals";
import { colors, spacing, typography } from "@/theme";

// For a business: deals waiting for payment (with the Pay button), and how its paid deals are going.
// A deal stays dormant until it is paid: the Nova cannot see the brief or start before that.
export function BusinessMoney({ only }: { only?: DealKind }) {
  const [payables, setPayables] = useState<Payable[]>([]);
  const [deliveries, setDeliveries] = useState<BusinessDelivery[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const [p, d] = await Promise.all([loadPayables(), loadBusinessDeliveries()]);
    if (p.ok) setPayables(p.items.filter((x) => (!only || x.kind === only) && x.state !== "paid"));
    if (d.ok) setDeliveries(d.items.filter((x) => !only || x.kind === only));
  }, [only]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const pay = async (p: Payable) => {
    setBusy(p.deal_id);
    setMessage("");
    const r = await startPayment(p);
    setBusy("");
    if (!r.ok) setMessage(r.message);
    else setMessage("Finish the payment in the page that opened. When you come back, pull down to refresh.");
  };

  if (payables.length === 0 && deliveries.length === 0) return null;
  return (
    <View style={styles.wrap}>
      {payables.map((p) => (
        <Card key={`${p.kind}-${p.deal_id}`} style={styles.card}>
          <StatusPill kind="waiting" label="Pay to start" />
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.meta}>{p.kind === "single" ? `With ${p.nova_name || "your Nova"}` : p.nova_name}</Text>
          <Text style={styles.amount}>{ghs(p.amount_pesewas)}</Text>
          <Text style={styles.meta}>
            {p.kind === "bundle" ? "You only pay for the views that were filled. " : p.kind === "ambassador" ? "Ambassador deals are paid one month at a time. The next month opens when this one is done. " : ""}
            The Nova can only start after you pay. ABBA keeps your money safe and releases it for each day the posting is verified. Days that are not verified are refunded.
          </Text>
          <Button title={p.state === "pending" ? "Continue to pay" : "Pay now"} loading={busy === p.deal_id} onPress={() => pay(p)} />
        </Card>
      ))}
      {!!message && <FormMessage message={message} />}
      {deliveries.map((d) => (
        <Card key={d.id} style={styles.card}>
          <StatusPill
            kind={d.state === "settled" ? (d.outcome === "refunded" ? "closed" : "agreed") : "waiting"}
            label={
              d.state === "awaiting_start" ? "Waiting for the Nova to post"
              : d.state === "running" ? "Posted, running"
              : d.outcome === "paid" ? "Verified" : d.outcome === "partial" ? "Partly verified" : "Not posted or not verified"
            }
          />
          <Text style={styles.title}>{d.title}</Text>
          <Text style={styles.meta}>{d.nova_name} · {d.days} {d.days === 1 ? "day" : "days"}</Text>
          {d.state === "awaiting_start" && <Text style={styles.meta}>Must be posted by {whenText(d.start_due_at)}, plus a 6 hour grace.</Text>}
          {d.state === "running" && !!d.end_due_at && <Text style={styles.meta}>Ends {whenText(d.end_due_at)}.</Text>}
          {d.state === "settled" && (
            <Text style={styles.meta}>
              {d.verified_days ?? 0} of {d.days} day(s) verified.
              {d.refunded_pesewas > 0 ? ` ${ghs(d.refunded_pesewas)} will be refunded to you after a person approves it.` : ""}
            </Text>
          )}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { gap: 6 },
  title: { ...typography.heading, color: colors.text },
  amount: { ...typography.heading, color: colors.accent },
  meta: { ...typography.caption, color: colors.textMuted },
});
