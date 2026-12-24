import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { QrCode } from "@/components/QrCode";
import { TextField } from "@/components/TextField";
import { lockAvailable, lockIsOn, setLock } from "@/lib/appLock";
import { Enrol, confirmCode, startTwoStep, stopTwoStep, twoStepState } from "@/lib/twoStep";
import { colors, spacing, typography } from "@/theme";

// "Keep my account safe": phone lock + two-step login. Both are optional.
export function SecuritySettings() {
  const [canLock, setCanLock] = useState(false);
  const [lockOn, setLockOn] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrol, setEnrol] = useState<Enrol | null>(null);
  const [code, setCode] = useState("");
  const [stopping, setStopping] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, b, st] = await Promise.all([lockAvailable(), lockIsOn(), twoStepState()]);
    setCanLock(a);
    setLockOn(b);
    setEnrolled(st.enrolled);
    setFactorId(st.factorId);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const toggleLock = async () => {
    setBusy(true);
    setMsg("");
    const r = await setLock(!lockOn);
    setBusy(false);
    if (!r.ok) setMsg(r.message ?? "");
    await load();
  };

  const begin = async () => {
    setBusy(true);
    setMsg("");
    const r = await startTwoStep();
    setBusy(false);
    if (r.ok) setEnrol(r.enrol);
    else setMsg(r.message);
  };

  const finish = async () => {
    if (!enrol) return;
    setBusy(true);
    const r = await confirmCode(enrol.factorId, code);
    setBusy(false);
    if (!r.ok) return setMsg(r.message ?? "Try again.");
    setEnrol(null);
    setCode("");
    setMsg("");
    await load();
  };

  const turnOff = async () => {
    if (!factorId) return;
    setBusy(true);
    const r = await stopTwoStep(factorId, code);
    setBusy(false);
    if (!r.ok) return setMsg(r.message ?? "Try again.");
    setStopping(false);
    setCode("");
    setMsg("");
    await load();
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <Text style={styles.title}>Keep my account safe</Text>

      <Text style={styles.row}>Phone lock: {lockOn ? "On" : "Off"}</Text>
      <Text style={styles.hint}>Asks for your fingerprint, face or phone PIN when you open ABBA.</Text>
      {canLock || lockOn ? (
        <Button title={lockOn ? "Turn off phone lock" : "Turn on phone lock"} variant="secondary" onPress={toggleLock} loading={busy} />
      ) : (
        <Text style={styles.hint}>Set up a fingerprint, face or screen lock in your phone settings to use this.</Text>
      )}

      <View style={styles.gap} />
      <Text style={styles.row}>Two-step login: {enrolled ? "On" : "Off"}</Text>
      <Text style={styles.hint}>After your password, ABBA asks for a 6-digit code from an authenticator app.</Text>

      {!enrolled && !enrol ? <Button title="Set up two-step login" variant="secondary" onPress={begin} loading={busy} /> : null}

      {enrol ? (
        <View style={styles.box}>
          <Text style={styles.hint}>1. Open an authenticator app (Google Authenticator, Microsoft Authenticator, Authy).</Text>
          <Text style={styles.hint}>2. Choose "Enter a setup key" and type this key. Or scan the code with another phone.</Text>
          <Text selectable style={styles.secret}>{enrol.secret}</Text>
          <View style={{ alignItems: "center" }}><QrCode value={enrol.uri} size={160} /></View>
          <Text style={styles.hint}>3. Type the 6 numbers the app shows.</Text>
          <TextField label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={7} placeholder="123456" />
          <Button title="Turn on" onPress={finish} loading={busy} />
        </View>
      ) : null}

      {enrolled && !stopping ? <Button title="Turn off two-step login" variant="secondary" onPress={() => { setStopping(true); setMsg(""); }} /> : null}
      {enrolled && stopping ? (
        <View style={styles.box}>
          <Text style={styles.hint}>Type a current code to turn it off.</Text>
          <TextField label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={7} placeholder="123456" />
          <Button title="Turn off" onPress={turnOff} loading={busy} />
          <Button title="Keep it on" variant="secondary" onPress={() => { setStopping(false); setCode(""); }} />
        </View>
      ) : null}

      <FormMessage message={msg} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.label, color: colors.text, fontSize: 18 },
  row: { ...typography.label, color: colors.text, marginTop: spacing.sm },
  hint: { ...typography.body, color: colors.textMuted, fontSize: 14 },
  gap: { height: spacing.md },
  box: { gap: spacing.sm },
  secret: { ...typography.label, color: colors.accent, fontSize: 18, letterSpacing: 2, textAlign: "center", paddingVertical: spacing.sm },
});
