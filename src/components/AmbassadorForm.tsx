import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { AddBox, PickedFile } from "@/components/AddBox";
import { useAuth } from "@/lib/auth";
import { attachFile } from "@/lib/attachments";
import { FormHeader, FormPanel, Heading, Hint, LumenTiles, ServiceGrid, useScrollToMissing } from "@/components/FormKit";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import {
  AMBASSADOR_LUMENS, AMBASSADOR_MONTHS, AMBASSADOR_POSTS_PER_MONTH, AMBASSADOR_SERVICES, AMBASSADOR_SLOTS, createAmbassador, monthsLabel, pricePerPostGhs,
} from "@/lib/ambassadors";
import { NichePicker } from "@/components/NichePicker";
import { ReachPicker } from "@/components/ReachPicker";
import { useNicheChoice } from "@/lib/niches";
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
  const choice = useNicheChoice();
  const [reach, setReach] = useState<number | null>(null); // null = all of Ghana, else km around my verified place
  const [errors, setErrors] = useState<{ title?: string; description?: string; service?: string }>({});
  const [formError, setFormError] = useState("");
  const [nicheError, setNicheError] = useState("");
  const [saving, setSaving] = useState(false);

  const missing = useScrollToMissing();
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const [file, setFile] = useState<PickedFile | null>(null);
  const posts = months * perMonth;
  const perPost = service ? pricePerPostGhs(service, lumens, exclusive) : 0;
  const perNova = perPost * posts;

  const submit = async () => {
    const nicheMissing = choice.niches === null;
    setNicheError(nicheMissing ? "Choose who it is for, or General." : "");
    const errs = {
      title: checkOfferTitle(title) || undefined,
      description: checkOfferDescription(description) || undefined,
      service: service ? undefined : "Choose a service.",
    };
    setErrors(errs);
    if (nicheMissing) setFormError("Choose who it is for, or General.");
    if (nicheMissing && !(errs.title || errs.description || errs.service)) return;
    if (errs.title || errs.description || errs.service) {
      missing.goTo(errs.title ? "title" : errs.description ? "description" : "service");
      return;
    }
    setSaving(true);
    setFormError("");
    const r = await createAmbassador({
      title: title.trim(), description: description.trim(), service, city: "", radius_km: reach, niches: choice.niches ?? [], months, posts, slots,
      min_views: lumens * VIEWS_PER_LUMEN, price_ghs_per_post: perPost, exclusive,
    });
    if (r.ok && file && r.id) await attachFile(userId, { ambassadorId: r.id }, file);
    setSaving(false);
    if (!r.ok) return setFormError(r.message);
    onPosted();
  };

  return (
    <>
      <FormHeader title="Ambassador deal" onBack={onCancel} />
      <FormPanel onLayout={missing.onPanelLayout}>
        <AddBox userId={userId} file={file} onChange={setFile} />
        <Hint>A long deal with Novas who post for you again and again. You choose who.</Hint>
        <View {...missing.mark("title")}><TextField label="Title" value={title} onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }} error={errors.title} placeholder="e.g. Our brand voice on TikTok" maxLength={60} /></View>
        <View {...missing.mark("description")}><TextField label="What should they know? (optional)" value={description} onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }} error={errors.description} multiline maxLength={500} /></View>

        <View {...missing.mark("service")} style={styles.sec}>
          <Heading>Which service?</Heading>
          <ServiceGrid ids={AMBASSADOR_SERVICES} selected={service ? [service] : []} onToggle={(id) => { setService(id); setErrors((e) => ({ ...e, service: undefined })); }} />
          {!!errors.service && <Text style={styles.error}>{errors.service}</Text>}
        </View>

        <Heading>For how long</Heading>
        <View style={styles.chips}>{AMBASSADOR_MONTHS.map((m) => <Chip key={m} label={monthsLabel(m)} selected={months === m} onPress={() => setMonths(m)} />)}</View>

        <Heading>Posts a month</Heading>
        <View style={styles.chips}>{AMBASSADOR_POSTS_PER_MONTH.map((n) => <Chip key={n} label={`${n} posts`} selected={perMonth === n} onPress={() => setPerMonth(n)} />)}</View>

        <Heading>Reach per post</Heading>
        <LumenTiles values={AMBASSADOR_LUMENS} selected={lumens} onPick={setLumens} />

        <Heading>How many Novas</Heading>
        <View style={styles.chips}>{AMBASSADOR_SLOTS.map((n) => <Chip key={n} label={n === 1 ? "1 Nova" : `${n} Novas`} selected={slots === n} onPress={() => setSlots(n)} />)}</View>

        <Heading>Competitors</Heading>
        <View style={styles.chips}>
          <Chip label="Anything goes" selected={!exclusive} onPress={() => setExclusive(false)} />
          <Chip label="No competitors" selected={exclusive} onPress={() => setExclusive(true)} />
        </View>

        <NichePicker value={choice.niches} onChange={(v) => { choice.setNiches(v); setNicheError(""); }} error={nicheError} />
        <ReachPicker value={reach} onChange={setReach} />

        {!!service && (
          <View style={styles.summary}>
            <Text style={styles.price}>GHS {perNova.toLocaleString("en-GH")} per Nova</Text>
            <Text style={styles.line}>{posts} posts over {monthsLabel(months)}, GHS {perPost.toLocaleString("en-GH")} each</Text>
            {slots > 1 && <Text style={styles.line}>Up to GHS {(perNova * slots).toLocaleString("en-GH")} for {slots} Novas</Text>}
            <Hint>Nothing is charged until a Nova accepts.</Hint>
          </View>
        )}

        <FormMessage message={formError} />
        <Button title="Post ambassador deal" onPress={submit} loading={saving} />
      </FormPanel>
    </>
  );
}

const styles = StyleSheet.create({
  sec: { gap: spacing.sm + 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  error: { ...typography.caption, color: colors.danger },
  summary: { gap: 4, backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: spacing.md },
  price: { fontSize: 28, fontWeight: "800", color: gold },
  line: { ...typography.body, color: colors.text },
});
