import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { AlertsBanner } from "@/components/AlertsBanner";
import { BusinessMoney } from "@/components/BusinessMoney";
import { BusinessAmbassadors } from "@/components/BusinessAmbassadors";
import { BusinessBundles } from "@/components/BusinessBundles";
import { Chip } from "@/components/Chip";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { TermsGate } from "@/components/TermsGate";
import { EditOfferBox } from "@/components/EditOfferBox";
import { PreviewEditor } from "@/components/PreviewEditor";
import { CancelDealButton } from "@/components/CancelDealButton";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { ResponseRow } from "@/components/ResponseRow";
import { DealChat } from "@/components/DealChat";
import { RateDeal } from "@/components/RateDeal";
import { isDemoService } from "@/lib/dealChat";
import { NovaCard, loadNovaCards } from "@/lib/score";
import { SkeletonCard } from "@/components/Skeleton";
import { StatusPill } from "@/components/StatusPill";
import { pingBadges } from "@/lib/attention";
import { useAuth } from "@/lib/auth";
import { Response, expiryText, loadResponses } from "@/lib/negotiation";
import { platformLabel } from "@/lib/novaProfile";
import { Offer, closeOffer, hideOffer, loadOffers, setPendingInvite, setPendingOffer } from "@/lib/offers";
import { durationLabel } from "@/lib/pricing";
import { shortNumber } from "@/lib/validation";
import { colors, gold, spacing, textOnArt, typography } from "@/theme";

