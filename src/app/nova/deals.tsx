import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { AlertsBanner } from "@/components/AlertsBanner";
import { ReverifyBanner } from "@/components/ReverifyBanner";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { TermsGate } from "@/components/TermsGate";
import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { SkeletonCard } from "@/components/Skeleton";
import { StatusPill } from "@/components/StatusPill";
import { WhatToPost } from "@/components/WhatToPost";
import { useAuth } from "@/lib/auth";
import { MyDelivery, UnpaidDeal, ghs, loadMyDeals, sendDeliveryProof, whenText } from "@/lib/deals";
import { platformLabel } from "@/lib/novaProfile";
import { colors, spacing, typography } from "@/theme";

// The Nova's Deals tab: what is waiting for payment, what to post, and the two screenshots that prove it.
//  1. The business pays (until then the deal is dormant).  2. Post, then send the START screenshot.
//  3. When the time is over, send the END screenshot.  Each verified day is paid; unverified days go back to the business.
export default function NovaDeals() {
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const [deliveries, setDeliveries] = useState<MyDelivery[]>([]);
  const [unpaid, setUnpaid] = useState<UnpaidDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const r = await loadMyDeals();
    if (r.ok) {
      setDeliveries(r.deliveries);
      setUnpaid(r.unpaid);
      setError("");
    } else setError(r.message);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const send = async (d: MyDelivery, kind: "start" | "end") => {
    setBusy(`${d.id}-${kind}`);
    setMessage("");
    const r = await sendDeliveryProof(userId, d.id, kind, false);
    setBusy("");
    if (!r.ok) setMessage(r.message);
    else if (r.sent) setMessage("Received. We are checking it now. This can take a few minutes.");
    await load();
  };

  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.accent} />}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Deals</Text>
          <Text style={styles.hint}>
            A deal starts after the business pays. Post it, send a screenshot when it goes up, and another when its time is over. Each day that is verified is paid.
          </Text>
          <AlertsBanner />
          <ReverifyBanner />
          <TermsGate />
          {!!message && <FormMessage message={message} />}
          {loading ? (
            <View style={{ gap: spacing.md }}><SkeletonCard lines={3} /><SkeletonCard lines={3} /></View>
          ) : error ? (
            <View style={{ gap: spacing.md }}>
              <FormMessage message={error} />
              <Button title="Try again" variant="secondary" onPress={() => { setLoading(true); void load(); }} />
            </View>
          ) : deliveries.length === 0 && unpaid.length === 0 ? (
            <Card><Text style={styles.body}>No deals yet. When you agree a deal or are picked for a campaign, it shows here.</Text></Card>
          ) : (
            <>
              {unpaid.map((u) => (
                <Card key={`${u.kind}-${u.deal_id}`} style={styles.card}>
                  <StatusPill kind="waiting" label="Waiting for the business to pay" />
                  <Text style={styles.cardTitle}>{u.title}</Text>
                  <Text style={styles.meta}>{u.business_name}</Text>
                  <Text style={styles.meta}>You can start as soon as it is paid. We will tell you straight away.</Text>
                </Card>
              ))}
              {deliveries.map((d) => (
                <DealCard key={d.id} d={d} busy={busy} onSend={send} />
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

function DealCard({ d, busy, onSend }: { d: MyDelivery; busy: string; onSend: (d: MyDelivery, k: "start" | "end") => void }) {
  const pill: [string, "waiting" | "agreed" | "closed" | "open"] =
    d.next_step === "done" ? (d.outcome === "refunded" ? ["Not paid", "closed"] : d.outcome === "partial" ? ["Partly paid", "agreed"] : ["Verified", "agreed"])
    : d.next_step === "checking" ? ["Checking your screenshot", "waiting"]
    : d.next_step === "send_start" ? ["Post it, then send a screenshot", "open"]
    : d.next_step === "send_end" ? ["Send your end screenshot", "open"]
    : ["Posted, keep it up", "waiting"];
  const againStart = d.start_status === "retry" || d.start_status === "rejected";
  const againEnd = d.end_status === "retry" || d.end_status === "rejected";
  return (
    <Card style={styles.card}>
      <StatusPill kind={pill[1]} label={pill[0]} />
      <Text style={styles.cardTitle}>{d.title}</Text>
      <Text style={styles.meta}>{d.business_name} · {platformLabel(d.service)} · {d.days} {d.days === 1 ? "day" : "days"}</Text>
      <Text style={styles.amount}>You can earn {ghs(d.pool_pesewas)}</Text>
      {d.state !== "settled" && (d.bundle_id || d.ambassador_id) && (
        <WhatToPost target={d.bundle_id ? { bundleId: d.bundle_id } : { ambassadorId: d.ambassador_id! }} />
      )}

      {d.next_step === "send_start" && (
        <>
          <Text style={styles.meta}>
            Post it by {whenText(d.start_due_at)}. You have {d.grace_hours} extra hours if you are late. Then open your post so the time it was posted shows ("2h" or "1 hour ago"), and screenshot it with your account name visible.
          </Text>
          {againStart && <Text style={styles.warn}>The last screenshot could not be used. Check that your account name and the posting time are clear, then send it again.</Text>}
          <Button title={againStart ? "Send the screenshot again" : "Send start screenshot"} loading={busy === `${d.id}-start`} onPress={() => onSend(d, "start")} />
        </>
      )}
      {d.next_step === "wait_end" && !!d.end_open_at && (
        <Text style={styles.meta}>
          Keep it up. Your end screenshot opens at {whenText(d.end_open_at)}. Send it by {whenText(d.end_due_at)} plus {d.grace_hours} hours, or the unverified days are refunded to the business.
        </Text>
      )}
      {d.next_step === "send_end" && (
        <>
          <Text style={styles.meta}>
            Open the same post or story. Screenshot it so the age and your account name show. Send it by {whenText(d.end_due_at)} plus {d.grace_hours} hours.
          </Text>
          {againEnd && <Text style={styles.warn}>The last screenshot could not be used. Check that your account name and the posting time are clear, then send it again.</Text>}
          <Button title={againEnd ? "Send the screenshot again" : "Send end screenshot"} loading={busy === `${d.id}-end`} onPress={() => onSend(d, "end")} />
        </>
      )}
      {d.next_step === "checking" && <Text style={styles.meta}>We are checking your screenshot. If a person needs to look at it, this can take a little longer.</Text>}
      {d.next_step === "done" && (
        <Text style={styles.meta}>
          {d.verified_days ?? 0} of {d.days} day(s) verified. {d.released_pesewas > 0 ? `${ghs(d.released_pesewas)} is on its way to you after a person approves the payout.` : "No payment for this deal."}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: FLOAT_BAR_SPACE, gap: spacing.md },
  title: { ...typography.title, color: colors.text },
  hint: { ...typography.body, color: colors.textMuted },
  body: { ...typography.body, color: colors.text },
  card: { gap: 6 },
  cardTitle: { ...typography.heading, color: colors.text },
  amount: { ...typography.label, color: colors.accent },
  meta: { ...typography.caption, color: colors.textMuted },
  warn: { ...typography.caption, color: colors.danger },
});
