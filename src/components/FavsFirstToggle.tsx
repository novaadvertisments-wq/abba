import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { ChoiceCard } from "@/components/ChoiceCard";
import { Heading } from "@/components/FormKit";
import { useFavouriteCount } from "@/lib/favourites";
import { colors, spacing, typography } from "@/theme";

// "Saved Novas first": only appears once the business has saved at least one Nova.
export function FavsFirstToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const count = useFavouriteCount();
  if (count === 0) return null;
  return (
    <View style={styles.box}>
      <Heading>Your saved Novas</Heading>
      <ChoiceCard title="Offer it to my saved Novas first" description={`${count} saved. They are told straight away and get the first places. Any space left is filled by other Novas.`} icon="heart-outline" selected={value} onPress={() => onChange(true)} />
      <ChoiceCard title="Open to everyone equally" description="Saved Novas get no head start" icon="people-outline" selected={!value} onPress={() => onChange(false)} />
      <Text style={styles.hint}>Manage the list under Profile, My Novas.</Text>
    </View>
  );
}
const styles = StyleSheet.create({ box: { gap: spacing.sm }, hint: { ...typography.caption, color: colors.textMuted } });