// The Offers tab: every offer you posted, the Novas who answered, and the deals you agreed.
export default function BusinessOffers() {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "single" | "bundle" | "ambassador">("all");
  const [editing, setEditing] = useState("");
  const [chatOpen, setChatOpen] = useState("");
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [offers, setOffers] = useState<Offer[]>([]);
  const [responses, setResponses] = useState<Response[]>([]);
  const [cards, setCards] = useState<Record<string, NovaCard>>({});

  const cardIds = useRef("");
  const refresh = useCallback(async () => {
    if (!userId) return;
    const [o, rs] = await Promise.all([loadOffers(userId), loadResponses()]);
    if (!o.ok) {
      setLoadError(o.message);
      setLoading(false);
      return;
    }
    setLoadError("");
    setOffers(o.offers);
    if (rs.ok) {
      setResponses(rs.responses);
      const ids = Array.from(new Set(rs.responses.map((r) => r.nova_id))).sort().join(",");
      if (ids !== cardIds.current) {
        cardIds.current = ids;
        loadNovaCards(rs.responses.map((r) => r.nova_id)).then(setCards);
      }
    }
    setLoading(false);
    pingBadges();
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Look again each time the tab is opened and every 30 seconds, to catch new answers.
  useFocusEffect(
    useCallback(() => {
      refresh();
      const timer = setInterval(refresh, 30000);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  const onClose = async (id: string) => {
    const result = await closeOffer(id);
    if (!result.ok) {
      setLoadError(result.message);
      return;
    }
    refresh();
  };

  const removeOffer = async (id: string) => {
    setOffers((list) => list.filter((o) => o.id !== id)); // gone from the screen straight away
    const result = await hideOffer(id);
    if (!result.ok) setLoadError(result.message);
    refresh();
  };

  const agreed = offers.filter((o) => o.status === "agreed").length;

  return (
    <GraffitiBackground variant="verify" strength={1}>
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Offers</Text>
          <Text style={styles.hint}>
            Everything you posted.{agreed > 0 ? ` ${agreed} ${agreed === 1 ? "deal" : "deals"} agreed so far.` : ""}
          </Text>
          <View style={styles.filters}>
            {([["all", "All"], ["single", "Single"], ["bundle", "Bundles"], ["ambassador", "Ambassador"]] as const).map(([k, l]) => (
              <Chip key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />
            ))}
          </View>
          <AlertsBanner />
          <TermsGate />
          <BusinessMoney only="single" />
          {(filter === "all" || filter === "ambassador") && <BusinessAmbassadors hideHeading />}
          {(filter === "all" || filter === "bundle") && <BusinessBundles hideHeading />}
          {filter === "bundle" || filter === "ambassador" ? null : loading ? (
            <View style={styles.gap} accessibilityLabel="Loading your offers">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </View>
          ) : loadError ? (
            <View style={styles.gap}>
              <FormMessage message={loadError} />
              <Button title="Try again" variant="secondary" onPress={() => { setLoading(true); refresh(); }} />
            </View>
          ) : offers.length === 0 ? (
            <Card>
              <Text style={styles.body}>No offers yet. Post your first one from the Post tab.</Text>
            </Card>
          ) : (
            offers.map((o) => (
              <Card key={o.id} style={styles.offer}>
                <View style={styles.offerTop}>
                  <Text style={[styles.offerTitle, styles.flex]}>{o.title}</Text>
                  <Text style={styles.price}>GHS {shortNumber(o.budget_ghs)}</Text>
                </View>
                <Text style={styles.meta}>
                  {o.kind === "multi" ? "Bundle: " : ""}{o.platforms.map(platformLabel).join(", ")} · {shortNumber(o.target_views)} views · {o.city || "Anywhere in Ghana"}
                </Text>
                <Text style={styles.meta}>One-time post, within {o.post_within_days} days, stays up {durationLabel(o.duration_days)}</Text>
                {o.status === "open" && !!expiryText(o.expires_at) && <Text style={styles.meta}>{expiryText(o.expires_at)} if nobody agrees</Text>}
                <View style={styles.offerBottom}>
                  <StatusPill
                    kind={o.status === "open" ? (responses.some((r) => r.offer_id === o.id && r.status === "pending_business") ? "waiting" : "open") : o.status === "agreed" ? "agreed" : "closed"}
                    label={o.status === "open" ? (responses.some((r) => r.offer_id === o.id && r.status === "pending_business") ? "Open, a Nova answered" : "Open") : o.status === "agreed" ? "Deal agreed" : o.status === "expired" ? "Expired" : "Closed"}
                  />
                  {o.status === "open" && (
                    <Pressable onPress={() => onClose(o.id)} accessibilityRole="button" accessibilityLabel="Close offer" hitSlop={10} style={{ padding: 6 }}>
                      <Ionicons name="trash-outline" size={22} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>
                {o.status === "open" && editing !== o.id && (
                  <Text style={styles.closeLink} onPress={() => setEditing(o.id)}>
                    Edit title and details
                  </Text>
                )}
                {o.status === "open" && <PreviewEditor target={{ offerId: o.id }} />}
                {editing === o.id && (
                  <EditOfferBox id={o.id} title={o.title} description={o.description} onDone={() => { setEditing(""); refresh(); }} />
                )}
                {o.status !== "open" && (
                  <View style={styles.linkRow}>
                    <Text style={styles.closeLink} onPress={() => { setPendingOffer(o); router.push("/business/find"); }}>
                      Post again
                    </Text>
                    <Text style={styles.closeLink} onPress={() => removeOffer(o.id)}>
                      Remove
                    </Text>
                  </View>
                )}
                {responses
                  .filter((r) => r.offer_id === o.id && (o.status === "open" || r.status === "agreed"))
                  .map((r) => (
                    <View key={r.negotiation_id} style={styles.gap}>
                      <ResponseRow r={r} card={cards[r.nova_id]} onChanged={refresh} />
                      {r.status === "agreed" && (
                        <Button
                          title="Work with this Nova again"
                          variant="secondary"
                          onPress={() => { setPendingOffer(o); setPendingInvite({ novaId: r.nova_id, name: r.nova_name }); router.push("/business/find"); }}
                        />
                      )}
                      {r.status === "agreed" && (
                        <Button title="Results and work again" variant="secondary" onPress={() => router.push({ pathname: "/business/wrapup", params: { kind: "single", id: r.negotiation_id } })} />
                      )}
                      {r.status === "agreed" && <CancelDealButton asBusiness negotiationId={r.negotiation_id} onDone={refresh} />}
                      {r.status === "agreed" && <RateDeal offerId={o.id} novaId={r.nova_id} asBusiness who="this Nova" />}
                      {r.status === "agreed" && (
                        chatOpen === r.negotiation_id ? (
                          <DealChat offerId={o.id} novaId={r.nova_id} demo={isDemoService(o.platforms)} />
                        ) : (
                          <Button title="Open chat with this Nova" variant="secondary" onPress={() => setChatOpen(r.negotiation_id)} />
                        )
                      )}
                    </View>
                  ))}
              </Card>
            ))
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
  body: { ...typography.body, color: colors.textMuted },
  gap: { gap: spacing.sm },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  offer: { gap: spacing.xs },
  offerTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  offerTitle: { ...typography.label, color: colors.text },
  price: { ...typography.heading, color: gold },
  meta: { ...typography.caption, color: colors.textMuted },
  offerBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
  linkRow: { flexDirection: "row", gap: spacing.lg },
  closeLink: { ...typography.label, color: colors.textMuted, textDecorationLine: "underline" },
});
