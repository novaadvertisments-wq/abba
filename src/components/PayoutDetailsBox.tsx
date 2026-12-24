import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { PayoutDetails, loadPayoutDetails, savePayoutDetails } from "@/lib/money";
import { colors, radius, spacing, typography } from "@/theme";

const NETWORKS = [
  { id: "mtn", label: "MTN" },
  { id: "telecel", label: "Telecel" },
  { id: "airteltigo", label: "AirtelTigo" },
];

// Where a Nova's money is sent. The full number is stored in a locked table and is never sent back to the phone (only 024****567).
export function PayoutDetailsBox() {
  const [saved, setSaved] = useState<PayoutDetails | null>(null);
  const [editing, setEditing] = useState(false);
  const [network, setNetwork] = useState("mtn");
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await loadPayoutDetails();
    if (r.ok) {
      setSaved(r.details);
      setEditing(!r.details);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = async () => {
    setBusy(true);
    setMsg("");
    const r = await savePayoutDetails(network, number, name);
    setBusy(false);
    if (!r.ok) return setMsg(r.message);
    setNumber("");
    setMsg("Saved.");
    await load();
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Where to send your money</Text>
      {saved && !editing ? (
        <>
          <Text style={styles.body}>{saved.account_name}</Text>
          <Text style={styles.body}>{saved.network.toUpperCase()} Mobile Money {saved.masked_number}</Text>
          <Button title="Change" variant="secondary" onPress={() => setEditing(true)} />
        </>
      ) : (
        <>
          <View style={styles.chips}>
            {NETWORKS.map((n) => (
              <Chip key={n.id} label={n.label} selected={network === n.id} onPress={() => setNetwork(n.id)} />
            ))}
          </View>
          <TextInput value={number} onChangeText={setNumber} placeholder="Mobile Money number, e.g. 024 123 4567" placeholderTextColor={colors.textFaint}
            keyboardType="phone-pad" maxLength={16} style={styles.input} accessibilityLabel="Mobile Money number" />
          <TextInput value={name} onChangeText={setName} placeholder="Name on the Mobile Money account" placeholderTextColor={colors.textFaint}
            maxLength={80} style={styles.input} accessibilityLabel="Name on the Mobile Money account" />
          <Button title="Save" loading={busy} onPress={save} />
        </>
      )}
      {!!msg && <FormMessage message={msg} tone={msg === "Saved." ? "info" : "error"} />}
      <Text style={styles.meta}>Only you can add or change this. Changing it is limited so nobody can redirect your money.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.text },
  chips: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  input: { backgroundColor: colors.surfaceRaised, color: colors.text, borderRadius: radius.md, padding: spacing.md, ...typography.body },
  meta: { ...typography.caption, color: colors.textMuted },
});
