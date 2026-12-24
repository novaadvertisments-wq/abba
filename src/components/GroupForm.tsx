import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { AddBox, PickedFile } from "@/components/AddBox";
import { FormHeader, FormPanel, Heading, Hint, LumenTiles, ServiceGrid, useScrollToMissing } from "@/components/FormKit";
import { attachFile } from "@/lib/attachments";
import { Chip } from "@/components/Chip";
import { ChoiceCard } from "@/components/ChoiceCard";
import { FormMessage } from "@/components/FormMessage";
import { TextField } from "@/components/TextField";
import { GroupDraft, createGroup } from "@/lib/groups";
import { GROUP_TEMPLATES } from "@/lib/templates";
import { PLATFORMS } from "@/lib/novaProfile";
import { ReachPicker } from "@/components/ReachPicker";
import { NichePicker } from "@/components/NichePicker";
import { FavsFirstToggle } from "@/components/FavsFirstToggle";
import { setDealFavsFirst } from "@/lib/favourites";
import { useNicheChoice } from "@/lib/niches";
import {
  DURATION_OPTIONS,
  GROUP_JOIN_OPTIONS,
  GROUP_LUMEN_OPTIONS,
  GROUP_SIZE_OPTIONS,
  VIEWS_PER_LUMEN,
  durationLabel,
  groupMaxCost,
  groupRate,
} from "@/lib/pricing";
import { checkOfferDescription, checkOfferTitle, shortNumber } from "@/lib/validation";
import { colors, gold, spacing, textOnArt, typography } from "@/theme";

type Props = {
  userId: string;
  profileCity: string;
  initial?: GroupDraft | null;
  onPosted: () => void;
  onCancel: () => void;
};

