import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { TermsGate } from "@/components/TermsGate";
import { Chip } from "@/components/Chip";
import { ChoiceCard } from "@/components/ChoiceCard";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { GroupDraft, takePendingDraft } from "@/lib/groups";
import { Invite, inviteNova, takePendingInvite, takePendingOffer } from "@/lib/offers";
import { GroupForm } from "@/components/GroupForm";
import { BundleForm } from "@/components/BundleForm";
import { BusinessBundles } from "@/components/BusinessBundles";
import { BusinessMoney } from "@/components/BusinessMoney";
import { AmbassadorForm } from "@/components/AmbassadorForm";
import { BusinessAmbassadors } from "@/components/BusinessAmbassadors";
import { AddBox, PickedFile } from "@/components/AddBox";
import { FormHeader, FormPanel, FormScrollContext, useScrollToMissing, Heading, Hint, LumenTiles, PriceAdjuster, ServiceGrid } from "@/components/FormKit";
import { LiveSummary, OfferLive } from "@/components/OfferLive";
import { attachFile } from "@/lib/attachments";
import { platformLabel } from "@/lib/novaProfile";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/lib/auth";
import { loadBusinessProfile } from "@/lib/businessProfile";
import { PLATFORMS, serviceKind } from "@/lib/novaProfile";
import { NichePicker } from "@/components/NichePicker";
import { ReachPicker } from "@/components/ReachPicker";
import { useNicheChoice } from "@/lib/niches";
import {
  LocationState,
  checkLocation,
  countMatchingNovas,
  createOffer,
} from "@/lib/offers";
import { LUMEN_OPTIONS, OfferKind, DURATION_OPTIONS, POST_WITHIN_OPTIONS, durationLabel, recommendPrice, viewsFor } from "@/lib/pricing";
import { checkBudget, checkOfferDescription, checkOfferTitle, parseBudget, shortNumber } from "@/lib/validation";
import { colors, gold, radius, spacing, textOnArt, typography } from "@/theme";

