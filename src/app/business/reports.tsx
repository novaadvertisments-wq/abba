import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { FormHeader, FormPanel, Heading, Hint } from "@/components/FormKit";
import { FormMessage } from "@/components/FormMessage";
import { MoneySummary } from "@/components/MoneySummary";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { platformLabel } from "@/lib/novaProfile";
import { useAuth } from "@/lib/auth";
import { setFavourite, useFavouriteIds } from "@/lib/favourites";
import { shareReportPdf } from "@/lib/reportPdf";
import { buildSuggestions } from "@/lib/suggestions";
import { ghs, loadReport, per1000, stateLabel, type Report } from "@/lib/reports";
import { colors, gold, radius, spacing, typography } from "@/theme";

const n = (v: number) => v.toLocaleString("en-GH");
const PERIODS = [{ days: 30, label: "30 days" }, { days: 90, label: "90 days" }, { days: 0, label: "All time" }];
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GH", { day: "numeric", month: "short" }) : "-");

// What a business gets back for its money: delivery report, results per service, which Nova gave the best value, refunds.
export default function Reports() {
  const router = useRouter();
  const [days, setDays] = useState(90);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  const favs = useFavouriteIds();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [favBusy, setFavBusy] = useState("");

  const load = useCallback(async (d: number) => {
    setLoading(true);
    const r = await loadReport(d);
    if (r.ok) { setReport(r.report); setError(""); } else setError(r.message);
    setLoading(false);
  }, []);
  useEffect(() => { void load(days); }, [days, load]);

  const makePdf = async () => {
    if (!report) return;
    setPdfBusy(true);
    const r = await shareReportPdf(report, profile?.full_name || "Your business");
    setPdfBusy(false);
    if (!r.ok) setError(r.message);
  };
  const toggleFav = async (id: string) => {
    setFavBusy(id);
    const r = await setFavourite(id, !favs.ids.includes(id));
    setFavBusy("");
    if (!r.ok) setError(r.message);
    else await favs.refresh();
  };
  const t = report?.totals;
  const top = Math.max(1, ...(report?.months ?? []).map((m) => m.views));
  const bestId = report?.creators.find((c) => c.rank_score !== null)?.nova_id;

  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <FormHeader title="Reports" onBack={() => router.back()} />
          <MoneySummary role="business" />
          <View style={styles.chips}>
            {PERIODS.map((p) => <Chip key={p.days} label={p.label} selected={days === p.days} onPress={() => setDays(p.days)} />)}
          </View>
          <FormMessage message={error} />
          {loading && !report ? <ActivityIndicator color={gold} /> : null}

          {report && t && t.deals === 0 ? (
            <FormPanel>
              <Heading>Nothing to report yet</Heading>
              <Hint>Your report fills in as soon as your first paid deal starts. Only views ABBA has checked are counted.</Hint>
            </FormPanel>
          ) : null}

          {report && t && t.deals > 0 ? (
            <>
              <Button title="Download PDF report" loading={pdfBusy} onPress={makePdf} />
              <FormPanel>
                <Heading>Summary</Heading>
                <View style={styles.stats}>
                  <Stat label="You spent" value={ghs(t.spent_pesewas)} />
                  <Stat label="Checked views" value={n(t.views)} />
                  <Stat label="Cost per 1,000 views" value={per1000(t.spent_pesewas, t.views)} />
                  <Stat label="Money returned" value={ghs(t.refunded_pesewas)} />
                  <Stat label="Deals" value={`${t.finished} done, ${t.running} running`} />
                  <Stat label="Days kept" value={`${t.verified_days} of ${t.promised_days}`} />
                </View>
                {t.low_views_deals > 0 ? <Hint>{t.low_views_deals} deal(s) got fewer views than the Nova usually gets.</Hint> : null}
              </FormPanel>

              {report.months.length > 1 ? (
                <FormPanel>
                  <Heading>Views by month</Heading>
                  <View style={styles.chart}>
                    {report.months.map((m) => (
                      <View key={m.month} style={styles.col}>
                        <Text style={styles.barValue}>{m.views >= 1000 ? `${Math.round(m.views / 1000)}k` : String(m.views)}</Text>
                        <View style={[styles.bar, { height: Math.max(6, (m.views / top) * 120) }]} />
                        <Text style={styles.barLabel}>{m.month.slice(2)}</Text>
                      </View>
                    ))}
                  </View>
                </FormPanel>
              ) : null}

              <FormPanel>
                <Heading>Results by platform</Heading>
                {report.services.map((s) => (
                  <View key={s.service} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{platformLabel(s.service)}</Text>
                      <Text style={styles.rowSub}>{s.deals} deal(s) · {n(s.views)} views · {per1000(s.spent_pesewas, s.views)} per 1,000 · {s.verified_days} of {s.promised_days} days kept</Text>
                    </View>
                    <Text style={styles.rowAmount}>{ghs(s.spent_pesewas)}</Text>
                  </View>
                ))}
              </FormPanel>

              <FormPanel>
                <Heading>Which Nova gave the best value</Heading>
                {report.creators.length === 0 ? <Hint>This fills in once a deal has been fully checked.</Hint> : null}
                {report.creators.map((c) => (
                  <View key={c.nova_id} style={[styles.row, c.nova_id === bestId && styles.best]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{c.nova}{c.nova_id === bestId ? "  ·  Best value" : ""}</Text>
                      <Text style={styles.rowSub}>
                        {c.deals} deal(s) · {n(c.views)} views · {c.cost_per_1000_pesewas !== null ? `${ghs(c.cost_per_1000_pesewas)} per 1,000` : "no views yet"}
                        {c.completion_pct !== null ? ` · ${c.completion_pct}% of days kept` : ""}
                        {c.refund_pct > 0 ? ` · ${c.refund_pct}% refunded` : ""}
                        {c.my_stars ? ` · you gave ${c.my_stars} star${c.my_stars === 1 ? "" : "s"}` : ""}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <Text style={styles.rowAmount}>{ghs(c.spent_pesewas)}</Text>
                      <Chip label={favs.ids.includes(c.nova_id) ? "On my list" : "Save"} selected={favs.ids.includes(c.nova_id)} onPress={() => favBusy ? undefined : toggleFav(c.nova_id)} />
                    </View>
                  </View>
                ))}
                <Hint>Saved Novas get the first places on your next group or bundle deal. Best value means the most checked views for your money, counting only the days that were kept.</Hint>
              </FormPanel>

              <FormPanel>
                <Heading>Suggestions from your own history</Heading>
                {buildSuggestions(report).map((x, i) => (
                  <View key={i} style={styles.card}>
                    <Text style={styles.rowTitle}>{x.title}</Text>
                    <Text style={styles.rowSub}>{x.text}</Text>
                  </View>
                ))}
              </FormPanel>

              <FormPanel>
                <Heading>Campaign timeline</Heading>
                {report.deliveries.slice(0, 12).map((d) => (
                  <View key={d.id} style={styles.card}>
                    <Text style={styles.rowTitle}>{d.title || platformLabel(d.service)}</Text>
                    <Text style={styles.rowSub}>Paid {day(d.created_at)}  →  post by {day(d.start_due_at)}  →  posted {day(d.posted_at)}  →  ends {day(d.end_due_at)}{d.settled_at ? `  →  finished ${day(d.settled_at)}` : ""}</Text>
                  </View>
                ))}
              </FormPanel>

              <FormPanel>
                <Heading>Delivery report</Heading>
                {report.deliveries.map((d) => (
                  <View key={d.id} style={styles.card}>
                    <Text style={styles.rowTitle}>{d.title || platformLabel(d.service)}</Text>
                    <Text style={styles.rowSub}>{platformLabel(d.service)} · {d.nova} · {stateLabel(d)}</Text>
                    <Text style={styles.rowSub}>
                      Promised {d.promised_days} day(s) · verified {d.verified_days}{d.views !== null ? ` · ${n(d.views)} views` : ""}
                    </Text>
                    <Text style={styles.rowSub}>
                      Paid {day(d.created_at)} · posting due {day(d.start_due_at)} · posted {day(d.posted_at)} · ends {day(d.end_due_at)}{d.settled_at ? ` · finished ${day(d.settled_at)}` : ""}
                    </Text>
                    {(d.refunded_pesewas ?? 0) > 0 ? <Text style={styles.rowSub}>Returned to you: {ghs(d.refunded_pesewas)}</Text> : null}
                    {d.low_views ? <Text style={styles.rowSub}>Fewer views than this Nova usually gets.</Text> : null}
                  </View>
                ))}
              </FormPanel>

              <FormPanel>
                <Heading>Refunds</Heading>
                {report.refunds.length === 0 ? <Hint>No refunds in this period.</Hint> : null}
                {report.refunds.map((r, i) => (
                  <View key={i} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{day(r.created_at)} · {r.status === "done" ? "Paid back" : r.status === "approved" ? "Approved" : r.status === "rejected" ? "Declined" : "Waiting for a person to approve"}</Text>
                      {r.reason ? <Text style={styles.rowSub}>{r.reason}</Text> : null}
                    </View>
                    <Text style={styles.rowAmount}>{ghs(r.amount_pesewas)}</Text>
                  </View>
                ))}
              </FormPanel>
              <Hint>Only views ABBA has checked are counted.</Hint>
            </>
          ) : null}
          <View style={{ height: FLOAT_BAR_SPACE }} />
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { width: "48%", flexGrow: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  statValue: { fontSize: 20, fontWeight: "800", color: gold },
  statLabel: { ...typography.caption, color: colors.textMuted },
  chart: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 170, gap: 6 },
  col: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 },
  bar: { width: "70%", backgroundColor: gold, borderRadius: 6 },
  barValue: { fontSize: 11, color: colors.text },
  barLabel: { fontSize: 10, color: colors.textMuted },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md },
  best: { borderWidth: 1, borderColor: gold },
  card: { backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  rowTitle: { ...typography.label, color: colors.text },
  rowSub: { ...typography.caption, color: colors.textMuted },
  rowAmount: { ...typography.label, color: gold },
});
