import { FLOAT_BAR_SPACE } from "@/components/useTabBarOptions";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ServiceTile } from "@/components/ServiceTile";
import { Card } from "@/components/Card";
import { TextField } from "@/components/TextField";
import { FormMessage } from "@/components/FormMessage";
import { GraffitiBackground } from "@/components/GraffitiBackground";
import { SkeletonCard } from "@/components/Skeleton";
import { useAuth } from "@/lib/auth";
import { NovaAccount, loadNovaProfile, platformLabel, platformName, serviceKind } from "@/lib/novaProfile";
import { posterDate } from "@/lib/posterDates";
import {
  FOUL_TEXT,
  OUTCOME_TEXT,
  SHOT_KINDS,
  WAIT_NOTE,
  Box,
  Check,
  Notice,
  Recheck,
  Shot,
  ShotKind,
  askRecheck,
  getPoster,
  loadBoxes,
  loadChecks,
  loadMyRechecks,
  loadNotices,
  loadShots,
  readPendingShots,
  sendScreenshot,
} from "@/lib/verification";
import { LumensCard } from "@/components/LumensCard";
import { exampleImage, guideLines } from "@/lib/examples";
import { MyScore, loadMyScore, lumensText } from "@/lib/score";
import { shortNumber } from "@/lib/validation";
import { colors, gold, posterTemplate, posterThumb, spacing, statusColors, textOnArt, typography } from "@/theme";

