import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Checkbox } from "@/components/Checkbox";
import { FormMessage } from "@/components/FormMessage";
import { MyTerms, acceptTerms, loadMyTerms } from "@/lib/terms";
import { colors, spacing, typography } from "@/theme";

// "How payments work" for a business, "How you get paid" for a Nova.
// Shown on the home tab until the person ticks "I understand and agree". Nothing shows while the wording
// is still a draft (so nobody is asked to agree to blanks), and nothing shows once they have agreed.
// With `always` it stays as a small read-only card (for Profile or Help).
export function TermsGate({ always = false }: { always?: boolean }) {
  const [terms, setTerms] = useState<MyTerms | null>(null);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(
    useCallback(() => {
      loadMyTerms().then((r) => r.ok && setTerms(r.terms));
    }, []),
  );

  if (!terms) return null;
  if (!always && (!terms.published || terms.accepted)) return null;

  const paragraphs = terms.body.split("\n\n").filter(Boolean);
  const agree = async () => {
    setBusy(true);
    setError("");
    const r = await acceptTerms();
    if (!r.ok) {
      setBusy(false);
      return setError(r.message);
    }
    const again = await loadMyTerms();
    setBusy(false);
    if (again.ok) setTerms(again.terms);
  };

  return (
    <Card>
      <Text style={styles.title}>{terms.title}</Text>
      {paragraphs.map((p, i) => (
        <Text key={i} style={styles.body} selectable>
          {p}
        </Text>
      ))}
      {!terms.published && <Text style={styles.draft}>This is a draft. It is not in force yet.</Text>}
      {terms.published && terms.accepted && (
        <Text style={styles.meta}>
          You agreed to this (version {terms.version}){terms.accepted_at ? ` on ${new Date(terms.accepted_at).toDateString()}` : ""}.
        </Text>
      )}
      {terms.published && !terms.accepted && (
        <View style={styles.actions}>
          <Checkbox checked={ticked} onToggle={() => setTicked((t) => !t)} label="I understand and agree" />
          <FormMessage message={error} />
          <Button title="Continue" disabled={!ticked} loading={busy} onPress={agree} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.text },
  draft: { ...typography.caption, color: colors.textMuted },
  meta: { ...typography.caption, color: colors.textMuted },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
