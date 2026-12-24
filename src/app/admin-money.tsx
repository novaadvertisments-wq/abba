// The Money desk (Day 38): who to pay, who to refund, and what is left for ABBA. Admins only; the database checks it.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { isAdmin } from "@/lib/admin";
import { DeskSummary, PayoutRow, RefundRow, decideRefund, ghs, loadDesk, markPaid, markRefundDone } from "@/lib/moneyDesk";
import { colors, gold, spacing, typography } from "@/theme";

const NETWORK: Record<string, string> = { mtn: "MTN MoMo", telecel: "Telecel Cash", airteltigo: "AirtelTigo Money" };

export default function MoneyDesk() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [summary, setSummary] = useState<DeskSummary | null>(null);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const ok = await isAdmin();
    setAllowed(ok);
    if (!ok) return setLoading(false);
    const d = await loadDesk();
    if (d.ok) {
      setPayouts(d.payouts);
      setRefunds(d.refunds);
      setSummary(d.summary);
      setMessage("");
    } else setMessage(d.message);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const run = async (key: string, job: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(key);
    const r = await job();
    setBusy("");
    setMessage(r.ok ? "" : r.message);
    await load();
  };

  const confirmPaid = (p: PayoutRow) =>
    Alert.alert("Have you sent it?", `Only tap yes after you have sent ${ghs(p.owed_pesewas)} to ${p.account_name} (${p.momo_number}). This removes them from the list.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Yes, I paid", onPress: () => run("p" + p.nova_id, () => markPaid(p.nova_id, p.owed_pesewas, refs["p" + p.nova_id] ?? "")) },
    ]);

  const confirmRefunded = (r: RefundRow) =>
    Alert.alert("Have you refunded it?", `Only tap yes after you have sent ${ghs(r.amount_pesewas)} back to ${r.business_name || "the business"}.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Yes, refunded", onPress: () => run("r" + r.refund_id, () => markRefundDone(r.refund_id, r.amount_pesewas, refs["r" + r.refund_id] ?? "")) },
    ]);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}>
        <View style={styles.head}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>Money desk</Text>
        </View>

        {loading ? (
          <SkeletonCard lines={4} />
        ) : allowed === false ? (
          <Card><Text style={styles.body}>This area is only for ABBA admins.</Text></Card>
        ) : (
          <>
            <FormMessage message={message} />

            {summary && (
              <Card style={styles.card}>
                <Text style={styles.heading}>What is left for ABBA</Text>
                <Text style={styles.big}>{ghs(summary.abba_cut_this_month_pesewas)}</Text>
                <Text style={styles.meta}>ABBA's cut this month · {ghs(summary.abba_cut_total_pesewas)} in total</Text>
                <Text style={styles.line}>Money that came in and is still here: {ghs(summary.cash_pesewas)}</Text>
                <Text style={styles.line}>Of that, still waiting for the work to be verified: {ghs(summary.held_pesewas)}</Text>
                <Text style={styles.line}>Owed to Novas: {ghs(summary.owed_to_novas_pesewas)}</Text>
                <Text style={styles.line}>Owed back to businesses: {ghs(summary.owed_to_businesses_pesewas)}</Text>
                <Text style={styles.line}>Paid to Novas so far: {ghs(summary.paid_to_novas_pesewas)} · refunded: {ghs(summary.refunded_pesewas)}</Text>
                <Text style={[styles.meta, !summary.adds_up && { color: colors.danger }]}>
                  {summary.adds_up ? "The numbers add up." : "The numbers do NOT add up. Do not pay anyone until this is checked."}
                </Text>
                <Text style={styles.meta}>Paystack and Mobile Money fees are not counted here yet, so your real balance may be a little lower.</Text>
              </Card>
            )}

            <Text style={styles.heading}>Pay these Novas</Text>
            {payouts.length === 0 && <Text style={styles.meta}>Nobody is waiting to be paid.</Text>}
            {payouts.map((p) => (
              <Card key={p.nova_id} style={styles.card}>
                <Text style={styles.name}>{p.nova_name || "A Nova"}</Text>
                <Text style={styles.big}>{ghs(p.owed_pesewas)}</Text>
                <Text style={styles.meta}>{p.parts} {p.parts === 1 ? "payment" : "payments"} · waiting since {new Date(p.oldest).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</Text>
                {p.has_details ? (
                  <>
                    <Text style={styles.line} selectable>{NETWORK[p.network] ?? p.network}</Text>
                    <Text style={styles.number} selectable>{p.momo_number}</Text>
                    <Text style={styles.line} selectable>{p.account_name}</Text>
                    <TextField label="Mobile Money reference (optional)" value={refs["p" + p.nova_id] ?? ""} onChangeText={(t) => setRefs((x) => ({ ...x, ["p" + p.nova_id]: t }))} autoCapitalize="none" />
                    <Button title="I have paid" loading={busy === "p" + p.nova_id} disabled={!!busy} onPress={() => confirmPaid(p)} />
                  </>
                ) : (
                  <Text style={styles.warn}>This Nova has not added Mobile Money details yet. Ask them to add them in their Earnings tab.</Text>
                )}
              </Card>
            ))}

            <Text style={styles.heading}>Refunds to businesses</Text>
            {refunds.length === 0 && <Text style={styles.meta}>No refunds waiting.</Text>}
            {refunds.map((r) => (
              <Card key={r.refund_id} style={styles.card}>
                <Text style={styles.name}>{r.business_name || "A business"}</Text>
                <Text style={styles.big}>{ghs(r.amount_pesewas)}</Text>
                <Text style={styles.meta}>{r.reason} · payment {r.payment_ref}</Text>
                {r.status === "awaiting_approval" ? (
                  <View style={styles.row}>
                    <Button title="Approve" style={{ flex: 1 }} loading={busy === "a" + r.refund_id} disabled={!!busy || r.own_request} onPress={() => run("a" + r.refund_id, () => decideRefund(r.refund_id, true))} />
                    <Button title="Reject" variant="secondary" style={{ flex: 1 }} disabled={!!busy || r.own_request} onPress={() => run("a" + r.refund_id, () => decideRefund(r.refund_id, false))} />
                  </View>
                ) : (
                  <>
                    <Text style={styles.line}>Approved. Send it back to the business (for example from the Paystack dashboard), then tap below.</Text>
                    <TextField label="Refund reference (optional)" value={refs["r" + r.refund_id] ?? ""} onChangeText={(t) => setRefs((x) => ({ ...x, ["r" + r.refund_id]: t }))} autoCapitalize="none" />
                    <Button title="I have refunded" loading={busy === "r" + r.refund_id} disabled={!!busy} onPress={() => confirmRefunded(r)} />
                  </>
                )}
                {r.own_request && r.status === "awaiting_approval" && <Text style={styles.meta}>You asked for this refund, so a different admin must approve it.</Text>}
              </Card>
            ))}
            <Text style={styles.meta}>Pull down to refresh. Only tap "I have paid" after the money has really been sent.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  body: { ...typography.body, color: colors.textMuted },
  meta: { ...typography.caption, color: colors.textMuted },
  card: { gap: spacing.sm },
  name: { ...typography.label, color: colors.text },
  big: { fontSize: 28, fontWeight: "800", color: gold, fontVariant: ["tabular-nums"] },
  line: { ...typography.body, color: colors.text },
  number: { fontSize: 22, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  warn: { ...typography.body, color: colors.danger },
  row: { flexDirection: "row", gap: spacing.sm },
});
