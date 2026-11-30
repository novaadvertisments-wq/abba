import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { FormHeader, FormPanel, Heading, Hint, LumenTiles, ServiceGrid } from "@/components/FormKit";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import {
  AMBASSADOR_LUMENS, AMBASSADOR_MONTHS, AMBASSADOR_POSTS_PER_MONTH, AMBASSADOR_SERVICES, AMBASSADOR_SLOTS, createAmbassador, monthsLabel, pricePerPostGhs,
} from "@/lib/ambassadors";
import { CITIES } from "@/lib/novaProfile";
import { VIEWS_PER_LUMEN } from "@/lib/pricing";
import { checkOfferDescription, checkOfferTitle } from "@/lib/validation";
import { colors, gold, spacing, typography } from "@/theme";

type Props = { profileCity: string; onPosted: () => void; onCancel: () => void };

// An ambassador deal: a long deal (3 to 12 months) with one or a few Novas. ABBA fixes the price.
export function AmbassadorForm({ profileCity, onPosted, onCancel }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [service, setService] = useState("");
  const [months, setMonths] = useState(3);
  const [perMonth, setPerMonth] = useState(4);
  const [lumens, setLumens] = useState(3);
  const [slots, setSlots] = useState(1);
  const [exclusive, setExclusive] = useState(false);
  const [city, setCity] = useState(profileCity && CITIES.includes(profileCity) ? profileCity : "");
  const [errors, setErrors] = useState<{ title?: string; description?: string; service?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const posts = months * perMonth;
  const perPost = service ? pricePerPostGhs(service, lumens, exclusive) : 0;
  const perNova = perPost * posts;

  const submit = async () => {
    const errs = {
      title: checkOfferTitle(title) || undefined,
      description: checkOfferDescription(description) || undefined,
      service: service ? undefined : "Choose a service.",
    };
    setErrors(errs);
    if (errs.title || errs.description || errs.service) return;
    setSaving(true);
    setFormError("");
    const r = await createAmbassador({
      title: title.trim(), description: description.trim(), service, city: city === "Other" ? "" : city, months, posts, slots,
      min_views: lumens * VIEWS_PER_LUMEN, price_ghs_per_post: perPost, exclusive,
    });
    setSaving(false);
    if (!r.ok) return setFormError(r.message);
    onPosted();
  };

  return (
    <>
      <FormHeader title="Ambassador deal" onBack={onCancel} />
      <FormPanel>
        <Hint>A longer deal with Novas who post for you again and again. Novas apply and you choose. ABBA fixes the price.</Hint>
        <TextField label="Title" value={title} onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }} error={errors.title} placeholder="e.g. Our brand voice on TikTok" maxLength={60} />
        <TextField label="What should they post about? (optional)" value={description} onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }} error={errors.description} multiline maxLength={500} />

        <Heading>Which service?</Heading>
        <ServiceGrid ids={AMBASSADOR_SERVICES} selected={service ? [service] : []} onToggle={(id) => { setService(id); setErrors((e) => ({ ...e, service: undefined })); }} />
        {!!errors.service && <Text style={styles.error}>{errors.service}</Text>}

        <Heading>How long?</Heading>
        <View style={styles.chips}>{AMBASSADOR_MONTHS.map((m) => <Chip key={m} label={monthsLabel(m)} selected={months === m} onPress={() => setMonths(m)} />)}</View>

        <Heading>Posts each month</Heading>
        <View style={styles.chips}>{AMBASSADOR_POSTS_PER_MONTH.map((n) => <Chip key={n} label={`${n} posts`} selected={perMonth === n} onPress={() => setPerMonth(n)} />)}</View>

        <Heading>Reach of each post</Heading>
        <LumenTiles values={AMBASSADOR_LUMENS} selected={lumens} onPick={setLumens} />

        <Heading>How many Novas?</Heading>
        <View style={styles.chips}>{AMBASSADOR_SLOTS.map((n) => <Chip key={n} label={n === 1 ? "1 Nova" : `${n} Novas`} selected={slots === n} onPress={() => setSlots(n)} />)}</View>

        <Heading>Competitors</Heading>
        <View style={styles.chips}>
          <Chip label="No promise needed" selected={!exclusive} onPress={() => setExclusive(false)} />
          <Chip label="They don't promote my competitors" selected={exclusive} onPress={() => setExclusive(true)} />
        </View>

        <Heading>Which city? (optional)</Heading>
        <View style={styles.chips}>
          {CITIES.filter((c) => c !== "Other").map((c) => <Chip key={c} label={c} selected={city === c} onPress={() => setCity(city === c ? "" : c)} />)}
        </View>

        {!!service && (
          <View style={styles.summary}>
            <Text style={styles.price}>GHS {perNova.toLocaleString("en-GH")} per Nova</Text>
            <Text style={styles.line}>{posts} posts over {monthsLabel(months)}, GHS {perPost.toLocaleString("en-GH")} each</Text>
            {slots > 1 && <Text style={styles.line}>Up to GHS {(perNova * slots).toLocaleString("en-GH")} for {slots} Novas</Text>}
            <Hint>Nothing is charged yet. Payment starts once the Nova accepts, when payments go live.</Hint>
          </View>
        )}

        <FormMessage message={formError} />
        <Button title="Post ambassador deal" onPress={submit} loading={saving} />
      </FormPanel>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  error: { ...typography.caption, color: colors.danger },
  summary: { gap: 4, backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: spacing.md },
  price: { fontSize: 28, fontWeight: "800", color: gold },
  line: { ...typography.body, color: colors.text },
});
