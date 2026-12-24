import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { LiveSummary } from "@/components/OfferLive";
import { AddBox, PickedFile } from "@/components/AddBox";
import { useAuth } from "@/lib/auth";
import { attachFile } from "@/lib/attachments";
import { FormHeader, FormPanel, Heading, Hint, LumenTiles, ServiceGrid, useScrollToMissing } from "@/components/FormKit";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import { BUNDLE_SERVICES, BUNDLE_VIEW_OPTIONS, bundlePriceGhs, createBundle, splitViews, viewsText } from "@/lib/bundles";
import { platformLabel } from "@/lib/novaProfile";
import { NichePicker } from "@/components/NichePicker";
import { FavsFirstToggle } from "@/components/FavsFirstToggle";
import { setDealFavsFirst } from "@/lib/favourites";
import { ReachPicker } from "@/components/ReachPicker";
import { useNicheChoice } from "@/lib/niches";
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
  const choice = useNicheChoice();
  const [favsFirst, setFavsFirst] = useState(true);
  const [reach, setReach] = useState<number | null>(null); // null = all of Ghana, else km around my verified place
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

  const missing = useScrollToMissing();
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const [file, setFile] = useState<PickedFile | null>(null);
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
    if (errs.title || errs.description || errs.services) {
      missing.goTo(errs.title ? "title" : errs.description ? "description" : "services");
      return;
    }
    setSaving(true);
    setFormError("");
    const r = await createBundle({
      title: title.trim(), description: description.trim(), total_views: total, main, services,
      city: "", radius_km: reach, niches: choice.niches ?? [], duration_days: duration, post_within_days: postWithin,
    });
    if (r.ok && file && r.id) await attachFile(userId, { bundleId: r.id }, file);
    if (r.ok) await setDealFavsFirst("bundle", r.id, favsFirst);
    setSaving(false);
    if (!r.ok) return setFormError(r.message);
    onPosted({ serviceId: main, bundle: true, title: title.trim(), sub: `Bundle · ${viewsText(total)} views`, price: `GHS ${price.toLocaleString("en-GH")}` });
  };

  return (
    <>
      <FormHeader title="Bundle deal" onBack={onCancel} />
      <FormPanel onLayout={missing.onPanelLayout}>
        <AddBox userId={userId} file={file} onChange={setFile} />
        <Hint>Pick the views and where. One price for all.</Hint>
        <View {...missing.mark("title")}><TextField label="Title" value={title} onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }} error={errors.title} placeholder="e.g. Launch week for our jollof combo" maxLength={60} /></View>
        <View {...missing.mark("description")}><TextField label="What should Novas know? (optional)" value={description} onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }} error={errors.description} multiline maxLength={500} /></View>

        <Heading>How many views?</Heading>
        <LumenTiles values={BUNDLE_VIEW_OPTIONS.map((v) => v / 1000)} selected={total / 1000} onPick={(n) => setTotal(n * 1000)} />

        <View {...missing.mark("services")} style={styles.sec}>
          <Heading>Where? (pick 2 to 4)</Heading>
          <ServiceGrid ids={BUNDLE_SERVICES} selected={services} onToggle={toggle} main={main} />
          {!!errors.services && <Text style={styles.error}>{errors.services}</Text>}
        </View>

        {services.length >= 2 && (
          <>
            <Heading>Main one</Heading>
            <View style={styles.chips}>
              {services.map((id) => <Chip key={id} label={platformLabel(id)} selected={main === id} onPress={() => setMain(id)} />)}
            </View>
          </>
        )}

        {ready && (
          <View style={styles.summary}>
            <Text style={styles.price}>GHS {price.toLocaleString("en-GH")}</Text>
            <View style={styles.chips}>
              {split.map((s) => (
                <View key={s.service} style={styles.splitChip}><Text style={styles.splitText}>{platformLabel(s.service)} {viewsText(s.views)}{s.isMain ? " ★" : ""}</Text></View>
              ))}
            </View>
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
        <NichePicker priority value={choice.niches} onChange={(v) => choice.setNiches(v)} />
        <FavsFirstToggle value={favsFirst} onChange={setFavsFirst} />
        <ReachPicker value={reach} onChange={setReach} />

        <FormMessage message={formError} />
        <Button title="Post bundle" onPress={submit} loading={saving} />
      </FormPanel>
    </>
  );
}

const styles = StyleSheet.create({
  sec: { gap: spacing.sm + 4 },
  splitChip: { borderRadius: 12, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 5 },
  splitText: { ...typography.caption, color: colors.text, fontWeight: "600" },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.caption, color: "#FF8A8A" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  price: { fontSize: 34, fontWeight: "800", color: gold },
  line: { ...typography.body, color: colors.text },
  summary: { gap: 4, backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: spacing.md },
});