type Mode = "list" | "form" | "group" | "bundle" | "ambassador" | "searching";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function FindNovas() {
  const { profile } = useAuth();
  const userId = profile?.id ?? "";

  const router = useRouter();
  const missing = useScrollToMissing();
  const scrollRef = useRef<ScrollView>(null);
  const scrollCtx = useRef({ scrollTo: (y: number) => scrollRef.current?.scrollTo({ y, animated: true }) }).current;
  const [mode, setMode] = useState<Mode>("list");
  const [draft, setDraft] = useState<GroupDraft | null>(null);
  const modeRef = useRef<Mode>("list");
  modeRef.current = mode;
  const [profileComplete, setProfileComplete] = useState<boolean | null>(null);
  const [postWithin, setPostWithin] = useState(7);
  const [duration, setDuration] = useState(1);
  const [profileCity, setProfileCity] = useState("");

  // Form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [kind, setKind] = useState<OfferKind | "">("");
  const [lumens, setLumens] = useState<number | null>(null);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const choice = useNicheChoice();
  const [reach, setReach] = useState<number | null>(null); // null = all of Ghana, else km around my verified place
  const [errors, setErrors] = useState<{ kind?: string; lumens?: string; title?: string; description?: string; budget?: string; platforms?: string; city?: string }>({});
  const [formError, setFormError] = useState("");
  const [nicheError, setNicheError] = useState("");
  const [saving, setSaving] = useState(false);

  // Searching screen
  const [searching, setSearching] = useState(true);
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [locState, setLocState] = useState<LocationState>("granted");
  const [searchCity, setSearchCity] = useState("");
  const [searchKind, setSearchKind] = useState<OfferKind>("single");
  const [live, setLive] = useState<LiveSummary | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [file, setFile] = useState<PickedFile | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const p = await loadBusinessProfile(userId);
    if (p.ok) {
      setProfileCity(p.city);
      setProfileComplete(!!(p.business_name && p.category && p.city));
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Look again each time the tab is opened, to catch new answers from Novas.
  useFocusEffect(
    useCallback(() => {
      refresh();
      const d = takePendingDraft();
      if (d) {
        setDraft(d);
        setMode("group");
      }
      const old = takePendingOffer();
      setInvite(takePendingInvite());
      if (old) {
        // "Post again": the form opens filled in with the old offer.
        setTitle(old.title);
        setDescription(old.description);
        setBudget(String(old.budget_ghs));
        setKind("single");
        setPostWithin(old.post_within_days);
        setDuration(old.duration_days);
        setLumens(Math.max(1, Math.round(old.target_views / 1000)));
        setPlatforms(old.platforms.slice(0, 1));
        setReach(old.city ? 15 : null);
        setErrors({});
        setFormError("");
        setMode("form");
      }
    }, [refresh]),
  );

  const openForm = () => {
    setInvite(null);
    setTitle("");
    setDescription("");
    setBudget("");
    setKind("single");
    setFile(null);
    setPostWithin(7);
    setDuration(1);
    setLumens(null);
    setPlatforms([]);
    setReach(null);
    choice.reset();
    setErrors({});
    setFormError("");
    setMode("form");
  };

  const recommended = lumens && kind ? recommendPrice(lumens, kind, platforms.length, duration, platforms) : 0;

  // Whenever the reach, type or platforms change, suggest a new price
  // (the business can still type its own).
  const suggest = (l: number | null, k: OfferKind | "", count: number, d: number = duration, svc: string[] = platforms) => {
    if (l && k) setBudget(String(recommendPrice(l, k, count, d, svc)));
  };

  const chooseKind = (k: OfferKind) => {
    setKind(k);
    const next = k === "single" ? platforms.slice(0, 1) : platforms;
    setPlatforms(next);
    setErrors((e) => ({ ...e, kind: undefined, platforms: undefined }));
    suggest(lumens, k, next.length, duration, next);
  };

  const chooseLumens = (l: number) => {
    setLumens(l);
    setErrors((e) => ({ ...e, lumens: undefined, budget: undefined }));
    suggest(l, kind, platforms.length);
  };

  const togglePlatform = (id: string) => {
    const next =
      kind === "single"
        ? [id]
        : platforms.includes(id)
        ? platforms.filter((x) => x !== id)
        : [...platforms, id];
    setPlatforms(next);
    setErrors((e) => ({ ...e, platforms: undefined }));
    suggest(lumens, kind, next.length, duration, next);
  };

  const onPost = async () => {
    const nicheMissing = choice.niches === null;
    setNicheError(nicheMissing ? "Choose who it is for, or General." : "");
    const next = {
      kind: "",
      lumens: lumens ? "" : "Choose how many views you want",
      title: checkOfferTitle(title),
      description: checkOfferDescription(description),
      budget: checkBudget(budget),
      platforms:
        kind === "multi" && platforms.length < 2
          ? "Choose at least two platforms, or switch to one platform"
          : platforms.length
          ? ""
          : "Choose a platform",
      city: "",
    };
    setErrors(next);
    setFormError("");
    if (nicheMissing) setFormError("Choose who it is for, or General.");
    if (nicheMissing && !(next.kind || next.lumens || next.title || next.description || next.budget || next.platforms || next.city)) return;
    if (next.kind || next.lumens || next.title || next.description || next.budget || next.platforms || next.city) {
      const first = next.title ? "title" : next.description ? "description" : next.platforms ? "platforms" : next.lumens ? "lumens" : next.budget ? "budget" : "city";
      missing.goTo(first);
      return;
    }

    setSaving(true);
    const result = await createOffer(userId, {
      title: title.trim(),
      description: description.trim(),
      budget_ghs: parseBudget(budget) as number,
      platforms,
      city: "",
      radius_km: reach,
      niches: choice.niches ?? [],
      target_views: viewsFor(lumens as number),
      recommended_ghs: recommended,
      kind: kind as OfferKind,
      post_within_days: postWithin,
      duration_days: duration,
    });
    if (!result.ok) {
      setSaving(false);
      setFormError(result.message);
      return;
    }
    if (file && result.id) {
      const b = await attachFile(userId, { offerId: result.id }, file);
      if (!b.ok) setFormError("Your offer is posted, but the file could not be attached. You can add it from your Offers tab.");
    }
    if (invite && result.id) {
      const inv = await inviteNova(result.id, invite.novaId);
      if (!inv.ok) setFormError(`Your offer is posted, but ${invite.name} could not be invited: ${inv.message}`);
    }
    setSaving(false);
    setLive({ serviceId: platforms[0], title: title.trim(), sub: `${platformLabel(platforms[0])} · ${shortNumber(viewsFor(lumens as number))} views`, price: `GHS ${(parseBudget(budget) as number).toLocaleString("en-GH")}` });
    setFile(null);
    setSearchCity(reach !== null ? `${reach} km around you` : "");
    setSearchKind(kind as OfferKind);
    setSearching(true);
    setMatchCount(null);
    setMode("searching");
    checkLocation().then(setLocState).catch(() => {});
    refresh();
  };

  if (mode === "searching" && live) {
    return (
      <View style={styles.flex}>
        <OfferLive
          summary={live}
          where={searchCity || "Ghana"}
          onEdit={() => { setMode("list"); router.push("/business/requests"); }}
          onDone={() => setMode("list")}
        />
      </View>
    );
  }

  return (
    <GraffitiBackground variant="home" strength={1}>
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          <FormScrollContext.Provider value={scrollCtx}>
          <TermsGate />
            {mode === "ambassador" ? (
              <AmbassadorForm profileCity={profileCity} onCancel={() => setMode("list")} onPosted={() => setMode("list")} />
            ) : mode === "bundle" ? (
              <BundleForm profileCity={profileCity} onCancel={() => setMode("list")} onPosted={(b) => { setLive(b); setSearchCity(""); setMode("searching"); }} />
            ) : mode === "group" ? (
              <GroupForm
                key={draft ? JSON.stringify(draft) : "new"}
                initial={draft}
                userId={userId}
                profileCity={profileCity}
                onCancel={() => { setDraft(null); setMode("list"); }}
                onPosted={() => {
                  setDraft(null);
                  setMode("list");
                  router.push("/business/campaigns");
                }}
              />
            ) : mode === "form" ? (
              <>
                <FormHeader title="New offer" onBack={() => setMode("list")} />
                <FormPanel onLayout={missing.onPanelLayout}>
                  {!!invite && <Hint>{invite.name} will be asked first. Other Novas can still see it if they do not answer.</Hint>}
                  <Hint>Say what you want advertised and how many people you want to reach. We suggest a price and you can change it.</Hint>
                  <AddBox userId={userId} file={file} onChange={setFile} />
                  <View {...missing.mark("title")}>
                  <TextField
                    label="Offer title"
                    value={title}
                    onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }}
                    error={errors.title}
                    placeholder="e.g. Promote our new jollof combo"
                    maxLength={60}
                  />
                  </View>
                  <TextField
                    label="Details (optional)"
                    value={description}
                    onChangeText={(t) => { setDescription(t); setErrors((e) => ({ ...e, description: undefined })); }}
                    error={errors.description}
                    placeholder={platforms.some((id) => serviceKind(id) === "demo") ? "What should the Nova show or try? Where and when can they meet you?" : "What should the Nova post? Any dates or links?"}
                    multiline
                    maxLength={280}
                    style={styles.multiline}
                  />
                  <View {...missing.mark("platforms")} style={styles.sectionGap}>
                  <Heading>Which platform?</Heading>
                  <ServiceGrid ids={PLATFORMS.map((p) => p.id)} selected={platforms} onToggle={togglePlatform} />
                  {!!errors.platforms && <Text style={styles.error}>{errors.platforms}</Text>}
                  </View>
                  {platforms.some((id) => serviceKind(id) === "demo") && (
                    <Hint>
                      A demonstrative ad is made by the Nova about your product, for example trying it on camera. Say in the details what to show and whether they should meet you. You only pay for the ad itself, not transport or delivery.
                    </Hint>
                  )}

                  <View {...missing.mark("lumens")} style={styles.sectionGap}>
                  <Heading>How much reach do you want?</Heading>
                  <LumenTiles values={LUMEN_OPTIONS} selected={lumens} onPick={chooseLumens} />
                  {!!errors.lumens && <Text style={styles.error}>{errors.lumens}</Text>}
                  </View>

                  {!!lumens && platforms.length > 0 && (
                    <>
                      <PriceAdjuster
                        price={parseBudget(budget) ?? recommended}
                        recommended={recommended}
                        top={`Recommended for about ${shortNumber(viewsFor(lumens))} views`}
                        onChange={(n) => { setBudget(String(n)); setErrors((e) => ({ ...e, budget: undefined })); }}
                        hint="You can offer less or more. Novas can accept or send back their own price."
                      />
                      {!!errors.budget && <Text style={styles.error}>{errors.budget}</Text>}
                      {recommended > 0 && (parseBudget(budget) ?? recommended) < recommended * 0.6 && (
                        <Hint>That is well below the recommended price, so fewer Novas may accept.</Hint>
                      )}
                    </>
                  )}

                  <Heading>When should it go up?</Heading>
                  <Hint>This is a one-time post. Choose how soon it must be posted after you agree on the price.</Hint>
                  <View style={styles.chips}>
                    {POST_WITHIN_OPTIONS.map((d) => (
                      <Chip key={d} label={`Within ${d} days`} selected={postWithin === d} onPress={() => setPostWithin(d)} />
                    ))}
                  </View>
                  <Heading>How long should it stay up?</Heading>
                  <Hint>Stories disappear after 24 hours, so for a story the Nova will re-post or pin it.</Hint>
                  <View style={styles.chips}>
                    {DURATION_OPTIONS.map((d) => (
                      <Chip
                        key={d}
                        label={durationLabel(d)}
                        selected={duration === d}
                        onPress={() => {
                          setDuration(d);
                          suggest(lumens, kind, platforms.length, d);
                        }}
                      />
                    ))}
                  </View>

                  <NichePicker value={choice.niches} onChange={(v) => { choice.setNiches(v); setNicheError(""); }} error={nicheError} />
                  <ReachPicker value={reach} onChange={setReach} />
                  <FormMessage message={formError} />
                  <Button title="Post offer" loading={saving} onPress={onPost} />
                </FormPanel>
              </>
            ) : (
              <>
                <Text style={styles.title}>Post</Text>
                <Text style={styles.hint}>
                  Choose what to post. Novas who match can accept or counter an offer, or join a group campaign.
                </Text>
                {profileComplete === false ? (
                  <Card style={styles.recommend}>
                    <Text style={styles.heading}>Finish your business profile first</Text>
                    <Text style={styles.hint}>
                      Novas need to see who is asking. Add your business name, category and location on your Profile.
                    </Text>
                    <Button title="Go to my profile" onPress={() => router.push("/business/profile")} />
                  </Card>
                ) : (
                  <>
                    <ChoiceCard
                      title="Single offer"
                      description="Name your price. Matching Novas accept it or counter"
                      icon="pricetag-outline"
                      selected={false}
                      onPress={openForm}
                    />
                    <ChoiceCard
                      title="Group campaign"
                      description="One budget shared by many Novas, by their views"
                      icon="people-outline"
                      selected={false}
                      onPress={() => setMode("group")}
                    />
                    <ChoiceCard
                      title="Bundle deal"
                      description="Pick your reach and where. We fill it for you"
                      icon="layers-outline"
                      selected={false}
                      onPress={() => setMode("bundle")}
                    />
                    <ChoiceCard
                      title="Ambassador deal"
                      description="A long deal with Novas who post for you for months"
                      icon="ribbon-outline"
                      selected={false}
                      onPress={() => setMode("ambassador")}
                    />
                  </>
                )}

                {profileComplete !== false && <BusinessMoney only="bundle" />}
                {profileComplete !== false && <BusinessMoney only="ambassador" />}
                <Text style={styles.hint}>
                  After you post, find your offers and the Novas who answered on the Offers tab, and your group campaigns on the Campaigns tab.
                </Text>
              </>
            )}
          </FormScrollContext.Provider>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

const styles = StyleSheet.create({
  sectionGap: { gap: spacing.sm + 4 },
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: FLOAT_BAR_SPACE },
  title: { ...textOnArt, ...typography.title, color: colors.text, marginTop: spacing.md },
  heading: { ...textOnArt, ...typography.heading, color: colors.text },
  hint: { ...textOnArt, ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  body: { ...typography.body, color: colors.textMuted },
  gap: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  error: { ...typography.caption, color: colors.danger },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  searching: { gap: spacing.lg, alignItems: "stretch" },
  centerText: { ...textOnArt, ...typography.body, color: colors.text, textAlign: "center" },
  big: { ...textOnArt, ...typography.heading, color: colors.text, textAlign: "center" },
  recommend: { gap: spacing.xs, backgroundColor: colors.surfaceRaised },
  recoPrice: { ...typography.title, color: gold },
  offer: { gap: spacing.xs },
  offerTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  offerTitle: { ...typography.label, color: colors.text },
  price: { ...typography.heading, color: gold },
  meta: { ...typography.caption, color: colors.textMuted },
  offerBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
  status: { ...typography.caption, color: colors.textMuted },
  closeLink: { ...typography.label, color: colors.textMuted, textDecorationLine: "underline" },
});
