// Admin only: businesses that are quietly hidden because deals keep vanishing after a chat.
import { supabase } from "./supabase";

export type ShadowBan = { ban_id: string; user_id: string; business_name: string; reason: string; until_at: string | null; created_at: string; active: boolean; strikes: number };

export async function loadShadowBans(): Promise<{ ok: true; items: ShadowBan[] } | { ok: false; message: string }> {
  try {
    const { data, error } = await supabase.rpc("admin_shadow_bans");
    if (error) return { ok: false, message: error.message };
    return { ok: true, items: (data ?? []) as ShadowBan[] };
  } catch {
    return { ok: false, message: "Something went wrong. Check your internet and try again." };
  }
}

export async function liftShadowBan(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await supabase.rpc("admin_lift_shadow_ban", { p_ban: id });
    return error ? { ok: false, message: error.message } : { ok: true };
  } catch {
    return { ok: false, message: "Something went wrong. Check your internet and try again." };
  }
}
