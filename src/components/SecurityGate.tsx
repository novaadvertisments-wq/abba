import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import { LOCK_AFTER_MS, askToUnlock, lockIsOn } from "@/lib/appLock";
import { useAuth } from "@/lib/auth";
import { logOut } from "@/lib/authActions";
import { confirmCode, twoStepState } from "@/lib/twoStep";
import { colors, spacing, typography } from "@/theme";

// Sits on top of the whole app. Shows a full-screen lock when
//  1) the phone lock is on and the app was just opened or left for 30 seconds, or
//  2) two-step login is on and this login has not had its 6-digit code yet.
export function SecurityGate({ children }: { children: ReactNode }) {
  const { status, profile } = useAuth();
  const uid = profile?.id ?? null;
  const [locked, setLocked] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    const ok = await askToUnlock("Open ABBA");
    asking.current = false;
    if (ok) setLocked(false);
  }, []);

  // opened, or someone just logged in
  useEffect(() => {
    let live = true;
    if (status !== "signedIn" || !uid) {
      setLocked(false);
      setNeedsCode(false);
      return;
    }
    (async () => {
      const [on, st] = await Promise.all([lockIsOn(), twoStepState()]);
      if (!live) return;
      setFactorId(st.factorId);
      setNeedsCode(st.needsCode);
      if (on) {
        setLocked(true);
        void unlock();
      }
    })();
    return () => {
      live = false;
    };
  }, [status, uid, unlock]);

  // coming back after a while
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") leftAt.current = Date.now();
      if (s === "active" && leftAt.current && Date.now() - leftAt.current > LOCK_AFTER_MS) {
        leftAt.current = null;
        void lockIsOn().then((on) => {
          if (on && status === "signedIn") {
            setLocked(true);
            void unlock();
          }
        });
      }
    });
    return () => sub.remove();
  }, [status, unlock]);

  const submitCode = async () => {
    if (!factorId) return;
    setBusy(true);
    setMsg("");
    const r = await confirmCode(factorId, code);
    setBusy(false);
    if (r.ok) {
      setNeedsCode(false);
      setCode("");
    } else setMsg(r.message ?? "Try again.");
  };

  const show = status === "signedIn" && (needsCode || locked);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {show ? (
        <View style={styles.cover} accessibilityViewIsModal>
          <Text style={styles.title}>{needsCode ? "Enter your code" : "ABBA is locked"}</Text>
          {needsCode ? (
            <>
              <Text style={styles.sub}>Open your authenticator app and type the 6 numbers for ABBA.</Text>
              <TextField
                label="6-digit code"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={7}
                autoComplete="one-time-code"
                placeholder="123456"
              />
              <FormMessage message={msg} />
              <Button title="Continue" onPress={submitCode} loading={busy} />
            </>
          ) : (
            <Button title="Unlock" onPress={unlock} />
          )}
          <Button title="Log out" variant="secondary" onPress={logOut} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: colors.background,
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
    zIndex: 1000,
    elevation: 1000,
  },
  title: { ...typography.title, color: colors.text, textAlign: "center" },
  sub: { ...typography.body, color: colors.textMuted, textAlign: "center" },
});
