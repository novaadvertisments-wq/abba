import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { FormHeader, FormPanel, Heading, Hint } from "@/components/FormKit";
import { MoneySummary } from "@/components/MoneySummary";
import { PayoutDetailsBox } from "@/components/PayoutDetailsBox";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { colors, gold, radius, spacing, typography } from "@/theme";

// SAMPLE NUMBERS. Real figures arrive once screenshot reading (verified views) and payments are live.
const SAMPLE = {
  earned: 1260,
  views: 186000,
  deals: 11,
  weeks: [
    { label: "6 Oct", amount: 60 }, { label: "13 Oct", amount: 120 }, { label: "20 Oct", amount: 90 },
    { label: "27 Oct", amount: 210 }, { label: "3 Nov", amount: 180 }, { label: "10 Nov", amount: 280 }, { label: "17 Nov", amount: 320 },
  ],
  services: [
    { name: "TikTok Posts", earned: 540, deals: 4 },
    { name: "Instagram Stories", earned: 400, deals: 4 },
    { name: "WhatsApp Status", earned: 320, deals: 3 },
  ],
};

const n = (v: number) => v.toLocaleString("en-GH");

// What a business gets back for its money: spend, reach, cost per 1,000 views.
export default function NovaEarnings() {
  const router = useRouter();
  const top = Math.max(...SAMPLE.weeks.map((w) => w.amount));
  return (
    <GraffitiBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <FormHeader title="My earnings" onBack={() => router.back()} />
          <MoneySummary role="nova" />
          <PayoutDetailsBox />
          <View style={styles.sample}><Text style={styles.sampleText}>Sample numbers. Your real earnings appear here once your first deal is verified and paid.</Text></View>
          <FormPanel>
            <View style={styles.stats}>
              <Stat label="You earned" value={`₵${n(SAMPLE.earned)}`} />
              <Stat label="Views you delivered" value={n(SAMPLE.views)} />
              <Stat label="Deals done" value={String(SAMPLE.deals)} />
              <Stat label="Average per deal" value={`₵${Math.round(SAMPLE.earned / SAMPLE.deals)}`} />
            </View>

            <Heading>Earnings over time</Heading>
            <View style={styles.chart}>
              {SAMPLE.weeks.map((w) => (
                <View key={w.label} style={styles.col}>
                  <Text style={styles.barValue}>₵{w.amount}</Text>
                  <View style={[styles.bar, { height: Math.max(6, (w.amount / top) * 120) }]} />
                  <Text style={styles.barLabel}>{w.label}</Text>
                </View>
              ))}
            </View>

            <Heading>By service</Heading>
            {SAMPLE.services.map((s) => (
              <View key={s.name} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{s.name}</Text>
                  <Text style={styles.rowSub}>{s.deals} deals</Text>
                </View>
                <Text style={styles.rowAmount}>₵{n(s.earned)}</Text>
              </View>
            ))}
            <Hint>Shown after ABBA's cut. Only paid deals are counted.</Hint>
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
