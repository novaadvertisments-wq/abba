// Hidden ratings (Day 25): what you give stays hidden until the other side has rated too, or 14 days pass.
import { supabase } from "./supabase";

export type RatingState = {
  can_rate: boolean;
  i_rated: boolean;
  my_stars: number | null;
  revealed: boolean;
  their_stars: number | null;
  their_comment: string | null;
  days_left: number | null;
};

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

// novaId: the business passes the Nova's id; a Nova leaves it out.
export async function loadRatingState(offerId: string, novaId?: string): Promise<{ ok: true; state: RatingState | null } | Failure> {
  try {
    const { data, error } = await supabase.rpc("deal_rating_state", { p_offer: offerId, p_nova: novaId ?? null });
    if (error) return FAIL;
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, state: (row ?? null) as RatingState | null };
  } catch {
    return FAIL;
  }
}

// The Nova passes their own user id as novaId.
export async function giveRating(offerId: string, novaId: string, stars: number, comment: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("give_deal_rating", { p_offer: offerId, p_nova: novaId, p_stars: stars, p_comment: comment });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}