// The form for a group campaign: one budget, many Novas.
export function GroupForm({ userId, profileCity, initial, onPosted, onCancel }: Props) {
  const i = initial ?? {};
  const startCity = i.city ?? profileCity;
  const [title, setTitle] = useState(i.title ?? "");
  const [description, setDescription] = useState(i.description ?? "");
  const [platform, setPlatform] = useState(i.platform ?? "");
  const [lumens, setLumens] = useState(i.target_lumens ?? 10);
  const [lumenText, setLumenText] = useState(String(i.target_lumens ?? 10));
  const [maxNovas, setMaxNovas] = useState(i.max_novas ?? 10);
  const [joinDays, setJoinDays] = useState(i.join_days ?? 7);
  const [duration, setDuration] = useState(i.duration_days ?? 1);
  const [ifFewer, setIfFewer] = useState<"run" | "cancel">(i.if_fewer ?? "run");
  const [reach, setReach] = useState<number | null>(null); // null = all of Ghana, else km around my verified place
  const [errors, setErrors] = useState<{ title?: string; description?: string; platform?: string; city?: string; lumens?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<PickedFile | null>(null);
  const choice = useNicheChoice();
  const [favsFirst, setFavsFirst] = useState(true);

  const pickLumens = (n: number) => {
    setLumens(n);
    setLumenText(String(n));
    setErrors((e) => ({ ...e, lumens: undefined }));
  };
  const typeLumens = (t: string) => {
    const clean = t.replace(/[^0-9]/g, "").slice(0, 7);
    setLumenText(clean);
    setLumens(Number(clean) || 0);
    setErrors((e) => ({ ...e, lumens: undefined }));
  };
  const useTemplate = (d: GroupDraft) => {
    if (d.title !== undefined) setTitle(d.title);
    if (d.description !== undefined) setDescription(d.description);
    if (d.target_lumens !== undefined) pickLumens(d.target_lumens);
    if (d.join_days !== undefined) setJoinDays(d.join_days);
    if (d.duration_days !== undefined) setDuration(d.duration_days);
    setErrors({});
  };

  const missing = useScrollToMissing();
  const rate = groupRate(duration, platform);
  const maxCost = groupMaxCost(lumens, duration, platform);

  const onPost = async () => {
    const next = {
      title: checkOfferTitle(title),
      description: checkOfferDescription(description),
      platform: platform ? "" : "Choose a platform",
      city: "",
      lumens: lumens < 1 ? "Choose at least 1 lumen" : "",
    };
    setErrors(next);
    setFormError("");
    if (next.title || next.description || next.platform || next.city || next.lumens) {
      missing.goTo(next.title ? "title" : next.description ? "description" : next.platform ? "platform" : next.lumens ? "lumens" : "city");
      return;
    }

    setSaving(true);
    const r = await createGroup(userId, {
      title: title.trim(),
      description: description.trim(),
      target_lumens: lumens,
      max_novas: maxNovas,
      platform,
      city: "",
      radius_km: reach,
      niches: choice.niches ?? [],
      min_views: 0,
      join_days: joinDays,
      duration_days: duration,
      if_fewer: ifFewer,
    });
    if (!r.ok) {
      setSaving(false);
      setFormError(r.message);
      return;
    }
    if (file && r.id) {
      await attachFile(userId, { groupId: r.id }, file);
    }
    await setDealFavsFirst("group", r.id, favsFirst);
    setSaving(false);
    onPosted();
  };

  const groupIds = PLATFORMS.filter((p) => p.groupOk).map((p) => p.id);
  return (
    <>
      <FormHeader title="New group campaign" onBack={onCancel} />
      <FormPanel onLayout={missing.onPanelLayout}>
        <AddBox userId={userId} file={file} onChange={setFile} />
        <Heading>Start from a template</Heading>
        <View style={styles.chips}>
          {GROUP_TEMPLATES.map((t) => (
            <Chip key={t.id} label={t.label} selected={false} onPress={() => useTemplate(t.draft)} />
          ))}
        </View>
        <Hint>Choose the reach you want. The price is fixed by ABBA.</Hint>
        <View {...missing.mark("title")}>
        <TextField
          label="Campaign title"
          value={title}
          onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }}
          error={errors.title}
          placeholder="e.g. Launch party this Saturday"
          maxLength={60}
        />
        </View>
        <TextField
          label="Details (optional)"
          value={description}
          onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }}
          error={errors.description}
          placeholder="What should every Nova post? Any dates or links?"
          multiline
          maxLength={280}
          style={styles.multiline}
        />

        <View {...missing.mark("platform")} style={styles.sec}>
          <Heading>Which platform?</Heading>
          <ServiceGrid ids={groupIds} selected={platform ? [platform] : []} onToggle={(id) => { setPlatform(id); setErrors((e) => ({ ...e, platform: undefined })); }} />
          {!!errors.platform && <Text style={styles.error}>{errors.platform}</Text>}
        </View>

        <Heading>How many Novas, at most?</Heading>
        <View style={styles.chips}>
          {GROUP_SIZE_OPTIONS.map((n) => (
            <Chip key={n} label={`${n} Novas`} selected={maxNovas === n} onPress={() => setMaxNovas(n)} />
          ))}
        </View>

        <View {...missing.mark("lumens")} style={styles.sec}>
        <Heading>Total reach</Heading>
        <LumenTiles values={GROUP_LUMEN_OPTIONS} selected={GROUP_LUMEN_OPTIONS.includes(lumens) ? lumens : null} onPick={pickLumens} />
        <TextField label="Or type your own (in lumens, 1 = 1,000 views)" value={lumenText} onChangeText={typeLumens} error={errors.lumens} keyboardType="number-pad" placeholder="e.g. 250" />
        </View>
        <View style={styles.summary}>
          <Text style={styles.price}>Up to GHS {maxCost.toLocaleString("en-GH")}</Text>
          <Hint>Delivery guarantee: once payments go live, if the verified reach falls short, the difference is refunded or credited to you.</Hint>
        </View>

        <Heading>How long can Novas join?</Heading>
        <View style={styles.chips}>
          {GROUP_JOIN_OPTIONS.map((d) => (
            <Chip key={d} label={`${d} days`} selected={joinDays === d} onPress={() => setJoinDays(d)} />
          ))}
        </View>

        <Heading>How long should the advert stay up?</Heading>
        <View style={styles.chips}>
          {DURATION_OPTIONS.map((d) => (
            <Chip key={d} label={durationLabel(d)} selected={duration === d} onPress={() => setDuration(d)} />
          ))}
        </View>

        <Heading>If the reach is not fully met</Heading>
        <ChoiceCard title="Run with the reach we got" description="The campaign goes ahead and you pay only for that reach" icon="play-circle-outline" selected={ifFewer === "run"} onPress={() => setIfFewer("run")} />
        <ChoiceCard title="Cancel it" description="Nothing is charged and the campaign ends" icon="close-circle-outline" selected={ifFewer === "cancel"} onPress={() => setIfFewer("cancel")} />

        <NichePicker priority value={choice.niches} onChange={(v) => choice.setNiches(v)} />
        <FavsFirstToggle value={favsFirst} onChange={setFavsFirst} />
        <ReachPicker value={reach} onChange={setReach} />

        <FormMessage message={formError} />
        <Button title="Post group campaign" loading={saving} onPress={onPost} />
      </FormPanel>
    </>
  );
}

const styles = StyleSheet.create({
  sec: { gap: spacing.sm + 4 },
  title: { ...textOnArt, ...typography.title, color: colors.text, marginTop: spacing.md },
  heading: { ...textOnArt, ...typography.heading, color: colors.text },
  hint: { ...textOnArt, ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  meta: { ...typography.caption, color: colors.textMuted },
  price: { ...typography.title, color: gold },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  error: { ...typography.caption, color: colors.danger },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  summary: { gap: spacing.xs, backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: spacing.md },
});
