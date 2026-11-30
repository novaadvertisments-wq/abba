import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { LiveSummary } from "@/components/OfferLive";
import { FormHeader, FormPanel, Heading, Hint, LumenTiles, ServiceGrid } from "@/components/FormKit";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import { BUNDLE_SERVICES, BUNDLE_VIEW_OPTIONS, bundlePriceGhs, createBundle, splitViews, viewsText } from "@/lib/bundles";
import { CITIES, platformLabel } from "@/lib/novaProfile";
import { DURATION_OPTIONS, POST_WITHIN_OPTIONS, durationLabel } from "@/lib/pricing";
import { checkOfferDescription, checkOfferTitle } from "@/lib/validation";
import { colors, gold, spacing, typography } from "@/theme";

type Props = { profileCity: string; onPosted: (summary: LiveSummary) => void; onCancel: () => void };

// A bundle deal: choose a reach and a main service. We share the reach across the services you pick.
export function BundleForm({ profileCity, onPosted, onCancel }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState(20000);
  const [services, setServices] = useState<string[]>([]);
  const [main, setMain] = useState("");
  const [city, setCity] = useState(profileCity && CITIES.includes(profileCity) ? profileCity : "");
  const [duration, setDuration] = useState(1);
  const [postWithin, setPostWithin] = useState(7);
  const [errors, setErrors] = useState<{ title?: string; description?: string; services?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) => {
    setErrors((e) => ({ ...e, services: undefined }));
    setServices((cur) => {
      const next = cur.includes(id) ? cur.filter((s) => s !== id) : cur.length >= 4 ? cur : [...cur, id];
      if (!next.includes(main)) setMain(next[0] ?? "");
      else if (!main) setMain(next[0] ?? "");
      return next;
    });
  };

  const ready = services.length >= 2 && !!main && services.includes(main);
  const split = ready ? splitViews(total, main, services) : [];
  const price = ready ? bundlePriceGhs(total, main, services) : 0;

  const submit = async () => {
    const errs = {
      title: checkOfferTitle(title) || undefined,
      description: checkOfferDescription(description) || undefined,
      services: ready ? undefined : "Choose 2 to 4 services.",
    };
    setErrors(errs);
    if (errs.title || errs.description || errs.services) return;
    setSaving(true);
    setFormError("");
    const r = await createBundle({
      title: title.trim(), description: description.trim(), total_views: total, main, services,
      city: city === "Other" ? "" : city, duration_days: duration, post_within_days: postWithin,
    });
    setSaving(false);
    if (!r.ok) return setFormError(r.message);
    onPosted({ serviceId: main, bundle: true, title: title.trim(), sub: `Bundle · ${viewsText(total)} views`, price: `GHS ${price.toLocaleString("en-GH")}` });
  };

  return (
    <>
      <FormHeader title="Bundle deal" onBack={onCancel} />
      <FormPanel>
        <Hint>Pick how many views you want and where. We share them across your services and you pay one price.</Hint>
        <TextField label="Title" value={title} onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }} error={errors.title} placeholder="e.g. Launch week for our jollof combo" maxLength={60} />
        <TextField label="What should be advertised? (optional)" value={description} onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }} error={errors.description} multiline maxLength={500} />

        <Heading>How many views?</Heading>
        <LumenTiles values={BUNDLE_VIEW_OPTIONS.map((v) => v / 1000)} selected={total / 1000} onPick={(n) => setTotal(n * 1000)} />

        <Heading>Where? (2 to 4)</Heading>
        <ServiceGrid ids={BUNDLE_SERVICES} selected={services} onToggle={toggle} main={main} />
        {!!errors.services && <Text style={styles.error}>{errors.services}</Text>}

        {services.length >= 2 && (
          <>
            <Heading>Which one matters most?</Heading>
            <Hint>It gets the biggest share of your views.</Hint>
            <View style={styles.chips}>
              {services.map((id) => <Chip key={id} label={platformLabel(id)} selected={main === id} onPress={() => setMain(id)} />)}
            </View>
          </>
        )}

        {ready && (
          <View style={styles.summary}>
            <Text style={styles.price}>GHS {price.toLocaleString("en-GH")}</Text>
            {split.map((s) => (
              <Text key={s.service} style={styles.line}>{platformLabel(s.service)}: about {viewsText(s.views)} views{s.isMain ? " (main)" : ""}</Text>
            ))}
          </View>
        )}

        <Heading>When should it go up?</Heading>
        <View style={styles.chips}>
          {POST_WITHIN_OPTIONS.map((d) => <Chip key={d} label={`Within ${d} days`} selected={postWithin === d} onPress={() => setPostWithin(d)} />)}
        </View>
        <Heading>How long should it stay up?</Heading>
        <View style={styles.chips}>
          {DURATION_OPTIONS.map((d) => <Chip key={d} label={durationLabel(d)} selected={duration === d} onPress={() => setDuration(d)} />)}
        </View>
        <Heading>Which city? (optional)</Heading>
        <View style={styles.chips}>
          {CITIES.filter((c) => c !== "Other").map((c) => <Chip key={c} label={c} selected={city === c} onPress={() => setCity(city === c ? "" : c)} />)}
        </View>

        <FormMessage message={formError} />
        <Button title="Post bundle" onPress={submit} loading={saving} />
      </FormPanel>
    </>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.caption, color: "#FF8A8A" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  price: { fontSize: 34, fontWeight: "800", color: gold },
  line: { ...typography.body, color: colors.text },
  summary: { gap: 4, backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: spacing.md },
});
