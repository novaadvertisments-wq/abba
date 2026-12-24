import { useState } from "react";
import { Alert, StyleSheet } from "react-native";
import { Text } from "@/components/AppText";

import { FormMessage } from "@/components/FormMessage";
import { logOut } from "@/lib/authActions";
import { supabase } from "@/lib/supabase";
import { colors, spacing, typography } from "@/theme";

// "Delete my account": asks twice, then removes the account and logs out.
export function DeleteAccount() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const { error: e } = await supabase.rpc("delete_my_account");
      if (e) {
        setBusy(false);
        return setError(e.code === "P0001" && e.message ? e.message : "Something went wrong. Check your internet and try again.");
      }
    } catch {
      setBusy(false);
      return setError("Something went wrong. Check your internet and try again.");
    }
    await logOut();
  };

  const ask = () =>
    Alert.alert("Delete your account?", "Your profile, accounts and login will be removed. This cannot be undone.", [
      { text: "Keep my account", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => Alert.alert("Are you sure?", "This is the last step.", [{ text: "No, go back", style: "cancel" }, { text: "Yes, delete it", style: "destructive", onPress: run }]) },
    ]);

  return (
    <>
      <Text onPress={busy ? undefined : ask} accessibilityRole="button" style={styles.link}>{busy ? "Deleting..." : "Delete my account"}</Text>
      <FormMessage message={error} />
    </>
  );
}

const styles = StyleSheet.create({
  link: { ...typography.label, color: colors.danger, textAlign: "center", marginTop: spacing.lg, padding: spacing.sm },
});
