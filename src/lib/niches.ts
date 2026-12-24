// What a Nova posts about, and who a deal is for. The list is checked again by the database.
import { useState } from "react";

import { supabase } from "@/lib/supabase";

export const NICHES: { id: string; label: string }[] = [
  { id: "food", label: "Food & drink" },
  { id: "fashion", label: "Fashion" },
  { id: "beauty", label: "Beauty" },
  { id: "lifestyle", label: "Lifestyle" },
  { id: "sports", label: "Sports & fitness" },
  { id: "music", label: "Music & entertainment" },
  { id: "comedy", label: "Comedy & skits" },
  { id: "tech", label: "Tech & gadgets" },
  { id: "education", label: "Education & tips" },
  { id: "events", label: "Events & nightlife" },
];
export const MAX_NICHES = 2;
export const nicheLabel = (id: string) => NICHES.find((n) => n.id === id)?.label ?? id;

export type MyNiches = { niches: string[]; general: boolean };

export async function loadMyNiches(): Promise<(MyNiches & { ok: true }) | { ok: false }> {
  try {
    const { data, error } = await supabase.rpc("my_niches");
    if (error || !data) return { ok: false };
    const d = data as { niches?: string[]; general?: boolean };
    return { ok: true, niches: d.niches ?? [], general: !!d.general };
  } catch {
    return { ok: false };
  }
}

export async function saveMyNiches(niches: string[], general: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await supabase.rpc("set_my_niches", { p_niches: niches, p_general: general });
    if (error) return { ok: false, message: error.code === "P0001" && error.message ? error.message : "Could not save that. Check your internet and try again." };
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not save that. Check your internet and try again." };
  }
}

export type DealKind = "offers" | "group_campaigns" | "bundles" | "ambassador_offers";

// Called right after a deal is created. An empty list means "Anyone". Tries twice, because a deal left unset would reach everyone.
export async function setDealNiches(kind: DealKind, id: string | undefined, niches: string[] | undefined): Promise<void> {
  if (!id || !niches || niches.length === 0) return;
  for (let i = 0; i < 2; i++) {
    try {
      const { error } = await supabase.rpc("set_deal_niches", { p_kind: kind, p_id: id, p_niches: niches });
      if (!error) return;
    } catch {
      /* try again */
    }
  }
}

// For the business forms. null = the business has not chosen yet (it must). An empty list = General (whoever is available).
export function useNicheChoice() {
  const [mine, setMine] = useState<string[] | null>(null);
  return { niches: mine, setNiches: (v: string[]) => setMine(v), reset: () => setMine(null) };
}