// The Rank tab. It holds the reach check: two rounds. Round 1 is the full check. Round 2 is one easy screenshot
// of a second poster, on a day ABBA picks and tells the Nova straight away.
// Lumens, tier, place and trust rating (Day 16) are built on the numbers read from these screenshots.
export default function NovaVerification() {
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<NovaAccount[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [score, setScore] = useState<MyScore | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [rechecks, setRechecks] = useState<Recheck[]>([]);
  const [openId, setOpenId] = useState("");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(async () => {
    if (!userId) return;
    readPendingShots(); // quietly asks again for any screenshot that was not read yet
    const [p, v, sc, nt, rc] = await Promise.all([loadNovaProfile(userId), loadChecks(), loadMyScore(), loadNotices(), loadMyRechecks()]);
    if (sc) setScore(sc);
    setNotices(nt);
    setRechecks(rc);
    if (p.ok) setAccounts(p.accounts);
    else setError("We could not load your accounts. Pull down to refresh.");
    if (v.ok) setChecks(v.checks);
    setLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // Pull down to reload: also asks again for any screenshot that was not read yet.
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setReloadKey((k) => k + 1);
    setRefreshing(false);
  }, [refresh]);

  const open = accounts.find((a) => a.id === openId);

  return (
    <GraffitiBackground variant="verify" strength={1}>
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        >
          <Text style={styles.title}>Rank</Text>
          {open ? (
            <AccountCheck
              userId={userId}
              account={open}
              reloadKey={reloadKey}
              recheck={rechecks.find((x) => x.account_id === open.id)}
              onAsked={refresh}
              onBack={() => {
                setOpenId("");
                refresh();
              }}
            />
          ) : (
            <>
              {score && <LumensCard score={score} />}
              {notices.length > 0 && <NoticeList notices={notices} />}
              <Text style={styles.hint}>
                Businesses pay for real views, so ABBA checks yours. Post the ABBA poster and send the screenshots it asks for. Your Lumens, tier and
                rating grow from what is accepted.
              </Text>
              <FormMessage message={error} />
              {loading ? (
                <SkeletonCard lines={3} />
              ) : accounts.length === 0 ? (
                <Card>
                  <Text style={styles.body}>Add a social account in your Profile first, then come back to check your reach.</Text>
                </Card>
              ) : (
                accounts.map((a) => {
                  const c = checks.find((x) => x.account_id === a.id);
                  return (
                    <Card key={a.id} style={styles.card} onPress={() => setOpenId(a.id)}>
                      <View style={styles.startHead}>
                        <ServiceTile id={a.platform} size={48} label={platformLabel(a.platform)} />
                        <View style={styles.flex}>
                          <Text style={styles.cardTitle} numberOfLines={1}>@{a.handle.replace(/^@/, "")}</Text>
                          <Text style={styles.meta} numberOfLines={1}>{platformLabel(a.platform)}</Text>
                        </View>
                        {(() => {
                          const sa = score?.accounts.find((x) => x.account_id === a.id);
                          return sa?.verified ? (
                            <View style={styles.verifiedPill}>
                              <Ionicons name="shield-checkmark" size={16} color={statusColors.agreed} />
                              <Text style={styles.verifiedPillText}>{lumensText(sa.lumens)}</Text>
                            </View>
                          ) : null;
                        })()}
                      </View>
                      <StepIcons stage={stageOf(c)} />
                      <View style={styles.listAction}>
                        <Text style={styles.listActionText}>{listAction(c)}</Text>
                        <Ionicons name="arrow-forward" size={20} color={colors.onAccent} />
                      </View>
                    </Card>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GraffitiBackground>
  );
}

// How far along the check is, for the four little icons: poster, post, screenshot, accepted.
function stageOf(c: Check | undefined): number {
  if (!c) return 0;
  switch (c.state) {
    case "round1_start":
      return 0;
    case "round1":
      return 1;
    case "ready2":
    case "round2":
      return 2;
    case "review":
      return 3;
  }
}

function StepIcons({ stage }: { stage: number }) {
  const steps: (keyof typeof Ionicons.glyphMap)[] = ["document-text-outline", "paper-plane-outline", "camera-outline", "checkmark"];
  return (
    <View style={styles.stepIcons} accessibilityLabel={`Step ${Math.min(stage + 1, 4)} of 4`}>
      {steps.map((icon, i) => (
        <View key={icon} style={styles.stepIconWrap}>
          <View style={[styles.stepCircle, i <= stage && { backgroundColor: colors.accent }]}>
            <Ionicons name={icon} size={22} color={i <= stage ? colors.onAccent : colors.iconMuted} />
          </View>
          {i < steps.length - 1 ? <View style={styles.stepLine} /> : null}
        </View>
      ))}
    </View>
  );
}

function HowStep({ icon, title, text }: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }) {
  return (
    <View style={styles.how}>
      <View style={styles.howIcon}>
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.howTitle}>{title}</Text>
        <Text style={styles.meta}>{text}</Text>
      </View>
    </View>
  );
}

// One short line on each account card: what to do next.
function listAction(c: Check | undefined): string {
  if (!c) return "Start round 1 of 2";
  switch (c.state) {
    case "round1_start":
      return "Start round 1 again";
    case "round1":
      return "Round 1: send my screenshot";
    case "ready2":
      return "Round 2: get my poster";
    case "round2":
      return "Round 2: open my poster";
    case "review":
      return "All sent. We are checking your numbers";
  }
}

function AccountCheck({ userId, account, reloadKey, recheck, onAsked, onBack }: { userId: string; account: NovaAccount; reloadKey: number; recheck?: Recheck; onAsked: () => void; onBack: () => void }) {
  const router = useRouter();
  const platform = platformName(account.platform);
  const asPost = serviceKind(account.platform) !== "story";
  const asIg = account.platform === "instagram_post" || account.platform === "instagram_reel"; // Instagram posts and Reels: profile + dashboard
  const asTt = account.platform === "tiktok"; // TikTok: profile + TikTok Studio (28 days), sent together
  const [check, setCheck] = useState<Check | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"error" | "info">("info");
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const r = await loadChecks();
      const c = r.ok ? (r.checks.find((x) => x.account_id === account.id) ?? null) : null;
      setCheck(c);
      if (c) {
        const [s, b] = await Promise.all([loadShots(c.poster_id), loadBoxes(account.id)]);
        if (s.ok) setShots(s.shots);
        if (b.ok) setBoxes(b.boxes);
      }
      setLoading(false);
    },
    [account.id],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Pull-down reload from the screen above.
  useEffect(() => {
    if (reloadKey > 0) load(true);
  }, [reloadKey, load]);

  // While a screenshot is being read, look again every few seconds (for up to a few minutes).
  const checking = shots.some((x) => x.outcome === "checking");
  useEffect(() => {
    if (!checking) return;
    let n = 0;
    const id = setInterval(() => {
      if (++n > 40) {
        clearInterval(id);
        return;
      }
      readPendingShots();
      load(true);
    }, 8000);
    return () => clearInterval(id);
  }, [checking, load]);

  // A one second clock, only while there is a waiting time to count down.
  const waiting = boxes.some((b) => b.state === "wait" && b.retry_at && new Date(b.retry_at).getTime() > now);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [waiting]);

  // Which screenshot can be sent right now. Every service has two rounds.
  //   Round 1, about the Nova: own story with its views (story services) or the profile (post services).
  //   Round 2, the ABBA poster: its story views (story services) or the opened poster post (post services).
  const kinds: ShotKind[] = [];
  // Instagram posts and Reels need two screenshots in round 1: the profile (followers) and the Professional Dashboard (30 days).
  if (check?.state === "round1") {
    if (asIg) {
      for (const k of ["profile", "dashboard"] as ShotKind[]) if (!boxes.some((b) => b.kind === k && b.poster_id === check.poster_id && b.state === "accepted")) kinds.push(k);
    } else if (asTt) {
      for (const k of ["profile", "studio"] as ShotKind[]) if (!boxes.some((b) => b.kind === k && b.poster_id === check.poster_id && b.state === "accepted")) kinds.push(k);
    } else kinds.push(asPost ? "profile" : "story_views");
  }
  if (check?.state === "round2") kinds.push(asPost ? "poster_post" : "poster_views");
  const picked: ShotKind = kinds[0] ?? "poster_views";
  const kindInfo = SHOT_KINDS.find((k) => k.id === picked)!;

  // Newest first.
  const sentList = shots.filter((x) => SHOT_KINDS.some((k) => k.id === x.kind)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  // The state of the box that is picked: what can be done with it now.
  const boxPoster = check ? check.poster_id : "";
  const box = boxes.find((b) => b.poster_id === boxPoster && b.kind === picked);
  const waitLeft = box?.state === "wait" && box.retry_at ? Math.max(0, Math.ceil((new Date(box.retry_at).getTime() - now) / 1000)) : 0;
  const boxState = box?.state === "wait" && waitLeft === 0 ? "retry" : (box?.state ?? "open");
  const canSend = boxState === "open" || boxState === "retry";
  // The last screenshot was fine but came too soon: no try was used, and the Nova is simply asked to come back.
  const earlyNote =
    sentList.find((x) => x.kind === picked)?.outcome === "early"
      ? picked === "poster_post"
        ? "That poster post is not a full day old yet. It must stay up for at least 24 hours. Come back later and send a new screenshot. This did not count as a try."
        : "That story has not been up for 23 hours yet. Come back when it has, and send a new screenshot. This did not count as a try."
      : "";
  const boxMessage = (() => {
    switch (boxState) {
      case "accepted":
        return "Accepted. This part is done until your next rank check.";
      case "foul":
        return FOUL_TEXT;
      case "review":
        return "A person will check this one. You will get feedback.";
      case "checking":
        return "Checking your screenshot. This usually takes a few minutes.";
      case "wait": {
        const m = Math.floor(waitLeft / 60);
        const sec = String(waitLeft % 60).padStart(2, "0");
        return `We could not use that one. You can send another in ${m}:${sec}.`;
      }
      case "retry":
        return `We could not use that screenshot. Send another: a clear, full screenshot from ${platform}${picked === "profile" || picked === "poster_post" || picked === "dashboard" || picked === "studio" ? "" : ", showing the views and how long ago it was posted"}.`;
      default:
        return earlyNote;
    }
  })();

  const boxDone = (k: ShotKind) => boxes.some((b) => b.kind === k && b.state === "accepted");
  const pill = progressOf(check);
  const [histOpen, setHistOpen] = useState(false);
  const [info, setInfo] = useState("");
  const toggleInfo = (key: string) => setInfo((i) => (i === key ? "" : key));
  const guide = (k: ShotKind) => <GuidePanel service={account.platform} kind={k} appName={platform} />;

  const getNew = async () => {
    setBusy(true);
    setMessage("");
    const r = await getPoster(account.id);
    setBusy(false);
    if (!r.ok) {
      setTone("error");
      setMessage(r.message);
      return;
    }
    setCheck(r.check);
    setShots([]);
    await load(true);
  };

  const openPoster = () => {
    if (!check) return;
    router.push({
      pathname: "/nova/poster",
      params: { handle: account.handle, platform, code: check.code, issued: check.issued_at },
    });
  };

  const send = async () => {
    if (!check) return;
    setMessage("");
    setBusy(true);
    const r = await sendScreenshot(userId, check.poster_id, picked);
    setBusy(false);
    if (!r.ok) {
      setTone("error");
      setMessage(r.message);
      return;
    }
    if (r.status === null) return; // closed the gallery
    setTone("info");
    setMessage(WAIT_NOTE);
    await load(true);
  };

  const hasPoster = !!check && check.state === "round2";

  return (
    <>
      <View style={styles.topRow}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => load(true)} accessibilityRole="button" accessibilityLabel="Reload" hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="refresh" size={22} color={colors.text} />
        </Pressable>
      </View>
      <Text style={styles.cardTitle}>
        {platform} · @{account.handle.replace(/^@/, "")}
      </Text>
      {check && <ProgressPill label={pill.label} fraction={pill.fraction} />}
      {loading && !check ? (
        <SkeletonCard lines={4} />
      ) : (
        <>
          {(!check || check.state === "round1_start") && (
            <Card style={styles.card}>
              <View style={styles.startHead}>
                <ServiceTile id={account.platform} size={44} label={platform} />
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{check ? "Start round 1 again" : "Two quick rounds"}</Text>
                  <Text style={styles.meta}>About 5 minutes of your time each, with a day of waiting in between.</Text>
                </View>
              </View>
              <HowStep
                icon={asPost ? "person-circle-outline" : "stats-chart-outline"}
                title={asPost ? (asIg ? "Round 1: your profile and dashboard" : asTt ? "Round 1: your profile and TikTok Studio" : "Round 1: your profile") : "Round 1: your own story"}
                text={
                  asPost
                    ? asIg
                      ? "Send two screenshots: your profile (with your followers) and your Professional Dashboard for the last 30 days (with Views, Viewers and Views by content type)."
                      : asTt
                        ? "Send two screenshots together: your profile (followers and the views on your recent posts) and TikTok Studio, Analytics, Overview, last 28 days (Post views)."
                        : "Send a screenshot of your profile, with your followers and the views on your recent posts."
                    : "Send a screenshot of the views on your own story, after it has been up for at least 23 hours."
                }
              />
              <HowStep
                icon="document-text-outline"
                title="Round 2: the ABBA poster"
                text={
                  asPost
                    ? "As soon as round 1 is accepted you get your poster. Post it, keep it up at least 24 hours, then send a screenshot of the opened post. You can delete it after that."
                    : "As soon as round 1 is accepted you get your poster. Post it as a story, leave it up for 24 hours, and send a screenshot of its views."
                }
              />
              <HowStep icon="shield-checkmark-outline" title="We check it" text="Real, accepted views raise your Lumens and rank, and get you better offers. We re-check every 6 weeks." />
              <FormMessage message={message} tone={tone} />
              <Button title="Start round 1" loading={busy} onPress={getNew} />
            </Card>
          )}

          {check?.state === "round1" && (
            <Card style={styles.card}>
              <View style={styles.histHead}>
                <Text style={styles.cardTitle}>{asIg ? (picked === "dashboard" ? "Round 1: your dashboard (2 of 2)" : "Round 1: your profile (1 of 2)") : asTt ? (picked === "studio" ? "Round 1: TikTok Studio (2 of 2)" : "Round 1: your profile (1 of 2)") : asPost ? "Round 1: your profile" : "Round 1: your own story"}</Text>
                <InfoButton open={info === picked} onPress={() => toggleInfo(picked)} />
              </View>
              {info === picked && guide(picked)}
              {asIg && picked === "dashboard" ? (
                <Text style={styles.body}>
                  Open your Professional dashboard, go to Performance, choose All content and 30 days, and take a screenshot. Views, Viewers and Views by
                  content type must all show. Once it is accepted, your ABBA poster is ready right away.
                </Text>
              ) : asTt && picked === "studio" ? (
                <Text style={styles.body}>
                  Open TikTok Studio, go to Analytics and the Overview tab, choose the last 28 days, and take a screenshot. Post views and the dates must
                  show. Once it is accepted, your ABBA poster is ready right away.
                </Text>
              ) : asTt ? (
                <Text style={styles.body}>
                  Open your TikTok profile and take a screenshot that shows your name, your followers and your recent posts with their views. Scroll so
                  at least 6 posts that are not pinned show (pinned posts have a Pinned tag, they do not count). You can send this and your TikTok Studio
                  screenshot one after the other.
                </Text>
              ) : asIg ? (
                <Text style={styles.body}>
                  Open your {platform === "Instagram" ? "Instagram" : platform} profile and take a screenshot that shows your name and your followers. The next
                  step is your dashboard.
                </Text>
              ) : asPost ? (
                <Text style={styles.body}>
                  Open your {platform} profile and take a screenshot. It must show your name, your followers and the views on your recent posts (
                  {platform === "X" ? "3 or more is best" : "6 or more is best"}; if you have fewer, show what you have). Once it is accepted, your ABBA
                  poster is ready right away.
                </Text>
              ) : (
                <Text style={styles.body}>
                  Use one of your own stories (not the ABBA poster). Post one now if you do not have one. When it has been up for at least 23 hours,
                  open its viewers and take a screenshot that shows how long ago it was posted and the number of views. Once it is accepted, your ABBA
                  poster is ready right away.
                </Text>
              )}
              {!asPost ? <Text style={styles.meta}>Too early? No problem. We will ask you to come back, and it does not count as a try.</Text> : null}
            </Card>
          )}

          {check?.state === "ready2" && (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Round 1 is accepted</Text>
              <Text style={styles.body}>
                {asPost
                  ? "Now get your ABBA poster and post it as a normal post. Keep it up for at least 24 hours, then send one screenshot of the opened post."
                  : "Now get your ABBA poster and post it as a story. Leave it up for 24 hours, then send one screenshot of its views."}
              </Text>
              <FormMessage message={message} tone={tone} />
              <Button title="Get my ABBA poster" loading={busy} onPress={getNew} />
            </Card>
          )}

          {check?.state === "review" && (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>All sent</Text>
              <Text style={styles.body}>Thank you. We are checking your numbers. Your tier and rating come next.</Text>
            </Card>
          )}

          {hasPoster && check && (
            <>
              <Card style={styles.card}>
                <View style={styles.posterHead}>
                  <Image source={posterThumb} style={styles.posterThumb} resizeMode="cover" />
                  <View style={styles.posterInfo}>
                    <Text style={styles.cardTitle}>Your ABBA poster</Text>
                    <Text style={styles.meta}>Good until {posterDate(check.expires_at)}.</Text>
                    <Button title="Open my poster" onPress={openPoster} />
                  </View>
                </View>
              </Card>
              <Card style={styles.card}>
                <StepRow icon="download-outline" onPress={openPoster}>
                  1. Open your poster and take a screenshot. The code and the QR code on it are different for every Nova, so keep them in.
                </StepRow>
                <StepRow icon="megaphone-outline">
                  2. Post it on your {platform} {asPost ? "page as a normal post" : "story"} today. It is good until {posterDate(check.expires_at)}.
                </StepRow>
                <StepRow icon={asPost ? "document-text-outline" : "eye-outline"} done={boxDone(picked)} infoOpen={info === picked} onInfo={() => toggleInfo(picked)}>
                  {asPost
                    ? "3. Keep it up for at least 24 hours (after that you can keep it or delete it). Then open the post and send a screenshot of it. No views needed."
                    : "3. Leave it up for 24 hours. Around the 23 hour mark, before it disappears, send a screenshot of who viewed it, showing how long ago it was posted."}
                </StepRow>
                {info === picked && guide(picked)}
                <Text style={styles.meta}>Only send real screenshots. Edited or reused ones are rejected and lower your trust rating.</Text>
              </Card>
            </>
          )}

          {kinds.length > 0 && (
            <Card style={styles.card}>
              <View style={styles.histHead}>
                <Text style={styles.cardTitle}>Send a screenshot</Text>
                {check?.state === "round1" || hasPoster ? null : <InfoButton open={info === `send_${picked}`} onPress={() => toggleInfo(`send_${picked}`)} />}
              </View>
              {info === `send_${picked}` && guide(picked)}
              <Text style={styles.meta}>{kindInfo.help}</Text>
              {boxMessage ? <Text style={styles.body}>{boxMessage}</Text> : null}
              <FormMessage message={message} tone={tone} />
              {canSend && <Button title="Choose screenshot" loading={busy} onPress={send} />}
            </Card>
          )}

          {shots.filter((x) => SHOT_KINDS.some((k) => k.id === x.kind)).length > 0 && (
            <Card style={styles.card}>
              <Pressable
                onPress={() => setHistOpen((o) => !o)}
                accessibilityRole="button"
                accessibilityState={{ expanded: histOpen }}
                accessibilityLabel="Show or hide all logs"
                style={styles.logsHead}
              >
                <Ionicons name="time-outline" size={20} color={colors.textMuted} />
                <Text style={styles.logsTitle}>Logs</Text>
                <Text style={styles.logsCount}>{sentList.length}</Text>
                <View style={styles.flex} />
                <Ionicons name={histOpen ? "chevron-down" : "chevron-forward"} size={18} color={colors.iconMuted} />
              </Pressable>
              {histOpen && sentList.map((x) => (
                <View key={x.id}>
                  <Text style={styles.body}>
                    {SHOT_KINDS.find((k) => k.id === x.kind)?.label} · {OUTCOME_TEXT[x.outcome] ?? "Checking"}
                  </Text>
                  {x.note ? <Text style={styles.meta}>A person wrote: {x.note}</Text> : null}
                </View>
              ))}
              {checking && <Text style={styles.meta}>{WAIT_NOTE}</Text>}
            </Card>
          )}

          {check ? <RecheckAsk accountId={account.id} recheck={recheck} onAsked={onAsked} /> : null}
        </>
      )}
    </>
  );
}

const NOTICE_LOOK: Record<Notice["kind"], { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  warning: { icon: "alert-circle", color: gold },
  dropped: { icon: "trending-down", color: colors.danger },
  fake: { icon: "close-circle", color: colors.danger },
  recheck_approved: { icon: "checkmark-circle", color: colors.accent },
  recheck_declined: { icon: "close-circle", color: colors.textMuted },
};

// Short messages from ABBA about an account: a warning, a lowered level, or the answer to a re-check request.
function NoticeList({ notices }: { notices: Notice[] }) {
  return (
    <View style={styles.noticeBox}>
      {notices.map((n) => {
        const look = NOTICE_LOOK[n.kind] ?? NOTICE_LOOK.warning;
        return (
          <View key={`${n.kind}-${n.id}`} style={styles.noticeRow} accessible accessibilityLabel={`${platformLabel(n.service)}, ${n.handle}. ${n.message}`}>
            <View style={styles.noticeIcon}>
              <Ionicons name={look.icon} size={22} color={look.color} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.noticeHead} numberOfLines={1}>
                {platformLabel(n.service)} · @{n.handle.replace(/^@/, "")}
              </Text>
              <Text style={styles.noticeText} selectable>{n.message}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// "Ask for a re-check": a Nova who thinks the numbers no longer fit can ask early. A reason is needed, and a person answers.
function RecheckAsk({ accountId, recheck, onAsked }: { accountId: string; recheck?: Recheck; onAsked: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const send = async () => {
    if (busy) return;
    if (reason.trim().length < 10) {
      setMessage("Tell us why in a few words (at least 10 letters).");
      return;
    }
    setBusy(true);
    setMessage("");
    const r = await askRecheck(accountId, reason);
    setBusy(false);
    if (r.ok) {
      setReason("");
      setOpen(false);
      onAsked();
    } else {
      setMessage(r.message);
    }
  };

  const waiting = recheck?.status === "open";
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => !waiting && setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Ask for a re-check"
        style={styles.logsHead}
      >
        <Ionicons name="refresh-circle-outline" size={22} color={colors.textMuted} />
        <Text style={styles.logsTitle}>{waiting ? "Re-check requested" : "Ask for a re-check"}</Text>
        <View style={styles.flex} />
        {waiting ? <Ionicons name="time-outline" size={18} color={colors.iconMuted} /> : <Ionicons name={open ? "chevron-down" : "chevron-forward"} size={18} color={colors.iconMuted} />}
      </Pressable>
      {waiting ? <Text style={styles.meta} selectable>A person will answer soon. Your reason: {recheck?.reason}</Text> : null}
      {open && !waiting ? (
        <>
          <TextField
            label="Why do you want one now?"
            value={reason}
            onChangeText={setReason}
            maxLength={300}
            multiline
            placeholder="For example: my views grew a lot this month"
          />
          <FormMessage message={message} />
          <Button title="Send request" loading={busy} onPress={send} />
        </>
      ) : null}
    </Card>
  );
}

// Where the Nova is, as a pill with a progress bar under it.
function progressOf(c: Check | null): { label: string; fraction: number } {
  if (!c) return { label: "Round 1 of 2", fraction: 0.04 };
  switch (c.state) {
    case "round1_start":
      return { label: "Round 1 of 2", fraction: 0.04 };
    case "round1":
      return { label: "Round 1 of 2", fraction: 0.15 + (c.own_count > 0 ? 0.25 : 0) };
    case "ready2":
      return { label: "Round 2 of 2", fraction: 0.5 };
    case "round2":
      return { label: "Round 2 of 2", fraction: 0.6 + (c.views_count > 0 ? 0.25 : 0) };
    default:
      return { label: "Round 2 of 2", fraction: 1 };
  }
}

function ProgressPill({ label, fraction }: { label: string; fraction: number }) {
  return (
    <View style={styles.pillWrap}>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{label}</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%` }]} />
      </View>
    </View>
  );
}

// The small i. Tap it to open or close the guide under its heading.
function InfoButton({ open, onPress }: { open: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="How to take this screenshot" hitSlop={10}>
      <Ionicons name={open ? "information-circle" : "information-circle-outline"} size={24} color={colors.accent} />
    </Pressable>
  );
}

// The guide: a few short lines and an example picture of the app screen.
function GuidePanel({ service, kind, appName }: { service: string; kind: ShotKind; appName: string }) {
  const img = exampleImage(service, kind);
  return (
    <View style={styles.guide}>
      <Text style={styles.guideTitle}>How to take it</Text>
      {guideLines(service, kind, appName).map((l, i) => (
        <Text key={i} style={styles.body}>
          {i + 1}. {l}
        </Text>
      ))}
      {img ? (
        <>
          <Image source={img} style={styles.guideImg} resizeMode="contain" accessibilityLabel="Example screenshot" />
          <Text style={styles.meta}>Example. Your post will look different. Only the screen matters.</Text>
        </>
      ) : (
        <Text style={styles.meta}>An example picture for this app is coming soon.</Text>
      )}
    </View>
  );
}

// One step: an icon on the left, the words, and an arrow on the right when it can be tapped.
function StepRow({ icon, children, onPress, done, onInfo, infoOpen }: { icon: keyof typeof Ionicons.glyphMap; children: string | (string | number)[] | React.ReactNode; onPress?: () => void; done?: boolean; onInfo?: () => void; infoOpen?: boolean }) {
  const inner = (
    <View style={styles.stepRow}>
      <View style={styles.stepIcon}>
        <Ionicons name={done ? "checkmark-circle" : icon} size={20} color={colors.accent} />
      </View>
      <Text style={styles.stepText}>{children}</Text>
      {onInfo ? <InfoButton open={!!infoOpen} onPress={onInfo} /> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.iconMuted} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button">
      {inner}
    </Pressable>
  ) : (
    inner
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noticeBox: { gap: spacing.sm, padding: spacing.md, borderRadius: 20, borderCurve: "continuous", backgroundColor: colors.surface },
  noticeRow: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  noticeIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  noticeHead: { ...typography.label, color: colors.text },
  noticeText: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  startHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  verifiedPill: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 11, borderRadius: 16, backgroundColor: colors.surfaceRaised },
  verifiedPillText: { ...typography.label, color: colors.text },
  stepIcons: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: spacing.sm },
  stepIconWrap: { flexDirection: "row", alignItems: "center" },
  stepCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  stepLine: { width: 26, height: 2, backgroundColor: colors.borderStrong },
  listAction: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, height: 52, borderRadius: 26, backgroundColor: colors.accent },
  listActionText: { ...typography.label, fontSize: 16, fontWeight: "800", color: colors.onAccent },
  how: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  howIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  howTitle: { ...typography.label, color: colors.text },
  logsHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  logsTitle: { ...typography.label, fontSize: 16, color: colors.text },
  logsCount: { ...typography.caption, color: colors.textMuted, fontVariant: ["tabular-nums"] },
  posterHead: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  posterThumb: { width: 64, height: 86, borderRadius: 10, backgroundColor: colors.surfaceRaised },
  posterInfo: { flex: 1, gap: spacing.xs },
  stepRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  stepIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised },
  stepText: { flex: 1, ...typography.body, color: colors.textMuted },
  pillWrap: { gap: spacing.sm },
  pill: { alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.borderStrong },
  pillText: { ...typography.label, color: colors.text },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.skeleton, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  guide: { gap: spacing.sm, padding: spacing.md, borderRadius: 12, backgroundColor: colors.surfaceRaised },
  guideTitle: { ...typography.label, color: colors.accent },
  guideImg: { width: "100%", height: 380, borderRadius: 10, backgroundColor: "#000" },
  histHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: FLOAT_BAR_SPACE },
  title: {
    ...textOnArt,
    ...typography.title,
    color: colors.text,
    marginTop: spacing.md,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" }),
    fontSize: 36,
    fontWeight: "600",
    letterSpacing: 1.5,
  },
  hint: { ...textOnArt, ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  body: { ...typography.body, color: colors.textMuted },
  card: { gap: spacing.sm },
  cardTitle: { ...typography.label, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  link: { ...typography.label, color: colors.accent, textDecorationLine: "underline" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  topRow: { flexDirection: "row", justifyContent: "space-between" },
});
