// Saved Novas ("work with them again") and the results screen after a deal.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Favourite = {
  nova_id: string; nova_name: string; city: string; deals: number; finished: number; promised_days: number; verified_days: number;
  views: number; spent_pesewas: number; cost_per_1000_pesewas: number | null; my_stars: number | null; last_deal: string | null; added_at: string;
};
export type WrapNova = {
  nova_id: string; nova: string; deals: number; finished: number; promised_days: number; verified_days: number; views: number;
  spent_pesewas: number; refunded_pesewas: number; cost_per_1000_pesewas: number | null; low_views: boolean; my_stars: number | null; saved: boolean;
};
export type WrapKind = "single" | "group" | "bundle" | "ambassador";
type Fail = { ok: false; message: string };
const FAIL: Fail = { ok: false, message: "Could not do that. Check your internet and try again." };

export async function loadFavourites(): Promise<{ ok: true; list: Favourite[] } | Fail> {
  try {
    const { data, error } = await supabase.rpc("my_favourites");
    if (error) return FAIL;
    return { ok: true, list: (data ?? []) as Favourite[] };
  } catch {
    return FAIL;
  }
}

export async function setFavourite(novaId: string, on: boolean): Promise<{ ok: true } | Fail> {
  try {
    const { error } = await supabase.rpc("set_favourite", { p_nova: novaId, p_on: on });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

export async function loadWrapup(kind: WrapKind, id: string): Promise<{ ok: true; novas: WrapNova[] } | Fail> {
  try {
    const { data, error } = await supabase.rpc("deal_wrapup", { p_kind: kind, p_id: id });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true, novas: ((data as { novas?: WrapNova[] } | null)?.novas ?? []) };
  } catch {
    return FAIL;
  }
}

// After posting a group or bundle: ask the database to place saved Novas first (and tell them about it).
export async function setDealFavsFirst(kind: "group" | "bundle", id: string | undefined, on: boolean): Promise<void> {
  if (!id || !on) return;
  for (let i = 0; i < 2; i++) {
    try {
      const { error } = await supabase.rpc("set_deal_favs_first", { p_kind: kind, p_id: id, p_on: on });
      if (!error) return;
    } catch {
      /* try again */
    }
  }
}

// How many Novas the business has saved (the forms only show "Saved Novas first" when this is above zero).
export function useFavouriteCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    loadFavourites().then((r) => { if (live && r.ok) setCount(r.list.length); });
    return () => { live = false; };
  }, []);
  return count;
}

export function useFavouriteIds() {
  const [ids, setIds] = useState<string[]>([]);
  const refresh = useCallback(async () => {
    const r = await loadFavourites();
    if (r.ok) setIds(r.list.map((f) => f.nova_id));
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return { ids, refresh };
}
