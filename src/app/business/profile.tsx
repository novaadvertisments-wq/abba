import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Button } from "@/components/Button";
import { DeleteAccount } from "@/components/DeleteAccount";
import { isAdmin } from "@/lib/admin";
import { isReviewer } from "@/lib/verification";
import { Chip } from "@/components/Chip";
import { FormMessage } from "@/components/FormMessage";
import { AboutAbba } from "@/components/AboutAbba";
import { Collapsible, RowValue } from "@/components/Collapsible";
import { ProfileShell } from "@/components/ProfileShell";
import { PlaceBlock, usePlace } from "@/components/PlaceBlock";
import { placeText } from "@/lib/place";
import { SkeletonCard } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/lib/auth";
import { AlertSettings } from "@/components/AlertSettings";
import { SecuritySettings } from "@/components/SecuritySettings";
import { logOut } from "@/lib/authActions";
import { CATEGORIES, loadBusinessProfile, saveBusinessProfile } from "@/lib/businessProfile";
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
  const { place, setPlace } = usePlace();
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
    setDescription(r.description);
    setSaved(r.exists && !!r.business_name && !!r.category);
    setLoading(false);
  }, [userId, profile?.full_name]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const onSave = async () => {
    setNotice("");
    setFormError("");
    const next = {
      name: checkBusinessName(name),
      category: category ? "" : "Choose a category",
      description: checkDescription(description),
    };
    setErrors(next);
    if (next.name || next.category || next.description) setOpen("details");
    if (next.name || next.category || next.description) return;

    setSaving(true);
    const r = await saveBusinessProfile(userId, {
      business_name: name.trim(),
      category,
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
            subtitle={place?.verified ? placeText(place) : "Not set yet"}
            summary={<RowValue value={place?.verified ? place.city : "Add your location"} sub={place?.verified ? place.area : undefined} />}
            needsAttention={!place?.verified}
            open={open === "location"}
            onToggle={() => toggle("location")}
          >
            <PlaceBlock place={place} onPlace={setPlace} />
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

      <Button title="Reports" variant="secondary" onPress={() => router.push("/business/reports")} />
      <Button title="My Novas" variant="secondary" onPress={() => router.push("/business/novas")} />
      {admin ? <Button title="Admin dashboard" variant="secondary" onPress={() => router.push("/admin")} /> : null}
      {reviewer && !admin ? <Button title="Review screenshots" variant="secondary" onPress={() => router.push("/review")} /> : null}
      <AlertSettings />
      <SecuritySettings />
      <Button title="Log out" variant="secondary" onPress={logOut} />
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
