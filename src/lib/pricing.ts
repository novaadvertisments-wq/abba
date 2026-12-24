// How the app suggests a price for an offer.
//
// PLACEHOLDER NUMBERS: the real prices will be set after market research.
// Change them here and the whole app follows.
//
// 1 lumen = 1,000 views (the average views of a story or post).
// The price is per platform, so advertising on 5 platforms costs more than
// advertising on 1, and a Nova is never paid the same for more work.

export const VIEWS_PER_LUMEN = 1000;

export const PRICE_PER_LUMEN_GHS = {
  single: 200, // one story service: GHS 200 for every 1,000 views (decided 23 Nov 2026)
  multi: 160, // each service in a bundle offer
};

// ---- Post services and demonstrative ads (decided 23 Nov 2026) ----
// Views are what ABBA rewards; followers only set the starting point. These numbers are for the owner to tweak.
// NOTHING here is ever explained to users in the app.
// Decided 1 Dec 2026: a typical post is seen by about 8% of the followers (800 views on 10,000 followers), the same yardstick the database uses.
// The price that matters is per 1,000 views (TikTok GHS 160). The base below is that price times the views of a typical 10,000-follower account.
export const NEUTRAL_VIEW_RATE = 0.08; // 800 views on 10,000 followers = multiplier 1.00
export const TIKTOK_PER_LUMEN_GHS = 160; // the anchor: GHS per 1,000 views for a typical TikTok account
export const POST_BASE_PER_10K_FOLLOWERS_GHS = (TIKTOK_PER_LUMEN_GHS * 10000 * NEUTRAL_VIEW_RATE) / 1000; // = 128
export const MULTIPLIER_FLOOR = 0.5;
export const MULTIPLIER_CAP = 2.5; // the highest multiplier for an ordinary account (same as the database)
export const SMALL_ACCOUNT_FOLLOWERS = 10000; // under this many followers an account is "small"
export const SMALL_ACCOUNT_MULTIPLIER_CAP = 2.5; // kept the same as the ordinary cap so the app and the database agree
export const MIN_POSTS_FOR_BOOST = 4; // fewer visible posts than this and the multiplier cannot go above 1.00
export const DEMO_MARKUP = 1.3; // demonstrative ads: the same price as the post service, plus 30% (decided 27 Nov 2026)

// Each service against TikTok posts (the highest): Instagram is 20% less, X is 35% less (changed from 30% on 27 Nov 2026).
// Instagram Reels are Instagram posts plus 10% (decided 1 Dec 2026). Demo ads add the markup on top.
export const REELS_MARKUP = 1.1;
export const POST_SERVICE_FACTOR: Record<string, number> = {
  tiktok: 1,
  instagram_post: 0.8,
  instagram_reel: 0.8 * REELS_MARKUP,
  x: 0.65,
  tiktok_demo: DEMO_MARKUP,
  instagram_demo: 0.8 * DEMO_MARKUP,
  x_demo: 0.65 * DEMO_MARKUP,
};

export function isPostPriced(service: string): boolean {
  return service in POST_SERVICE_FACTOR;
}

// The views multiplier: square root of (views per follower / 0.5), kept between the floor and the cap.
export function viewsMultiplier(followers: number, typicalViews: number, postsSeen: number = MIN_POSTS_FOR_BOOST): number {
  if (!(followers > 0)) return 1;
  const ratio = Math.max(typicalViews, 0) / followers;
  const cap = followers < SMALL_ACCOUNT_FOLLOWERS ? SMALL_ACCOUNT_MULTIPLIER_CAP : MULTIPLIER_CAP;
  let m = Math.min(cap, Math.max(MULTIPLIER_FLOOR, Math.sqrt(ratio / NEUTRAL_VIEW_RATE)));
  if (postsSeen < MIN_POSTS_FOR_BOOST) m = Math.min(m, 1);
  return m;
}

// What one post by this Nova is worth, in GHS, rounded to the nearest 5.
// typicalViews = the median of the posts visible on the profile screenshot.
export function postPriceGhs(service: string, followers: number, typicalViews: number, postsSeen: number = MIN_POSTS_FOR_BOOST): number {
  const factor = POST_SERVICE_FACTOR[service];
  if (!factor || !(followers > 0)) return 0;
  const raw = (followers / 10000) * POST_BASE_PER_10K_FOLLOWERS_GHS * viewsMultiplier(followers, typicalViews, postsSeen) * factor;
  return Math.round(raw / 5) * 5;
}

