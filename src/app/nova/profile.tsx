import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { DeleteAccount } from "@/components/DeleteAccount";
import { isAdmin } from "@/lib/admin";
import { isReviewer } from "@/lib/verification";
import { loadMyScore } from "@/lib/score";
import { Card } from "@/components/Card";
import { Checkbox } from "@/components/Checkbox";
import { Chip } from "@/components/Chip";
import { AboutAbba } from "@/components/AboutAbba";
import { Collapsible, RowValue } from "@/components/Collapsible";
import { ServiceTile } from "@/components/ServiceTile";
import { ProfileShell } from "@/components/ProfileShell";
import { findMyPlace, matchCity } from "@/lib/gps";
import { FormMessage } from "@/components/FormMessage";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/lib/auth";
import { logOut } from "@/lib/authActions";
import {
  CITIES,
  NovaAccount,
  PLATFORMS,
  Platform,
  addAccount,
  loadNovaProfile,
  platformLabel,
  serviceKind,
  removeAccount,
  saveLocation,
  saveMultiPlatform,
  setAccountMulti,
  updateAccount,
} from "@/lib/novaProfile";
import {
  checkFollowers,
  checkHandle,
  checkViews,
  cleanHandle,
  parseFollowers,
  shortNumber,
} from "@/lib/validation";
import { TierName, colors, spacing, tiers, typography } from "@/theme";

