// Everything the "Find Novas" screen needs: posting offers, listing your own,
// and asking how many Novas match. Each function returns { ok: true, ... } or
// { ok: false, message }.
import * as Location from "expo-location";

import { setDealNiches } from "./niches";
import { supabase } from "./supabase";

export type Offer = {
  id: string;
  title: string;
  description: string;
  budget_ghs: number;
  platforms: string[];
  city: string;
  target_views: number;
  kind: "single" | "multi";
  post_within_days: number;
  duration_days: number;
  status: "open" | "closed" | "agreed" | "expired";
  created_at: string;
  expires_at?: string;
};

export type NewOffer = {
  title: string;
  description: string;
  budget_ghs: number;
  platforms: string[];
  city: string; // always empty now: the place comes from the business's verified GPS place
  radius_km?: number | null; // null = all of Ghana
  niches?: string[]; // who it is for; empty = anyone
  target_views: number;
  recommended_ghs: number;
  kind: "single" | "multi";
  post_within_days: number;
  duration_days: number;
};

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

export async function loadOffers(userId: string): Promise<{ ok: true; offers: Offer[] } | Failure> {
  try {
    // Offers nobody agreed to in time are marked expired first.
    await supabase.rpc("expire_offers");
    const { data, error } = await supabase
      .from("offers")
      .select("id, title, description, budget_ghs, platforms, city, target_views, kind, post_within_days, duration_days, status, created_at, expires_at")
      .eq("business_id", userId)
      .eq("hidden_by_business", false)
      .order("created_at", { ascending: false });
    if (error) return FAIL;
    return { ok: true, offers: (data ?? []) as Offer[] };
  } catch {
    return FAIL;
  }
}

export async function createOffer(userId: string, o: NewOffer): Promise<{ ok: true; id?: string } | Failure> {
  try {
    const { niches, ...row } = o;
    const { data, error } = await supabase.from("offers").insert({ business_id: userId, ...row }).select("id").single();
    // "P0001" is a message we wrote ourselves for the person to read (for example a daily limit).
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    const id = (data as { id?: string } | null)?.id;
    await setDealNiches("offers", id, niches);
    return { ok: true, id };
  } catch {
    return FAIL;
  }
}

// Takes a finished offer off the business's screen (it is hidden, not erased).
export async function hideOffer(id: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("hide_my_offer", { p_offer: id });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

export async function closeOffer(id: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.from("offers").update({ status: "closed" }).eq("id", id);
    return error ? FAIL : { ok: true };
  } catch {
    return FAIL;
  }
}

// Only a number comes back, never any names.
export async function countMatchingNovas(
  radiusKm: number | null,
  platforms: string[],
  kind: "single" | "multi",
  niches: string[] = [],
): Promise<number | null> {
  try {
    const { data, error } = await supabase.rpc("count_matching_novas", {
      p_radius: radiusKm,
      p_platforms: platforms,
      p_kind: kind,
      p_niches: niches,
    });
    if (error || typeof data !== "number") return null;
    return data;
  } catch {
    return null;
  }
}

// Asks the phone for permission to use the location. The position itself is
// NOT read or saved on Day 8; the live map on Day 9 is what will use it.
export type LocationState = "granted" | "denied" | "unavailable";

export async function checkLocation(): Promise<LocationState> {
  // Never let a slow or unanswered permission prompt hold the screen up.
  const giveUp = new Promise<LocationState>((resolve) => setTimeout(() => resolve("unavailable"), 8000));
  const ask = (async (): Promise<LocationState> => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      return perm.status === "granted" ? "granted" : "denied";
    } catch {
      return "unavailable";
    }
  })();
  return Promise.race([ask, giveUp]);
}

// Change an open offer's title and details. The price, platforms, city and timing stay as they are.
export async function editOffer(id: string, title: string, description: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("edit_offer", { p_offer: id, p_title: title, p_description: description });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

// Hand-off for "Post again": the Offers tab leaves a copy here and the Post tab picks it up.
let pendingOffer: Offer | null = null;
export const setPendingOffer = (o: Offer) => { pendingOffer = o; };
export const takePendingOffer = () => { const o = pendingOffer; pendingOffer = null; return o; };

// Hand-off for "Work with this Nova again": the new offer is offered to this Nova first.
export type Invite = { novaId: string; name: string };
let pendingInvite: Invite | null = null;
export const setPendingInvite = (i: Invite) => { pendingInvite = i; };
export const takePendingInvite = () => { const i = pendingInvite; pendingInvite = null; return i; };

export async function inviteNova(offerId: string, novaId: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("invite_nova", { p_offer: offerId, p_nova: novaId });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}
