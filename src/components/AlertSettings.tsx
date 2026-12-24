import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { loadAlertPref, saveAlertPref } from "@/lib/alertPrefs";
import { colors, spacing, typography } from "@/theme";

// "Phone alerts": on or off for this person. Off = no pop-ups on the phone; alerts still wait inside ABBA.
export function AlertSettings() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void loadAlertPref().then(setOn);
  }, []);

  const flip = async () => {
    if (on === null) return;
    setBusy(true);
    setMsg("");
    const ok = await saveAlertPref(!on);
    setBusy(false);
    if (ok) setOn(!on);
    else setMsg("Could not save that. Check your internet and try again.");
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <Text style={styles.title}>Phone alerts: {on === null ? "..." : on ? "On" : "Off"}</Text>
      <Text style={styles.hint}>
        {on === false ? "No pop-ups on your phone. New deals and messages still wait for you inside ABBA." : "ABBA sends a pop-up when something needs you, like a new deal or a message."}
      </Text>
      <Button title={on ? "Turn off phone alerts" : "Turn on phone alerts"} variant="secondary" onPress={flip} loading={busy} disabled={on === null} />
      <FormMessage message={msg} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.label, color: colors.text, fontSize: 18 },
  hint: { ...typography.body, color: colors.textMuted, fontSize: 14 },
});