// PLACEHOLDER price of one lumen for each service, in GHS. Stories use the single price above.
// For post services and demo ads in an open offer, the price per lumen is the price of a typical (neutral) account:
// 800 GHS for 5,000 views is 160 per 1,000 views on TikTok.
const neutralPerLumen = (service: string) =>
  Math.round(((POST_BASE_PER_10K_FOLLOWERS_GHS * POST_SERVICE_FACTOR[service]) / (10000 * NEUTRAL_VIEW_RATE)) * VIEWS_PER_LUMEN);
export const SERVICE_PRICE_PER_LUMEN_GHS: Record<string, number> = {
  snapchat: 200,
  instagram: 200,
  whatsapp: 200,
  facebook: 200,
  tiktok: neutralPerLumen("tiktok"),
  instagram_post: neutralPerLumen("instagram_post"),
  instagram_reel: neutralPerLumen("instagram_reel"),
  x: neutralPerLumen("x"),
  tiktok_demo: neutralPerLumen("tiktok_demo"),
  instagram_demo: neutralPerLumen("instagram_demo"),
};
const pricePerLumen = (service: string, fallback: number) => SERVICE_PRICE_PER_LUMEN_GHS[service] ?? fallback;

export const LUMEN_OPTIONS = [1, 2, 3, 5, 10, 20];

export type OfferKind = "single" | "multi";

export function viewsFor(lumens: number): number {
  return lumens * VIEWS_PER_LUMEN;
}

// How long the advert must stay up. 1 = 24 hours.
export const DURATION_OPTIONS = [1, 3, 7, 14, 30];

// PLACEHOLDER: the price grows the longer the advert stays up.
export const DURATION_FACTOR: Record<number, number> = { 1: 1, 3: 1.5, 7: 2, 14: 3, 30: 5 };

export function durationLabel(days: number): string {
  return days === 1 ? "24 hours" : `${days} days`;
}

export function recommendPrice(
  lumens: number,
  kind: OfferKind,
  platformCount: number,
  durationDays: number = 1,
  services: string[] = [],
): number {
  const factor = DURATION_FACTOR[durationDays] ?? 1;
  if (kind === "multi") {
    // Each service in a multi-service offer is priced on its own, at the multi rate.
    const list = services.length >= 2 ? services : new Array(Math.max(platformCount, 2)).fill("");
    const perLumenTotal = list.reduce((sum, sv) => sum + pricePerLumen(sv, PRICE_PER_LUMEN_GHS.single) * (PRICE_PER_LUMEN_GHS.multi / PRICE_PER_LUMEN_GHS.single), 0);
    return Math.round(lumens * perLumenTotal * factor);
  }
  return Math.round(lumens * pricePerLumen(services[0] ?? "", PRICE_PER_LUMEN_GHS.single) * factor);
}

// A business can ask for the post to go up within this many days of agreeing (up to 30).
export const POST_WITHIN_OPTIONS = [3, 7, 14, 30];

// Each side may counter at most this many times per offer. (The database enforces it too.)
export const MAX_COUNTERS = 3;

// ---- Group campaigns (Day 10) ----
// Aba keeps this share of what the business pays; the Novas get the rest.
export const COMMISSION_PERCENT = 5;
export const GROUP_JOIN_OPTIONS = [3, 7, 14]; // days Novas have to join
export const GROUP_SIZE_OPTIONS = [3, 5, 10, 20, 30]; // most Novas
export const GROUP_MIN_VIEWS_OPTIONS = [0, 500, 1000, 5000, 10000]; // 0 = any
export const GROUP_LUMEN_OPTIONS = [5, 10, 20, 50, 100]; // quick picks; a business can type any number
export const GROUP_MIN_LUMENS = 5; // the smallest group campaign
export const GROUP_MARKUP_PERCENT = 20; // group campaigns cost 20% more per lumen (placeholder)

// The price of a lumen in a group campaign is FIXED: nobody types their own price. Each service has its own price per
// lumen (stories 200, TikTok posts 160, Instagram posts 128, X posts 104), plus the group markup and the length factor.
// PLACEHOLDER (keep in step with service_lumen_rate() in abba-day31-group-services.sql).
const GROUP_BASE_PER_LUMEN_GHS: Record<string, number> = { tiktok: 160, instagram_post: 128, x: 104 };
export const groupRate = (durationDays: number, service: string = "") =>
  Math.round(((GROUP_BASE_PER_LUMEN_GHS[service] ?? PRICE_PER_LUMEN_GHS.single) * (100 + GROUP_MARKUP_PERCENT) / 100) * (DURATION_FACTOR[durationDays] ?? 1));

// The most the business can be charged: every lumen at the fixed rate.
export const groupMaxCost = (lumens: number, durationDays: number, service: string = "") => lumens * groupRate(durationDays, service);

// What a Nova earns per lumen of their reach, after Aba's cut (rounded down).
export const novaRate = (rate: number) => Math.floor((rate * (100 - COMMISSION_PERCENT)) / 100);
