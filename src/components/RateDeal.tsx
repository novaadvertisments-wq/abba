import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";

import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { RatingState, giveRating, loadRatingState } from "@/lib/dealRatings";
import { colors, gold, radius, spacing, typography } from "@/theme";

type Props = {
  offerId: string;
  novaId: string; // the Nova of this deal (a Nova passes their own id)
  asBusiness?: boolean; // the business passes the Nova's id from the response row
  who: string; // "the business" or "this Nova"
};

const Stars = ({ n, big }: { n: number; big?: boolean }) => (
  <View style={styles.starRow}>
    {[1, 2, 3, 4, 5].map((i) => <Ionicons key={i} name={i <= n ? "star" : "star-outline"} size={big ? 28 : 18} color={gold} />)}
  </View>
);

// Rate the other side once a deal is finished. Both ratings appear together, or after 14 days.
export function RateDeal({ offerId, novaId, asBusiness, who }: Props) {
  const [state, setState] = useState<RatingState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const r = await loadRatingState(offerId, asBusiness ? novaId : undefined);
    if (r.ok) setState(r.state);
    setLoaded(true);
  }, [offerId, novaId, asBusiness]);

  useEffect(() => { refresh(); }, [refresh]);

  const submit = async () => {
    if (stars < 1) return setError("Tap the stars to choose a rating.");
    setBusy(true);
    setError("");
    const r = await giveRating(offerId, novaId, stars, comment.trim());
    setBusy(false);
    if (!r.ok) return setError(r.message);
    refresh();
  };

  if (!loaded || !state) return null;
  if (!state.can_rate && !state.i_rated) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Rate {who}</Text>
      {state.can_rate ? (
        <>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Pressable key={i} onPress={() => { setStars(i); setError(""); }} accessibilityRole="button" accessibilityLabel={`${i} stars`} hitSlop={6}>
                <Ionicons name={i <= stars ? "star" : "star-outline"} size={34} color={gold} />
              </Pressable>
            ))}
          </View>
          <TextInput value={comment} onChangeText={setComment} placeholder="A short note (optional)" placeholderTextColor={colors.textMuted} style={styles.input} maxLength={300} multiline />
          <Text style={styles.hint}>You will both see the ratings once you have both rated, or after 14 days.</Text>
          <FormMessage message={error} />
          <Button title="Send rating" onPress={submit} loading={busy} />
        </>
      ) : (
        <>
          <Stars n={state.my_stars ?? 0} />
          {state.revealed ? (
            <>
              <Text style={styles.hint}>Their rating of you</Text>
              <Stars n={state.their_stars ?? 0} big />
              {!!state.their_comment && <Text style={styles.note}>“{state.their_comment}”</Text>}
              {state.their_stars === null && <Text style={styles.hint}>They did not rate.</Text>}
            </>
          ) : (
            <Text style={styles.hint}>
              Thanks. Their rating of you will show here once they rate, or in {state.days_left ?? 14} {state.days_left === 1 ? "day" : "days"}.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md },
  title: { ...typography.heading, color: colors.text },
  hint: { ...typography.caption, color: colors.textMuted },
  note: { ...typography.body, color: colors.text },
  starRow: { flexDirection: "row", gap: 6 },
  input: { minHeight: 48, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, color: colors.text, fontSize: 16 },
});
