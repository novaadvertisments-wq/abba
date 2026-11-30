import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { FormHeader, FormPanel, Heading, Hint } from "@/components/FormKit";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { colors, gold, radius, spacing, typography } from "@/theme";

// SAMPLE NUMBERS. Real figures arrive once screenshot reading (verified views) and payments are live.
const SAMPLE = {
  spent: 1840,
  views: 214000,
  deals: 9,
  weeks: [
    { label: "6 Oct", views: 8000 }, { label: "13 Oct", views: 15000 }, { label: "20 Oct", views: 22000 },
    { label: "27 Oct", views: 31000 }, { label: "3 Nov", views: 28000 }, { label: "10 Nov", views: 47000 }, { label: "17 Nov", views: 63000 },
  ],
  services: [
    { name: "TikTok Posts", spent: 760, views: 98000 },
    { name: "Instagram Stories", spent: 520, views: 61000 },
    { name: "WhatsApp Status", spent: 340, views: 41000 },
    { name: "Instagram Posts", spent: 220, views: 14000 },
  ],
};

const n = (v: number) => v.toLocaleString("en-GH");
const per1000 = (spent: number, views: number) => (views ? (spent / views) * 1000 : 0).toFixed(2);

// What a business gets back for its money: spend, reach, cost per 1,000 views.
export default function Reports() {
  const router = useRouter();
  const top = Math.max(...SAMPLE.weeks.map((w) => w.views));
  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <FormHeader title="Reports" onBack={() => router.back()} />
          <View style={styles.sample}><Text style={styles.sampleText}>Sample numbers. Your real figures appear here once your first deal is verified.</Text></View>
          <FormPanel>
            <View style={styles.stats}>
              <Stat label="You spent" value={`₵${n(SAMPLE.spent)}`} />
              <Stat label="Views you got" value={n(SAMPLE.views)} />
              <Stat label="Cost per 1,000 views" value={`₵${per1000(SAMPLE.spent, SAMPLE.views)}`} />
              <Stat label="Deals done" value={String(SAMPLE.deals)} />
            </View>

            <Heading>Views over time</Heading>
            <View style={styles.chart}>
              {SAMPLE.weeks.map((w) => (
                <View key={w.label} style={styles.col}>
                  <Text style={styles.barValue}>{Math.round(w.views / 1000)}k</Text>
                  <View style={[styles.bar, { height: Math.max(6, (w.views / top) * 120) }]} />
                  <Text style={styles.barLabel}>{w.label}</Text>
                </View>
              ))}
            </View>

            <Heading>By service</Heading>
            {SAMPLE.services.map((s) => (
              <View key={s.name} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{s.name}</Text>
                  <Text style={styles.rowSub}>{n(s.views)} views · ₵{per1000(s.spent, s.views)} per 1,000</Text>
                </View>
                <Text style={styles.rowAmount}>₵{n(s.spent)}</Text>
              </View>
            ))}
            <Hint>Only views ABBA has checked are counted.</Hint>
          </FormPanel>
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
  sample: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm },
  sampleText: { ...typography.caption, color: gold },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { width: "48%", flexGrow: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  statValue: { fontSize: 24, fontWeight: "800", color: gold },
  statLabel: { ...typography.caption, color: colors.textMuted },
  chart: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 170, gap: 6 },
  col: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 },
  bar: { width: "70%", backgroundColor: gold, borderRadius: 6 },
  barValue: { fontSize: 11, color: colors.text },
  barLabel: { fontSize: 10, color: colors.textMuted },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md },
  rowTitle: { ...typography.label, color: colors.text },
  rowSub: { ...typography.caption, color: colors.textMuted },
  rowAmount: { ...typography.label, color: gold },
});
