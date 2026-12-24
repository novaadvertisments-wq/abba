// Your verified place: it comes from the phone's GPS and is saved by ABBA (never typed).
import { locateMe } from "./gps";
import { supabase } from "./supabase";

export type MyPlace = { city: string; area: string; verified: boolean };
type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

export const RADIUS_OPTIONS = [5, 15, 30, 50] as const;

export async function loadMyPlace(): Promise<MyPlace | null> {
  try {
    const { data, error } = await supabase.rpc("my_place");
    if (error) return null;
    const row = Array.isArray(data) ? data[0] : data;
    return row ? { city: row.city ?? "", area: row.area ?? "", verified: !!row.verified } : { city: "", area: "", verified: false };
  } catch {
    return null;
  }
}

// Ask the phone where it is, then let ABBA check and save it.
export async function setPlaceFromGps(): Promise<{ ok: true; place: MyPlace } | Failure> {
  const got = await locateMe();
  if (!got.ok) return got;
  try {
    const { error } = await supabase.rpc("set_my_place", {
      p_lat: got.fix.lat, p_lng: got.fix.lng, p_city: got.fix.city, p_area: got.fix.area, p_mocked: got.fix.mocked, p_accuracy_m: got.fix.accuracy, p_fix_ms: got.fix.takenAt,
    });
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true, place: { city: got.fix.city, area: got.fix.area, verified: true } };
  } catch {
    return FAIL;
  }
}

export const placeText = (p: MyPlace | null) => (p?.verified ? [p.city, p.area].filter(Boolean).join(" · ") : "");
