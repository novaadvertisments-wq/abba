import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { ReverifyBanner } from "@/components/ReverifyBanner";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/Button";
import { InfoChip } from "@/components/InfoChip";
import { ServiceTile } from "@/components/ServiceTile";
import { Avatar } from "@/components/Avatar";
import { PreviewBox } from "@/components/PreviewBox";
import { CancelDealButton } from "@/components/CancelDealButton";
import { Card } from "@/components/Card";
import { TermsGate } from "@/components/TermsGate";
import { NovaGroupCard } from "@/components/NovaGroupCard";
import { NovaBundleCard } from "@/components/NovaBundleCard";
import { NovaAmbassadorCard } from "@/components/NovaAmbassadorCard";
import { NovaAmbassador, loadNovaAmbassadors } from "@/lib/ambassadors";
import { NovaBundle, loadNovaBundles } from "@/lib/bundles";
import { NovaGroup, loadNovaGroups } from "@/lib/groups";
import { StatusPill } from "@/components/StatusPill";
import { DealSteps } from "@/components/DealSteps";
import { CounterBox } from "@/components/CounterBox";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { SkeletonCard } from "@/components/Skeleton";
import { FeedOffer, expiryText, loadFeed, postByText, respond } from "@/lib/negotiation";
import { platformLabel, serviceKind } from "@/lib/novaProfile";
import { pingBadges } from "@/lib/attention";
import { durationLabel } from "@/lib/pricing";
import { pictureUrl } from "@/lib/pictures";
import { CATEGORIES } from "@/lib/businessProfile";
import { MAX_COUNTERS } from "@/lib/pricing";
import { shortNumber } from "@/lib/validation";
import { NicheNudge } from "@/components/NicheNudge";
import { categoryColors, colors, gold, spacing, statusColors, textOnArt, typography } from "@/theme";

