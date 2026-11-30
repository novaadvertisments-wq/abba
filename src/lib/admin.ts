// The admin dashboard (Day 30). The database decides who is an admin; the app only asks.
import { supabase } from "./supabase";

export async function isAdmin(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("is_admin");
    return !error && data === true;
  } catch {
    return false;
  }
}

export type Overview = Record<
  "users" | "new_users_7d" | "businesses" | "novas" | "accounts" | "verified" | "offers_open" | "offers_total" | "deals_agreed" | "groups" | "bundles" | "ambassadors" | "messages_today" | "ratings",
  number | null
>;

export type AdminUser = { id: string; email: string; role: "business" | "nova" | "both" | "new"; name: string; city: string; created_at: string; last_seen: string | null };

type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

export async function loadOverview(): Promise<{ ok: true; data: Overview } | Failure> {
  try {
    const { data, error } = await supabase.rpc("admin_overview");
    return error ? FAIL : { ok: true, data: data as Overview };
  } catch {
    return FAIL;
  }
}

export async function loadAdminUsers(search: string): Promise<{ ok: true; users: AdminUser[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("admin_users", { p_search: search, p_limit: 50 });
    return error ? FAIL : { ok: true, users: (data ?? []) as AdminUser[] };
  } catch {
    return FAIL;
  }
}
