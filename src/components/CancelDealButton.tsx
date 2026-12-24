import { useState } from "react";
import { Alert, View } from "react-native";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { cancelAsBusiness, cancelAsNova } from "@/lib/cancel";
import { colors, spacing, typography } from "@/theme";

// Cancel an agreed deal. Free before payment; after payment but before posting the business is refunded in full.
export function CancelDealButton({ negotiationId, offerId, asBusiness, onDone }: { negotiationId?: string; offerId?: string; asBusiness: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    const r = asBusiness ? await cancelAsBusiness(negotiationId ?? "") : await cancelAsNova(offerId ?? "");
    setBusy(false);
    if (!r.ok) return setError(r.message);
    Alert.alert("Cancelled", r.message);
    onDone();
  };
  const ask = () =>
    Alert.alert(
      "Cancel this deal?",
      asBusiness
        ? "If you have not paid, nothing is charged. If you have paid and posting has not started, you are refunded in full once a person approves it. Once posting has started, a deal cannot be cancelled."
        : "If the business has not paid, nothing happens. If they have paid and you have not posted yet, they are refunded and the cancel is kept on your record. Once posting has started, a deal cannot be cancelled.",
      [{ text: "Keep the deal", style: "cancel" }, { text: "Cancel the deal", style: "destructive", onPress: run }],
    );
  return (
    <View style={{ gap: spacing.xs }}>
      <Button title="Cancel this deal" variant="secondary" loading={busy} onPress={ask} />
      <Text style={{ ...typography.caption, color: colors.textMuted }}>Only possible before posting starts.</Text>
      <FormMessage message={error} />
    </View>
  );
}
