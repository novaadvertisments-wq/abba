// Admin only: who cancels a lot, and phones, mobile money numbers or social accounts shared by several people.
import { supabase } from "./supabase";

export type Shared = { kind: string; detail: string; accounts: number; names: string };
export type Canceller = { user_id: string; name: string; role: string; cancels_90d: number; after_payment: number };
export type PlaceFlag = { user_id: string; name: string; role: string; changes_7d: number; cities_7d: number; fastest_kmh: number; last_city: string };
const FAIL = { ok: false as const, message: "Something went wrong. Check your internet and try again." };

export async function loadWatch(): Promise<{ ok: true; shared: Shared[]; cancels: Canceller[]; places: PlaceFlag[] } | { ok: false; message: string }> {
  try {
    const [a, b, c] = await Promise.all([supabase.rpc("admin_shared_identities"), supabase.rpc("admin_cancels"), supabase.rpc("admin_place_flags")]);
    if (a.error || b.error) return { ok: false, message: (a.error ?? b.error)?.message ?? FAIL.message };
    return { ok: true, shared: (a.data ?? []) as Shared[], cancels: (b.data ?? []) as Canceller[], places: (c.error ? [] : c.data ?? []) as PlaceFlag[] };
  } catch {
    return FAIL;
  }
}
