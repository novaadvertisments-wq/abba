// Ambassador deals, part 1 (Day 28): long deals with 1 to 5 Novas. No payments yet: an accepted deal waits.
// The numbers here only PREVIEW the price (placeholders); the business's choice is stored as given.
import { platformLabel } from "./novaProfile";
import { SERVICE_PRICE_PER_LUMEN_GHS } from "./pricing";
import { supabase } from "./supabase";

export const AMBASSADOR_MONTHS = [3, 6, 12];
export const AMBASSADOR_POSTS_PER_MONTH = [2, 4, 8];
export const AMBASSADOR_SLOTS = [1, 2, 3, 4, 5];
export const AMBASSADOR_LUMENS = [1, 2, 3, 5, 10]; // reach per post
export const AMBASSADOR_DISCOUNT_PERCENT = 25; // placeholder
export const AMBASSADOR_EXCLUSIVE_PERCENT = 10; // placeholder: extra on the reduced price

// Services that can be ambassador services: the ones Novas can post on, except demonstrative ads.
export { BUNDLE_SERVICES as AMBASSADOR_SERVICES } from "./bundles";

// GHS for ONE post.
export function pricePerPostGhs(service: string, lumens: number, exclusive: boolean): number {
  const base = (SERVICE_PRICE_PER_LUMEN_GHS[service] ?? 200) * lumens * ((100 - AMBASSADOR_DISCOUNT_PERCENT) / 100);
  return Math.round(exclusive ? base * (1 + AMBASSADOR_EXCLUSIVE_PERCENT / 100) : base);
}

export const monthsLabel = (m: number) => `${m} months`;
export const ghs = (pesewas: number) => `₵${Math.round(pesewas / 100).toLocaleString("en-GH")}`;

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };
const friendly = (e: { code?: string; message?: string }): Failure => (e.code === "P0001" && e.message ? { ok: false, message: e.message } : FAIL);

export type NewAmbassador = {
  title: string; description: string; service: string; city: string; months: number; posts: number;
  slots: number; min_views: number; price_ghs_per_post: number; exclusive: boolean;
};

export async function createAmbassador(a: NewAmbassador): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("create_ambassador", {
      p_title: a.title, p_description: a.description, p_service: a.service, p_city: a.city, p_months: a.months, p_posts: a.posts,
      p_slots: a.slots, p_min_views: a.min_views, p_price_pesewas: a.price_ghs_per_post * 100, p_exclusive: a.exclusive,
    });
    return error ? friendly(error) : { ok: true };
  } catch { return FAIL; }
}

export type BusinessAmbassador = {
  id: string; title: string; service: string; months: number; posts_each: number; slots: number; price_per_post_pesewas: number;
  exclusive: boolean; status: "open" | "filled" | "closed"; applicants: number; chosen: number; accepted: number; apply_until: string;
};
export type Applicant = { nova_id: string; handle: string; followers: number; avg_views: number; city: string; status: "applied" | "chosen" | "accepted"; created_at: string };

export async function loadMyAmbassadors(): Promise<{ ok: true; items: BusinessAmbassador[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("my_ambassadors");
    return error ? FAIL : { ok: true, items: (data ?? []) as BusinessAmbassador[] };
  } catch { return FAIL; }
}
export async function loadApplicants(offerId: string): Promise<{ ok: true; items: Applicant[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("ambassador_applicants", { p_offer: offerId });
    return error ? FAIL : { ok: true, items: (data ?? []) as Applicant[] };
  } catch { return FAIL; }
}

async function call(fn: string, args: Record<string, unknown>): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc(fn, args);
    return error ? friendly(error) : { ok: true };
  } catch { return FAIL; }
}
export const chooseAmbassador = (offerId: string, novaId: string) => call("choose_ambassador", { p_offer: offerId, p_nova: novaId });
export const closeAmbassador = (offerId: string) => call("close_ambassador", { p_offer: offerId });
export const applyAmbassador = (offerId: string) => call("apply_ambassador", { p_offer: offerId });
export const withdrawAmbassador = (offerId: string) => call("withdraw_ambassador", { p_offer: offerId });
export const respondAmbassador = (offerId: string, accept: boolean) => call("respond_ambassador", { p_offer: offerId, p_accept: accept });

export type NovaAmbassador = {
  id: string; title: string; description: string; business_name: string; service: string; city: string; months: number;
  posts_each: number; slots: number; spots_left: number; min_views: number; earn_per_post_pesewas: number; exclusive: boolean;
  apply_until: string; my_status: "applied" | "chosen" | "accepted" | "declined" | "withdrawn" | null;
};
export async function loadNovaAmbassadors(): Promise<{ ok: true; items: NovaAmbassador[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("ambassador_feed");
    return error ? FAIL : { ok: true, items: (data ?? []) as NovaAmbassador[] };
  } catch { return FAIL; }
}
export const serviceName = platformLabel;
