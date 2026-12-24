// Bundle deals (Day 22): the business picks a reach and a main service, Novas bid, ABBA fills each service.
// The numbers here only PREVIEW the split and price; the database (abba-day22-bundles.sql) is the source of truth.
import { PLATFORMS, platformLabel } from "./novaProfile";
import { SERVICE_PRICE_PER_LUMEN_GHS } from "./pricing";
import { setDealNiches } from "./niches";
import { supabase } from "./supabase";

export const BUNDLE_MIN_VIEWS = 10000;
export const BUNDLE_MAX_VIEWS = 40000;
export const BUNDLE_STEP_VIEWS = 5000;
export const BUNDLE_VIEW_OPTIONS = [10000, 15000, 20000, 25000, 30000, 35000, 40000];
export const BUNDLE_MAIN_WEIGHT = 4;
export const BUNDLE_OTHER_WEIGHT = 3;

// Services that may be bundled: stories, status and the post services that are open now.
export const BUNDLE_SERVICES = PLATFORMS.filter((p) => p.kind !== "demo" && !p.comingSoon).map((p) => p.id);

const round500 = (n: number) => Math.round(n / 500) * 500;

// How the reach is shared: the main service weighs 4, the others 3, rounded to 500, and the main takes any remainder.
export function splitViews(total: number, main: string, services: string[]): { service: string; views: number; isMain: boolean }[] {
  const wsum = services.reduce((a, s) => a + (s === main ? BUNDLE_MAIN_WEIGHT : BUNDLE_OTHER_WEIGHT), 0);
  const others = services
    .filter((s) => s !== main)
    .map((s) => ({ service: s, views: Math.max(500, round500((total * BUNDLE_OTHER_WEIGHT) / wsum)), isMain: false }));
  const mainViews = total - others.reduce((a, o) => a + o.views, 0);
  return [{ service: main, views: mainViews, isMain: true }, ...others];
}

// GHS. 1,000 views of a service cost its price per lumen.
export function bundlePriceGhs(total: number, main: string, services: string[]): number {
  return Math.round(
    splitViews(total, main, services).reduce((sum, s) => sum + (s.views / 1000) * (SERVICE_PRICE_PER_LUMEN_GHS[s.service] ?? 200), 0),
  );
}

export const viewsText = (v: number) => (v >= 1000 ? `${Number((v / 1000).toFixed(1))}K` : String(v));

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };
function friendly(error: { code?: string; message?: string }): Failure {
  if (error.code === "P0001" && error.message) return { ok: false, message: error.message };
  return FAIL;
}

export type NewBundle = {
  title: string;
  description: string;
  total_views: number;
  main: string;
  services: string[];
  city: string;
  radius_km?: number | null;
  niches?: string[];
  duration_days: number;
  post_within_days: number;
};

export async function createBundle(b: NewBundle): Promise<{ ok: true; id?: string } | Failure> {
  try {
    const { data, error } = await supabase.rpc("create_bundle", {
      p_title: b.title, p_description: b.description, p_total_views: b.total_views, p_main: b.main,
      p_services: b.services, p_city: b.city, p_radius: b.radius_km ?? null, p_duration: b.duration_days, p_post_within: b.post_within_days,
    });
    if (error) return friendly(error);
    const id = typeof data === "string" ? data : undefined;
    await setDealNiches("bundles", id, b.niches);
    return { ok: true, id };
  } catch {
    return FAIL;
  }
}

export type BusinessBundle = {
  id: string;
  title: string;
  total_views: number;
  main_service: string;
  services: string[];
  city: string;
  price_pesewas: number;
  filled_views: number;
  refund_pesewas: number;
  bid_closes_at: string;
  status: "bidding" | "running" | "cancelled" | "done";
  created_at: string;
};

export async function loadBusinessBundles(): Promise<{ ok: true; bundles: BusinessBundle[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("business_bundles");
    if (error) return FAIL;
    return { ok: true, bundles: (data ?? []) as BusinessBundle[] };
  } catch {
    return FAIL;
  }
}

export type NovaBundle = {
  bundle_id: string;
  slice_id: string;
  title: string;
  description: string;
  business_name: string;
  service: string;
  city: string;
  duration_days: number;
  post_within_days: number;
  closes_at: string;
  account_id: string;
  my_views: number;
  earn_pesewas: number;
  my_status: "bid" | "won" | "lost" | "dropped" | null;
};

export async function loadNovaBundles(): Promise<{ ok: true; bundles: NovaBundle[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("nova_bundles");
    if (error) return FAIL;
    return { ok: true, bundles: (data ?? []) as NovaBundle[] };
  } catch {
    return FAIL;
  }
}

export async function placeBid(sliceId: string, accountId: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("place_bid", { p_slice: sliceId, p_account: accountId });
    return error ? friendly(error) : { ok: true };
  } catch {
    return FAIL;
  }
}

export async function withdrawBid(sliceId: string, accountId: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("withdraw_bid", { p_slice: sliceId, p_account: accountId });
    return error ? friendly(error) : { ok: true };
  } catch {
    return FAIL;
  }
}

export const ghs = (pesewas: number) => `₵${Math.round(pesewas / 100).toLocaleString("en-GH")}`;
export const servicesLine = (services: string[]) => services.map(platformLabel).join(", ");

// "Open for 2 days" style text for the Nova side, in plain words.
export function closesText(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Closed";
  const h = Math.floor(ms / 3600000);
  if (h < 1) return "Closes in under an hour";
  if (h < 48) return `Closes in ${h} hours`;
  return `Closes in ${Math.floor(h / 24)} days`;
}
