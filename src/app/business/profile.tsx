import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { DeleteAccount } from "@/components/DeleteAccount";
import { isAdmin } from "@/lib/admin";
import { isReviewer } from "@/lib/verification";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { AboutAbba } from "@/components/AboutAbba";
import { Collapsible, RowValue } from "@/components/Collapsible";
import { ProfileShell } from "@/components/ProfileShell";
import { findMyPlace, matchCity } from "@/lib/gps";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/lib/auth";
import { logOut } from "@/lib/authActions";
import { CATEGORIES, loadBusinessProfile, saveBusinessProfile } from "@/lib/businessProfile";
import { CITIES } from "@/lib/novaProfile";
import { checkBusinessName, checkDescription } from "@/lib/validation";
import { categoryColors, colors, spacing, typography } from "@/theme";

export default function BusinessProfile() {
  const router = useRouter();
  const [reviewer, setReviewer] = useState(false);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    isReviewer().then(setReviewer);
    isAdmin().then(setAdmin);
  }, []);
  const { profile, email } = useAuth();
  const userId = profile?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saved, setSaved] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [cityPick, setCityPick] = useState("");
  const [otherCity, setOtherCity] = useState("");
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");

  const [errors, setErrors] = useState<{ name?: string; category?: string; city?: string; description?: string }>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const r = await loadBusinessProfile(userId);
    if (!r.ok) {
      setLoadError(r.message);
      setLoading(false);
      return;
    }
    setLoadError("");
    setName(r.business_name || profile?.full_name || "");
    setCategory(r.category);
    const known = CITIES.slice(0, -1).includes(r.city);
    setCityPick(r.city ? (known ? r.city : "Other") : "");
    setOtherCity(r.city && !known ? r.city : "");
    setArea(r.area);
    setDescription(r.description);
    setSaved(r.exists && !!r.business_name && !!r.category && !!r.city);
    setLoading(false);
  }, [userId, profile?.full_name]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const chosenCity = cityPick === "Other" ? otherCity.trim() : cityPick;

  const onSave = async () => {
    setNotice("");
    setFormError("");
    const next = {
      name: checkBusinessName(name),
      category: category ? "" : "Choose a category",
      city: chosenCity ? "" : cityPick === "Other" ? "Type your city or town" : "Choose your city",
      description: checkDescription(description),
    };
    setErrors(next);
    if (next.name || next.category || next.description) setOpen("details");
    else if (next.city) setOpen("location");
    if (next.name || next.category || next.city || next.description) return;

    setSaving(true);
    const r = await saveBusinessProfile(userId, {
      business_name: name.trim(),
      category,
      city: chosenCity,
      area: area.trim(),
      description: description.trim(),
    });
    setSaving(false);
    if (!r.ok) {
      setFormError(r.message);
      return;
    }
    setSaved(true);
    setNotice("");
    setOpen(null);
  };

  const clear = (k: keyof typeof errors) => {
    setErrors((e) => ({ ...e, [k]: undefined }));
    setNotice("");
  };

  const [open, setOpen] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!loading && !opened) {
      setOpened(true);
      if (!saved) setOpen("details");
    }
  }, [loading, opened, saved]);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));

  const [gpsBusy, setGpsBusy] = useState(false);
  const onGps = async () => {
    setGpsBusy(true);
    setNotice("");
    const r = await findMyPlace();
    setGpsBusy(false);
    if (!r.ok) {
      setErrors((e) => ({ ...e, city: r.message }));
      return;
    }
    const match = matchCity(r.place.city, CITIES);
    setCityPick(match || "Other");
    setOtherCity(match ? "" : r.place.city);
    setArea(r.place.area);
    setErrors((e) => ({ ...e, city: undefined }));
    setNotice("Found you. Check it and press Save profile.");
  };

  const categoryLabel = CATEGORIES.find((c) => c.id === category)?.label;
  const saveBlock = (
    <>
      <FormMessage message={formError} />
      <FormMessage message={notice} tone="info" />
      <Button title="Save profile" loading={saving} onPress={onSave} />
    </>
  );

  return (
    <ProfileShell
      userId={userId}
      name={name || profile?.full_name || ""}
      email={email ?? ""}
      ring={categoryColors[category] ?? colors.accent}
      subtitle={categoryLabel}
    >
      {loading ? (
        <View style={styles.gap} accessibilityLabel="Loading your profile">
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
            icon="storefront-outline"
            title="Your business"
            subtitle={saved ? [name, categoryLabel].filter(Boolean).join(" · ") : "Add your name and what you sell"}
            summary={<RowValue value={saved && name ? name : "Add your business"} sub={saved ? categoryLabel : undefined} />}
            needsAttention={!saved}
            open={open === "details"}
            onToggle={() => toggle("details")}
          >
            <TextField
              label="Business name"
              value={name}
              onChangeText={(t) => { setName(t); clear("name"); }}
              error={errors.name}
              placeholder="e.g. Ama's Kitchen"
              maxLength={60}
            />
            <Text style={styles.label}>What do you sell?</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((c) => (
                <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => { setCategory(c.id); clear("category"); }} />
              ))}
            </View>
            {!!errors.category && <Text style={styles.error}>{errors.category}</Text>}
            <TextField
              label="About your business (optional)"
              value={description}
              onChangeText={(t) => { setDescription(t); clear("description"); }}
              error={errors.description}
              placeholder="One or two lines about what you do"
              multiline
              maxLength={280}
              style={styles.multiline}
            />
            <Text style={styles.hint}>{description.length}/280</Text>
            {saveBlock}
          </Collapsible>

          <Collapsible
            icon="location-outline"
            title="Where you are based"
            subtitle={chosenCity ? [chosenCity, area.trim()].filter(Boolean).join(" · ") : "Not set yet"}
            summary={<RowValue value={chosenCity || "Add your location"} sub={chosenCity ? area.trim() : undefined} />}
            needsAttention={!chosenCity}
            open={open === "location"}
            onToggle={() => toggle("location")}
          >
            <Button title={gpsBusy ? "Finding you..." : "Use my location"} variant="secondary" loading={gpsBusy} onPress={onGps} />
            <View style={styles.chips}>
              {CITIES.map((c) => (
                <Chip key={c} label={c} selected={cityPick === c} onPress={() => { setCityPick(c); clear("city"); }} />
              ))}
            </View>
            {cityPick === "Other" && (
              <TextField
                label="Your city or town"
                value={otherCity}
                onChangeText={(t) => { setOtherCity(t); clear("city"); }}
                placeholder="e.g. Ho"
              />
            )}
            {!!errors.city && <Text style={styles.error}>{errors.city}</Text>}
            <TextField
              label="Area or neighbourhood (optional)"
              value={area}
              onChangeText={(t) => { setArea(t); setNotice(""); }}
              placeholder="e.g. East Legon"
            />
            {saveBlock}
          </Collapsible>

          <Collapsible
            icon="information-circle-outline"
            title="About ABBA"
            subtitle="What we are about"
            open={open === "about"}
            onToggle={() => toggle("about")}
          >
            <AboutAbba role="business" />
          </Collapsible>
        </>
      )}

      <Button title="Reports" variant="secondary" onPress={() => router.push("/business/reports")} style={{ marginTop: spacing.md }} />
      {admin ? <Button title="Admin dashboard" variant="secondary" onPress={() => router.push("/admin")} style={{ marginTop: spacing.md }} /> : null}
      {reviewer && !admin ? <Button title="Review screenshots" variant="secondary" onPress={() => router.push("/review")} style={{ marginTop: spacing.md }} /> : null}
      <Button title="Log out" variant="secondary" onPress={logOut} style={{ marginTop: spacing.md }} />
      <DeleteAccount />
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { ...typography.label, color: colors.text },
  hint: { ...typography.caption, color: colors.textMuted },
  gap: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  error: { ...typography.caption, color: colors.danger },
  multiline: { minHeight: 96, textAlignVertical: "top" },
});
