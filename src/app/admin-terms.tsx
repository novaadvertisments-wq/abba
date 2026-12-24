// "How payments work" for admins: fill in the blanks, see who agreed, publish a new version.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { isAdmin } from "@/lib/admin";
import { TermsAdmin, loadTermsAdmin, publishTerms, setTermsValue } from "@/lib/terms";
import { colors, spacing, typography } from "@/theme";

const FIELDS: { key: string; label: string; hint: string }[] = [
  { key: "owner", label: "Owner's full legal name", hint: "As it will appear in the wording, for example Ama Mensah" },
  { key: "refund_days", label: "Working days to send refunds", hint: "A number, for example 5" },
  { key: "payout_days", label: "Working days to pay Novas after verification", hint: "A number, for example 3" },
  { key: "cancel_rule", label: "Cancellation rule (before the Nova starts)", hint: "One sentence, for example Full refund before posting starts." },
];

export default function AdminTerms() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [data, setData] = useState<TermsAdmin | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const ok = await isAdmin();
    setAllowed(ok);
    if (!ok) return;
    const r = await loadTermsAdmin();
    if (r.ok) {
      setData(r.data);
      setVals(r.data.values);
    } else setError(r.message);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const saveAndPublish = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    for (const f of FIELDS) {
      if ((vals[f.key] ?? "") !== (data?.values[f.key] ?? "")) {
        const r = await setTermsValue(f.key, vals[f.key] ?? "");
        if (!r.ok) {
          setBusy(false);
          return setError(r.message);
        }
      }
    }
    const p = await publishTerms();
    setBusy(false);
    if (!p.ok) {
      await load();
      return setError(p.message);
    }
    setMessage(p.count > 0 ? `Published ${p.count} wording(s). Everyone will be asked to agree.` : "Nothing changed, so nothing new was published.");
    await load();
  };

  const status = (label: string, s: TermsAdmin["business"]) =>
    `${label}: ${s.published === "none" ? "not published" : `version ${s.published}, ${s.accepted} agreed`}${s.outOfDate ? " (the wording has changed since: publish again)" : ""}`;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>How payments work</Text>
        {allowed === false && <FormMessage message="Admins only." />}
        {allowed && !data && !error && <SkeletonCard />}
        {allowed && data && (
          <>
            <Card>
              <Text style={styles.body}>{status("Businesses", data.business)}</Text>
              <Text style={styles.body}>{status("Novas", data.nova)}</Text>
              <Text style={styles.hint}>The fee shown to people is the real fee setting ({data.fee}%). It cannot be typed here, so the wording can never disagree with the money.</Text>
            </Card>
            <Card>
              <Text style={styles.heading}>Fill in the blanks</Text>
              {FIELDS.map((f) => (
                <View key={f.key}>
                  <TextField label={f.label} value={vals[f.key] ?? ""} onChangeText={(v) => setVals((x) => ({ ...x, [f.key]: v }))} maxLength={300} placeholder={f.hint} />
                </View>
              ))}
              <Text style={styles.hint}>Have a Ghanaian lawyer read the wording before you publish. Once published, every business and Nova must agree before they pay, bid or apply.</Text>
              <FormMessage message={error} />
              {!!message && <FormMessage message={message} tone="info" />}
              <Button title="Save and publish" loading={busy} onPress={saveAndPublish} />
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.text },
  hint: { ...typography.caption, color: colors.textMuted },
});