export default function NovaProfile() {
  const router = useRouter();
  const [reviewer, setReviewer] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [myTier, setMyTier] = useState<TierName>("spark");
  useEffect(() => {
    isReviewer().then(setReviewer);
    isAdmin().then(setAdmin);
    loadMyScore().then((s) => s && setMyTier(s.tier));
  }, []);
  const { profile, email } = useAuth();
  const userId = profile?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [accounts, setAccounts] = useState<NovaAccount[]>([]);

  // Location form
  const [cityPick, setCityPick] = useState(""); // one of CITIES, or ""
  const [otherCity, setOtherCity] = useState("");
  const [area, setArea] = useState("");
  const [savedLocation, setSavedLocation] = useState(false);
  const [multi, setMulti] = useState(false);
  const [multiError, setMultiError] = useState("");
  const [locError, setLocError] = useState("");
  const [locNotice, setLocNotice] = useState("");
  const [locSaving, setLocSaving] = useState(false);

  // Account form (adding a new one, or editing when editingId is set)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform | "">("");
  const [handle, setHandle] = useState("");
  const [followers, setFollowers] = useState("");
  const [views, setViews] = useState("");
  const [errors, setErrors] = useState<{ platform?: string; handle?: string; followers?: string; views?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const result = await loadNovaProfile(userId);
    if (!result.ok) {
      setLoadError(result.message);
      setLoading(false);
      return;
    }
    setLoadError("");
    setAccounts(result.accounts);
    const known = CITIES.slice(0, -1).includes(result.city);
    setCityPick(result.city ? (known ? result.city : "Other") : "");
    setOtherCity(result.city && !known ? result.city : "");
    setArea(result.area);
    setSavedLocation(!!result.city);
    setMulti(result.multiPlatform);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const chosenCity = cityPick === "Other" ? otherCity.trim() : cityPick;

  const onSaveLocation = async () => {
    setLocNotice("");
    if (!chosenCity) {
      setLocError(cityPick === "Other" ? "Type your city or town" : "Choose your city");
      return;
    }
    setLocError("");
    setLocSaving(true);
    const result = await saveLocation(userId, chosenCity, area.trim());
    setLocSaving(false);
    if (!result.ok) {
      setLocError(result.message);
      return;
    }
    setSavedLocation(true);
    setLocNotice("");
    setOpen(null);
  };

  const onToggleMulti = async () => {
    const next = !multi;
    setMulti(next);
    setMultiError("");
    const result = await saveMultiPlatform(userId, next);
    if (!result.ok) {
      setMulti(!next);
      setMultiError(result.message);
    }
  };

  const onTickAccount = async (a: NovaAccount) => {
    const next = !a.multi_ok;
    setAccounts((list) => list.map((x) => (x.id === a.id ? { ...x, multi_ok: next } : x)));
    setMultiError("");
    const result = await setAccountMulti(a.id, next);
    if (!result.ok) {
      setAccounts((list) => list.map((x) => (x.id === a.id ? { ...x, multi_ok: !next } : x)));
      setMultiError(result.message);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setPlatform("");
    setHandle("");
    setFollowers("");
    setViews("");
    setErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openEditForm = (a: NovaAccount) => {
    setEditingId(a.id);
    setPlatform(a.platform);
    setHandle(a.handle);
    setFollowers(String(a.followers));
    setViews(String(a.avg_views));
    setErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  const needsFollowers = PLATFORMS.find((p) => p.id === platform)?.kind !== "story";

  const onSaveAccount = async () => {
    const next = {
      platform: platform ? "" : "Choose a platform",
      handle: platform ? checkHandle(handle, platform) : "",
      followers: needsFollowers ? checkFollowers(followers) : "",
      views: checkViews(views),
    };
    setErrors(next);
    setFormError("");
    if (next.platform || next.handle || next.followers || next.views || !platform) return;

    const cleaned = platform === "whatsapp" ? handle.replace(/[\s-]/g, "") : cleanHandle(handle);
    // Story services do not ask for followers: keep what was saved before, or 0.
    const count = needsFollowers ? (parseFollowers(followers) as number) : Number(followers) || 0;
    const avgViews = parseFollowers(views) as number;

    setSaving(true);
    const result = editingId
      ? await updateAccount(editingId, cleaned, count, avgViews)
      : await addAccount(userId, platform, cleaned, count, avgViews);
    setSaving(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    closeForm();
    refresh();
  };

  const onRemove = async () => {
    if (!editingId) return;
    setSaving(true);
    const result = await removeAccount(editingId);
    setSaving(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    closeForm();
    refresh();
  };

  const totalViews = accounts.reduce((sum, a) => sum + a.avg_views, 0);
  const hasAccounts = accounts.length > 0;
  const complete = savedLocation && hasAccounts;
  const usedPlatforms = accounts.map((a) => a.platform);
  const platformMeta = PLATFORMS.find((p) => p.id === platform);

  const [open, setOpen] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    // The first time the page loads: open the location row only if it still needs filling in.
    if (!loading && !opened) {
      setOpened(true);
      if (!savedLocation) setOpen("location");
    }
  }, [loading, opened, savedLocation]);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));

  // Tapping a service: with an account it ticks it (one only when multi is off, then the row closes);
  // without an account it opens the account form for that service.
  const onPickService = async (id: Platform, acc?: NovaAccount) => {
    if (!acc) {
      setOpen("accounts");
      openAddForm();
      setPlatform(id);
      return;
    }
    if (!multi) {
      setAccounts((list) => list.map((x) => ({ ...x, multi_ok: x.id === acc.id })));
      setMultiError("");
      for (const x of accounts) if (x.multi_ok && x.id !== acc.id) await setAccountMulti(x.id, false);
      const r = await setAccountMulti(acc.id, true);
      if (!r.ok) setMultiError(r.message);
      setOpen(null);
      return;
    }
    onTickAccount(acc);
  };

  const [gpsBusy, setGpsBusy] = useState(false);
  const onGps = async () => {
    setGpsBusy(true);
    setLocError("");
    setLocNotice("");
    const r = await findMyPlace();
    setGpsBusy(false);
    if (!r.ok) {
      setLocError(r.message);
      return;
    }
    const match = matchCity(r.place.city, CITIES);
    if (match) {
      setCityPick(match);
      setOtherCity("");
    } else {
      setCityPick("Other");
      setOtherCity(r.place.city);
    }
    setArea(r.place.area);
    setLocNotice("Found you. Check it and press Save location.");
  };

  const locationText = savedLocation ? [chosenCity, area.trim()].filter(Boolean).join(" · ") : "Not set yet";
  const accountsText = hasAccounts
    ? `${accounts.length} account${accounts.length === 1 ? "" : "s"} · ${shortNumber(totalViews)} typical views`
    : "None yet";

  return (
    <ProfileShell
      userId={profile?.id ?? ""}
      name={profile?.full_name ?? ""}
      email={email ?? ""}
      ring={tiers[myTier].color}
      subtitle={`${tiers[myTier].label} Nova`}
    >
      {loading ? (
        <View style={styles.gap} accessibilityLabel="Loading your profile">
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
        </View>
      ) : loadError ? (
        <View style={styles.gap}>
          <FormMessage message={loadError} />
          <Button title="Try again" variant="secondary" onPress={() => { setLoading(true); refresh(); }} />
        </View>
      ) : (
        <>
          <Collapsible
            icon="location-outline"
            title="Where you are based"
            subtitle={locationText}
            summary={<RowValue value={savedLocation ? chosenCity : "Add your location"} sub={savedLocation ? area.trim() : undefined} />}
            needsAttention={!savedLocation}
            open={open === "location"}
            onToggle={() => toggle("location")}
          >
            <Button title={gpsBusy ? "Finding you..." : "Use my location"} variant="secondary" loading={gpsBusy} onPress={onGps} />
            <View style={styles.chips}>
              {CITIES.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  selected={cityPick === c}
                  onPress={() => {
                    setCityPick(c);
                    setLocError("");
                    setLocNotice("");
                  }}
                />
              ))}
            </View>
            {cityPick === "Other" && (
              <TextField
                label="Your city or town"
                value={otherCity}
                onChangeText={(t) => { setOtherCity(t); setLocNotice(""); }}
                placeholder="e.g. Ho"
              />
            )}
            <TextField
              label="Area or neighbourhood (optional)"
              value={area}
              onChangeText={(t) => { setArea(t); setLocNotice(""); }}
              placeholder="e.g. East Legon"
            />
            <FormMessage message={locError} />
            <FormMessage message={locNotice} tone="info" />
            <Button title="Save location" loading={locSaving} onPress={onSaveLocation} />
          </Collapsible>

          <Collapsible
            icon="options-outline"
            title="Which offers you want"
            summary={
              <View style={styles.tileRow}>
                {accounts.filter((x) => x.multi_ok).map((x) => (
                  <ServiceTile key={x.id} id={x.platform} size={36} label={platformLabel(x.platform)} />
                ))}
                <View style={styles.plusTile}><Ionicons name="add" size={18} color={colors.iconMuted} /></View>
              </View>
            }
            subtitle={accounts.filter((x) => x.multi_ok).map((x) => platformLabel(x.platform)).join(", ") || (multi ? "Several services" : "Choose a service")}
            open={open === "offers"}
            onToggle={() => toggle("offers")}
          >
            <Checkbox checked={multi} onToggle={onToggleMulti} label="Yes, I also accept bundle offers" />
            <Text style={styles.hint}>
              A bundle offer asks for the same advert on two or more of your services, for one price.
            </Text>
            <Text style={styles.hint}>
              {multi
                ? "Tick every service you want offers for, then press Done."
                : "Choose the service you want offers for."}
            </Text>
            <View style={styles.chips}>
              {PLATFORMS.map((pl) => {
                const acc = accounts.find((x) => x.platform === pl.id);
                return (
                  <Chip
                    key={pl.id}
                    label={pl.comingSoon ? `${pl.label} (soon)` : acc ? pl.label : `${pl.label} (add)`}
                    selected={!!acc?.multi_ok}
                    disabled={!!pl.comingSoon}
                    onPress={() => onPickService(pl.id, acc)}
                  />
                );
              })}
            </View>
            {accounts.length > 0 && accounts.filter((a) => a.multi_ok).length < (multi ? 2 : 1) && (
              <Text style={styles.hint}>{multi ? "Tick at least two services, or no bundle offers can reach you." : "Pick one service."}</Text>
            )}
            {multi ? <Button title="Done" onPress={() => setOpen(null)} /> : null}
            <FormMessage message={multiError} />
          </Collapsible>

          <Collapsible
            icon="logo-instagram"
            title="Your social accounts"
            subtitle={accountsText}
            summary={<RowValue value={hasAccounts ? shortNumber(totalViews) : "Add accounts"} sub={hasAccounts ? `${accounts.length} account${accounts.length === 1 ? "" : "s"}` : undefined} />}
            right={
              hasAccounts ? (
                <View style={styles.verifiedChip}>
                  <Ionicons name="shield-checkmark-outline" size={15} color={colors.textMuted} />
                  <Text style={styles.verifiedText}>{accounts.filter((x) => x.verified).length}</Text>
                </View>
              ) : null
            }
            needsAttention={!hasAccounts}
            open={open === "accounts"}
            onToggle={() => toggle("accounts")}
          >
            <Text style={styles.hint}>
              Add the accounts you advertise on. Your average views matter most, because that is
              what businesses pay for. Until ABBA checks them, accounts show as "Not verified yet".
            </Text>
            {accounts.map((a) => (
              <Card key={a.id} onPress={() => openEditForm(a)} style={styles.accountCard}>
                <View style={styles.flex}>
                  <Text style={styles.accountName}>{platformLabel(a.platform)}</Text>
                  <Text style={styles.accountHandle}>
                    {a.platform === "whatsapp" ? a.handle : `@${a.handle}`}
                    {a.followers > 0 && serviceKind(a.platform) !== "story" ? ` · ${shortNumber(a.followers)} followers` : ""}
                  </Text>
                </View>
                <View style={styles.accountRight}>
                  <Text style={styles.accountFollowers}>{shortNumber(a.avg_views)}</Text>
                  <Text style={styles.accountStatus}>avg views · {a.verified ? "Verified" : "Not verified yet"}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.iconMuted} />
              </Card>
            ))}
            {formOpen ? (
              <Card style={styles.form}>
                <Text style={styles.heading}>
                  {editingId ? `Edit ${platformLabel(platform)}` : "Add an account"}
                </Text>
                {!editingId && (
                  <View style={styles.gap}>
                    <Text style={styles.label}>Platform</Text>
                    <View style={styles.chips}>
                      {PLATFORMS.map((p) => (
                        <Chip
                          key={p.id}
                          label={p.comingSoon ? `${p.label} (soon)` : p.label}
                          selected={platform === p.id}
                          disabled={usedPlatforms.includes(p.id) || p.comingSoon}
                          onPress={() => {
                            setPlatform(p.id);
                            setErrors((e) => ({ ...e, platform: undefined }));
                          }}
                        />
                      ))}
                    </View>
                    {!!errors.platform && <Text style={styles.error}>{errors.platform}</Text>}
                  </View>
                )}
                {!!platform && (
                  <>
                    <TextField
                      label={platformMeta?.handleLabel ?? "Handle"}
                      value={handle}
                      onChangeText={(t) => {
                        setHandle(t);
                        setErrors((e) => ({ ...e, handle: undefined }));
                      }}
                      error={errors.handle}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder={platform === "whatsapp" ? "024 123 4567" : "@yourhandle"}
                      keyboardType={platform === "whatsapp" ? "phone-pad" : "default"}
                    />
                    <TextField
                      label={platformMeta?.viewsLabel ?? "Average views"}
                      value={views}
                      onChangeText={(t) => {
                        setViews(t);
                        setErrors((e) => ({ ...e, views: undefined }));
                      }}
                      error={errors.views}
                      keyboardType="number-pad"
                      placeholder="e.g. 1200"
                    />
                    <Text style={styles.hint}>
                      This is the most important number. Look at your last 5 to 10 and enter the
                      usual figure. ABBA checks it with your screenshots, and the checked number is the one we use.
                    </Text>
                    {needsFollowers && <TextField
                      label={platformMeta?.followersLabel ?? "Followers"}
                      value={followers}
                      onChangeText={(t) => {
                        setFollowers(t);
                        setErrors((e) => ({ ...e, followers: undefined }));
                      }}
                      error={errors.followers}
                      keyboardType="number-pad"
                      placeholder="e.g. 5400"
                    />}
                  </>
                )}
                <FormMessage message={formError} />
                <Button
                  title={editingId ? "Save changes" : "Add account"}
                  loading={saving}
                  onPress={onSaveAccount}
                />
                <Button title="Cancel" variant="secondary" disabled={saving} onPress={closeForm} />
                {!!editingId && (
                  <Pressable onPress={onRemove} disabled={saving} style={styles.remove}>
                    <Text style={styles.removeText}>Remove this account</Text>
                  </Pressable>
                )}
              </Card>
            ) : (
              <Button
                title={hasAccounts ? "Add another account" : "Add an account"}
                variant="secondary"
                onPress={openAddForm}
              />
            )}
          </Collapsible>

          <Collapsible
            icon="information-circle-outline"
            title="About ABBA"
            subtitle="What we are about"
            summary={<Text style={styles.aboutTitle}>ABBA</Text>}
            open={open === "about"}
            onToggle={() => toggle("about")}
          >
            <AboutAbba role="nova" />
          </Collapsible>
        </>
      )}

      {admin ? <Button title="Admin dashboard" variant="secondary" onPress={() => router.push("/admin")} style={{ marginTop: spacing.md }} /> : null}
      {reviewer && !admin ? <Button title="Review screenshots" variant="secondary" onPress={() => router.push("/review")} style={{ marginTop: spacing.md }} /> : null}
      <Button title="My earnings" variant="secondary" onPress={() => router.push("/nova/earnings")} style={{ marginTop: spacing.md }} />
      <Button title="Log out" variant="secondary" onPress={logOut} style={{ marginTop: spacing.md }} />
      <DeleteAccount />
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  tileRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  plusTile: { width: 36, height: 36, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center" },
  verifiedChip: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.surfaceRaised },
  verifiedText: { ...typography.label, color: colors.textMuted },
  aboutTitle: { ...typography.label, fontSize: 18, fontWeight: "800", color: colors.text },
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  heading: { ...typography.heading, color: colors.text },
  label: { ...typography.label, color: colors.text },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  gap: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  progress: { gap: spacing.sm, backgroundColor: colors.surfaceRaised },
  checkRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  checkText: { ...typography.body, color: colors.textMuted },
  reach: { ...typography.label, color: colors.accent, marginTop: spacing.xs },
  accountCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  accountName: { ...typography.label, color: colors.text },
  accountHandle: { ...typography.caption, color: colors.textMuted },
  accountRight: { alignItems: "flex-end" },
  accountFollowers: { ...typography.heading, color: colors.accent },
  accountStatus: { ...typography.caption, color: colors.textMuted, fontSize: 12 },
  form: { gap: spacing.md },
  error: { ...typography.caption, color: colors.danger },
  remove: { alignItems: "center", paddingVertical: spacing.sm },
  removeText: { ...typography.label, color: colors.danger },
});
