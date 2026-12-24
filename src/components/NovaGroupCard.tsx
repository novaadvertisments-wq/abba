import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Avatar } from "@/components/Avatar";
import { InfoChip } from "@/components/InfoChip";
import { ServiceTile } from "@/components/ServiceTile";
import { PreviewBox } from "@/components/PreviewBox";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { StatusPill } from "@/components/StatusPill";
import { WhatToPost } from "@/components/WhatToPost";
import { CATEGORIES } from "@/lib/businessProfile";
import { NovaGroup, joinGroup, leaveGroup, timeLeft } from "@/lib/groups";
import { platformLabel } from "@/lib/novaProfile";
import { pictureUrl } from "@/lib/pictures";
import { durationLabel, novaRate } from "@/lib/pricing";
import { shortNumber } from "@/lib/validation";
import { categoryColors, colors, gold, spacing, statusColors, typography } from "@/theme";

type Props = { g: NovaGroup; onChanged: () => void };

// A group campaign as a Nova sees it: the pool, their estimated share, and Join or Leave.
export function NovaGroupCard({ g, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (fn: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    setBusy(true);
    setError("");
    const r = await fn();
    setBusy(false);
    if (!r.ok) setError(r.message);
    else onChanged();
  };

  const [tagText, tagColor] =
    g.status === "cancelled" ? ["CANCELLED", colors.textMuted]
    : g.status === "closed" ? [g.my_status === "selected" ? "YOU ARE IN" : g.my_status === "not_selected" ? "NOT SELECTED" : "CLOSED", colors.textMuted]
    : g.joined ? ["YOU ARE INTERESTED", statusColors.agreed]
    : ["GROUP CAMPAIGN", statusColors.open];

  const category = CATEGORIES.find((c) => c.id === g.business_category);

  const shortTag =
    g.status === "cancelled" ? "CANCELLED" : g.status === "closed" ? (g.my_status === "selected" ? "IN" : g.my_status === "not_selected" ? "NOT PICKED" : "CLOSED") : g.joined ? "INTERESTED" : "GROUP";
  const hoursLeft = g.join_deadline ? Math.floor((new Date(g.join_deadline).getTime() - Date.now()) / 3600000) : -1;
  const daysLeft = g.status !== "open" || hoursLeft < 0 ? "" : hoursLeft < 24 ? `${Math.max(hoursLeft, 1)}h` : `${Math.floor(hoursLeft / 24)}d`;

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${g.title}, ${g.business_name}, GHS ${novaRate(g.rate_ghs)} per lumen. ${open ? "Hide" : "Show"} details`}
        style={styles.head}
      >
        <View style={styles.headTop}>
          <ServiceTile id={g.platform} label={platformLabel(g.platform)} />
          <View style={styles.flex}>
            <Text style={styles.bigTitle} numberOfLines={2}>{g.title}</Text>
            {!!g.business_name && (
              <View style={styles.biz}>
                <Avatar uri={pictureUrl(g.business_avatar)} name={g.business_name} size={22} ring={categoryColors[g.business_category]} enlargeable />
                <Text style={styles.bigBiz} numberOfLines={1}>{g.business_name}</Text>
              </View>
            )}
          </View>
          <View style={[styles.tagChip, { backgroundColor: tagColor }]}>
            <Text style={styles.tagText}>{shortTag}</Text>
          </View>
        </View>
        <View style={styles.priceRow}>
          <Text style={styles.bigPrice}>
            ₵{shortNumber(novaRate(g.rate_ghs))}
            <Text style={styles.perLumen}> /lumen</Text>
          </Text>
          <View style={styles.chips}>
            <InfoChip icon="people-outline" text={`${g.joined_count}/${g.max_novas}`} />
            <InfoChip icon="location-outline" text={g.city || "Ghana"} />
            {!!daysLeft && <InfoChip icon="time-outline" text={daysLeft} />}
          </View>
        </View>
      </Pressable>
      {open && (
        <View style={styles.details}>
          <PreviewBox target={{ groupId: g.id }} />
          {!!category && <Text style={styles.meta}>{category.label}</Text>}
          <Text style={styles.meta}>Group campaign: a fixed price for every lumen (1,000 views) of your reach</Text>
          {!!g.description && <Text style={styles.body}>{g.description}</Text>}
      <Text style={styles.meta}>
        {platformLabel(g.platform)} · {g.city || "Anywhere in Ghana"} · stays up {durationLabel(g.duration_days)}
      </Text>
      <Text style={styles.meta}>
        {g.status === "open" ? `${g.joined_count} Novas interested` : `${g.joined_count} of ${g.max_novas} places taken · ${shortNumber(g.total_views)} of ${shortNumber(g.target_lumens * 1000)} views filled`}{g.min_views > 0 ? ` · needs ${shortNumber(g.min_views)}+ views` : ""}
      </Text>

      {g.status === "open" && (
        <View style={styles.row}>
          <StatusPill kind={g.joined ? "agreed" : "open"} label={g.joined ? "You are interested" : "Open: show interest"} />
          <Text style={styles.meta}>{timeLeft(g.join_deadline)}</Text>
        </View>
      )}
      {g.status === "closed" && <StatusPill kind="agreed" label={g.my_status === "not_selected" ? "Not selected this time" : "Selection done"} />}
      {g.status === "cancelled" && <StatusPill kind="closed" label="Cancelled" />}

      {g.status === "closed" && g.my_status === "selected" && g.final_share !== null && (
        <Text style={styles.share}>Your share: GHS {g.final_share.toLocaleString("en-GH")}</Text>
      )}
      {g.status === "cancelled" && g.joined && <Text style={styles.meta}>This campaign was cancelled, so nothing is owed.</Text>}

      {g.status === "open" && g.est_share !== null && (
        <>
          <Text style={styles.share}>
            {g.joined ? "If you are selected you will earn about" : "If you are selected you would earn about"}: GHS {g.est_share.toLocaleString("en-GH")}
          </Text>
          <Text style={styles.meta}>
            Based on your {shortNumber(g.my_views ?? 0)} views per post. The price is fixed. When joining time ends, ABBA picks Novas to fit the reach exactly, first come first served. If the last gap is small, only the reach still needed is counted.
          </Text>
        </>
      )}

      {g.status === "open" && !g.joined && (
        <Text style={styles.meta}>One Nova can bring at most {shortNumber(g.cap_views)} views to this campaign, so reach is shared fairly.</Text>
      )}

      {g.status === "open" &&
        (g.joined ? (
          <Text style={styles.link} onPress={() => !busy && run(() => leaveGroup(g.id))}>
            Take back my interest
          </Text>
        ) : (
          <Button title="I am interested" loading={busy} onPress={() => run(() => joinGroup(g.id))} />
        ))}
      {g.my_status === "selected" && g.status !== "cancelled" && <WhatToPost target={{ groupId: g.id }} />}
        </View>
      )}
      <FormMessage message={error} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  details: { gap: spacing.xs, marginTop: spacing.sm },
  headTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  bigTitle: { fontSize: 19, lineHeight: 23, fontWeight: "700", color: colors.text },
  bigBiz: { fontSize: 14, fontWeight: "600", color: colors.textMuted, flex: 1 },
  tagChip: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5, alignSelf: "flex-start" },
  tagText: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: colors.onAccent },
  priceRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: spacing.sm, gap: spacing.sm },
  bigPrice: { fontSize: 38, lineHeight: 44, fontWeight: "800", color: gold, fontVariant: ["tabular-nums"] },
  perLumen: { fontSize: 15, fontWeight: "600", color: colors.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", flexShrink: 1 },
  flex: { flex: 1 },
  card: { gap: spacing.xs },
  meta: { ...typography.caption, color: colors.textMuted },
  body: { ...typography.body, color: colors.text },
  biz: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.xs },
  share: { ...typography.label, color: gold, marginTop: spacing.xs },
  link: { ...typography.label, color: colors.textMuted, textDecorationLine: "underline", marginTop: spacing.xs },
});