function OfferCard({ offer, onChanged }: { offer: FeedOffer; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [countering, setCountering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const s = offer.neg_status;
  const price = offer.last_price ?? offer.budget_ghs;
  const used = offer.counters ?? 0;
  const left = MAX_COUNTERS - used;

  const act = async (action: "accept" | "decline") => {
    setBusy(true);
    setError("");
    const r = await respond(offer.id, null, action);
    setBusy(false);
    if (!r.ok) setError(r.message);
    else onChanged();
  };

  const sendCounter = async (p: number, note: string) => {
    const r = await respond(offer.id, null, "counter", p, note);
    if (!r.ok) return r.message;
    setCountering(false);
    onChanged();
    return "";
  };

  const [tagText, tagColor] =
    offer.offer_status === "expired" && s !== "agreed" ? ["EXPIRED", colors.textMuted]
    : s === "agreed" ? ["DEAL AGREED", statusColors.agreed]
    : s === "pending_nova" && offer.offer_status === "open" ? ["NEEDS YOUR ANSWER", statusColors.waiting]
    : s === "pending_business" ? ["WAITING FOR THE BUSINESS", statusColors.waiting]
    : s === "declined" || s === "closed" ? ["CLOSED", colors.textMuted]
    : ["NEW", statusColors.open];

  const shortTag =
    tagText === "NEEDS YOUR ANSWER" ? "ANSWER" : tagText === "WAITING FOR THE BUSINESS" ? "WAITING" : tagText === "DEAL AGREED" ? "DEAL" : tagText;
  const hoursLeft = offer.expires_at ? Math.floor((new Date(offer.expires_at).getTime() - Date.now()) / 3600000) : -1;
  const daysLeft = offer.offer_status !== "open" || hoursLeft < 0 ? "" : hoursLeft < 24 ? `${Math.max(hoursLeft, 1)}h` : `${Math.floor(hoursLeft / 24)}d`;
  const canAnswer = offer.offer_status === "open" && (s === null || s === "pending_nova");

  const detailLines = (
    <>
          {!!CATEGORIES.find((c) => c.id === offer.business_category) && (
            <Text style={styles.meta}>{CATEGORIES.find((c) => c.id === offer.business_category)?.label}</Text>
          )}
      <Text style={styles.meta}>
        {offer.kind === "multi" ? "Bundle: " : ""}
        {offer.platforms.map(platformLabel).join(", ")} · about {shortNumber(offer.target_views)} views ·{" "}
        {offer.city || "Anywhere in Ghana"}
      </Text>
      <Text style={styles.meta}>One post, within {offer.post_within_days} days of agreeing</Text>
      <Text style={styles.meta}>Stays up: {durationLabel(offer.duration_days)}</Text>
      {offer.offer_status === "open" && !!expiryText(offer.expires_at) && <Text style={styles.meta}>{expiryText(offer.expires_at)}</Text>}
      {!!offer.description && <Text style={styles.body}>{offer.description}</Text>}

      {s === "agreed" && <StatusPill kind="agreed" label="Deal agreed" />}
      {s === "pending_business" && <StatusPill kind="waiting" label="Waiting for the business" />}
      {s === "pending_nova" && offer.offer_status === "open" && <StatusPill kind="waiting" label="Needs your answer" />}
      {s === null && offer.offer_status === "open" && <StatusPill kind={offer.invited ? "agreed" : "open"} label={offer.invited ? "Invited: you worked together before" : "Open"} />}
      {(s === "declined" || s === "closed") && <StatusPill kind="closed" label={s === "declined" ? "You said no" : "Taken"} />}
      {s === "agreed" && (
        <Text style={styles.good}>Deal agreed at GHS {shortNumber(offer.agreed_price ?? price)}. It starts when the business pays. Open the Deals tab to follow it.</Text>
      )}
      {!!offer.last_note && s !== "agreed" && <Text style={styles.noteText}>“{offer.last_note}”</Text>}
      {s === "pending_business" && (
        <Text style={styles.wait}>Waiting for the business. You asked for GHS {shortNumber(price)}.</Text>
      )}
      {s === "declined" && <Text style={styles.wait}>You said no to this one.</Text>}
      {s === "closed" && <Text style={styles.wait}>This offer was taken by someone else.</Text>}
      {offer.offer_status === "expired" && s !== "agreed" && <StatusPill kind="closed" label="Expired" />}
      {offer.offer_status !== "open" && s === "pending_nova" && <Text style={styles.wait}>This offer is no longer open.</Text>}
      {s === "pending_nova" && offer.offer_status === "open" && (
        <Text style={styles.note}>The business counter-offered GHS {shortNumber(price)}.</Text>
      )}

      {canAnswer && !countering && left <= 0 && <Text style={styles.meta}>No counters left. Accept or say no.</Text>}
      {canAnswer && !countering && left > 0 && left < MAX_COUNTERS && <Text style={styles.meta}>{left} counter{left === 1 ? "" : "s"} left</Text>}
    </>
  );

  return (
    <Card style={styles.offer}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${offer.title}, ${offer.business_name}, GHS ${shortNumber(price)}. ${open ? "Hide" : "Show"} details`}
        style={styles.head}
      >
        <View style={styles.headTop}>
          <ServiceTile id={offer.platforms[0] ?? ""} bundle={offer.kind === "multi"} label={offer.platforms.map(platformLabel).join(", ")} />
          <View style={styles.flex}>
            <Text style={styles.bigTitle} numberOfLines={2}>{offer.title}</Text>
            {!!offer.business_name && (
              <View style={styles.biz}>
                <Avatar
                  uri={pictureUrl(offer.business_avatar)}
                  name={offer.business_name}
                  size={22}
                  ring={categoryColors[offer.business_category] ?? undefined}
                  enlargeable
                />
                <Text style={styles.bigBiz} numberOfLines={1}>{offer.business_name}</Text>
              </View>
            )}
          </View>
          <View style={[styles.tagChip, { backgroundColor: tagColor }]}>
            <Text style={styles.tagText}>{shortTag}</Text>
          </View>
        </View>
        <View style={styles.priceRow}>
          <Text style={styles.bigPrice}>₵{shortNumber(price)}</Text>
          <View style={styles.chips}>
            <InfoChip icon="eye-outline" text={shortNumber(offer.target_views)} />
            <InfoChip icon="location-outline" text={offer.city || "Ghana"} />
            {!!daysLeft && <InfoChip icon="time-outline" text={daysLeft} />}
          </View>
        </View>
      </Pressable>

      {canAnswer && !countering && (
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => !busy && act("accept")}
            accessibilityRole="button"
            accessibilityLabel={`Accept GHS ${shortNumber(price)}`}
            style={[styles.acceptBtn, busy && { opacity: 0.6 }]}
          >
            <Ionicons name="checkmark" size={22} color={colors.onAccent} />
            <Text style={styles.acceptText}>₵{shortNumber(price)}</Text>
          </Pressable>
          {left > 0 && (
            <Pressable
              onPress={() => !busy && setCountering(true)}
              accessibilityRole="button"
              accessibilityLabel="Counter with my price"
              style={styles.roundBtn}
            >
              <Ionicons name="swap-horizontal" size={22} color={colors.text} />
            </Pressable>
          )}
          <Pressable
            onPress={() => !busy && act("decline")}
            accessibilityRole="button"
            accessibilityLabel="Not interested"
            style={styles.roundBtn}
          >
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </Pressable>
        </View>
      )}
      {open && s === "agreed" && (
        <DealSteps demo={offer.platforms.some((p) => serviceKind(p) === "demo")} offerId={offer.id} postBy={`Post within ${offer.post_within_days} days after the business pays`} details={detailLines} />
      )}
      {open && <PreviewBox target={{ offerId: offer.id }} />}
      {open && s === "agreed" && <CancelDealButton asBusiness={false} offerId={offer.id} onDone={onChanged} />}
      {open && s !== "agreed" && <View style={styles.details}>{detailLines}</View>}
      {canAnswer && countering && (
        <CounterBox onSend={sendCounter} onCancel={() => setCountering(false)} initial={String(price)} />
      )}
      <FormMessage message={error} />
    </Card>
  );
}

export default function NovaRequests() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [offers, setOffers] = useState<FeedOffer[]>([]);
  const [groups, setGroups] = useState<NovaGroup[]>([]);
  const [bundles, setBundles] = useState<NovaBundle[]>([]);
  const [ambassadors, setAmbassadors] = useState<NovaAmbassador[]>([]);

  const refresh = useCallback(async () => {
    const [r, gr, bu, am] = await Promise.all([loadFeed(), loadNovaGroups(), loadNovaBundles(), loadNovaAmbassadors()]);
    if (am.ok) setAmbassadors(am.items);
    if (gr.ok) setGroups(gr.groups);
    if (bu.ok) setBundles(bu.bundles);
    if (!r.ok) setError(r.message);
    else {
      setError("");
      setOffers(r.offers);
    }
    setLoading(false);
    setRefreshing(false);
    pingBadges(r.ok && gr.ok ? { offers: r.offers, groups: gr.groups } : undefined);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // Look again every 30 seconds while this screen is showing.
      const timer = setInterval(refresh, 30000);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  return (
    <GraffitiBackground variant="home" strength={1}>
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} tintColor={colors.accent} onRefresh={() => { setRefreshing(true); refresh(); }} />
          }
        >
          <TermsGate />
          <ReverifyBanner />
          <NicheNudge />
          <Text style={styles.title}>Offers</Text>
          <Text style={styles.hint}>
            Offers and group campaigns from businesses that match your accounts and city. Accept a price, send your own, or join a group campaign.
          </Text>
          {loading ? (
            <View style={styles.gap} accessibilityLabel="Loading offers">
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
            </View>
          ) : error ? (
            <View style={styles.gap}>
              <FormMessage message={error} />
              <Button title="Try again" variant="secondary" onPress={() => { setLoading(true); refresh(); }} />
            </View>
          ) : offers.length === 0 && groups.length === 0 && bundles.length === 0 && ambassadors.length === 0 ? (
            <Card>
              <Text style={styles.body}>
                No offers for you yet. Make sure your city and social accounts are filled in on your Profile, then pull down to refresh.
              </Text>
            </Card>
          ) : (
            <>
              {offers.map((o) => <OfferCard key={o.id} offer={o} onChanged={refresh} />)}
              {groups.length > 0 && <Text style={styles.heading}>Group campaigns</Text>}
              {groups.map((g) => <NovaGroupCard key={g.id} g={g} onChanged={refresh} />)}
              {bundles.length > 0 && <Text style={styles.heading}>Bundle deals</Text>}
              {bundles.map((b) => <NovaBundleCard key={`${b.slice_id}-${b.account_id}`} b={b} onChanged={refresh} />)}
              {ambassadors.length > 0 && <Text style={styles.heading}>Ambassador deals</Text>}
              {ambassadors.map((a) => <NovaAmbassadorCard key={a.id} a={a} onChanged={refresh} />)}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: FLOAT_BAR_SPACE },
  title: { ...textOnArt, ...typography.title, color: colors.text, marginTop: spacing.md },
  hint: { ...textOnArt, ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  heading: { ...textOnArt, ...typography.heading, color: colors.text, marginTop: spacing.sm },
  gap: { gap: spacing.sm },
  offer: { gap: spacing.xs },
  head: { gap: spacing.xs },
  details: { gap: spacing.xs, marginTop: spacing.sm },
  headTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  bigTitle: { fontSize: 19, lineHeight: 23, fontWeight: "700", color: colors.text },
  bigBiz: { fontSize: 14, fontWeight: "600", color: colors.textMuted, flex: 1 },
  tagChip: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5, alignSelf: "flex-start" },
  tagText: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: colors.onAccent },
  priceRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: spacing.sm, gap: spacing.sm },
  bigPrice: { fontSize: 44, lineHeight: 48, fontWeight: "800", color: gold, fontVariant: ["tabular-nums"] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", flexShrink: 1 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: spacing.md },
  acceptBtn: { flex: 1, height: 54, borderRadius: 27, backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  acceptText: { fontSize: 17, fontWeight: "800", color: colors.onAccent, fontVariant: ["tabular-nums"] },
  roundBtn: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surfaceRaised, borderWidth: 1.5, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  newTag: { ...typography.caption, color: statusColors.open, fontWeight: "700", letterSpacing: 1 },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  offerTitle: { ...typography.label, color: colors.text },
  price: { ...typography.heading, color: gold },
  biz: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { ...typography.caption, color: colors.textMuted },
  body: { ...typography.body, color: colors.textMuted },
  note: { ...typography.label, color: colors.text, marginTop: spacing.xs },
  wait: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  noteText: { ...typography.caption, color: colors.text, fontStyle: "italic" },
  good: { ...typography.label, color: gold, marginTop: spacing.xs },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  link: { ...typography.label, color: colors.textMuted, textDecorationLine: "underline", textAlign: "center" },
});
