// "How payments work": the wording a person must accept, kept on the server with its version.
import { supabase } from "./supabase";

export type MyTerms = {
  kind: "business" | "nova";
  version: number;
  title: string;
  body: string;
  published: boolean; // false while ABBA is still finishing the wording
  accepted: boolean;
  accepted_at: string | null;
  missing: number;
};
type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

export async function loadMyTerms(): Promise<{ ok: true; terms: MyTerms | null } | Failure> {
  try {
    const { data, error } = await supabase.rpc("my_terms");
    if (error) return FAIL;
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, terms: (row as MyTerms) ?? null };
  } catch {
    return FAIL;
  }
}

export async function acceptTerms(): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("accept_terms");
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

// ---- admin
export type TermsAdmin = {
  values: Record<string, string>;
  fee: string;
  business: { published: string; accepted: string; blanks: number; outOfDate: boolean };
  nova: { published: string; accepted: string; blanks: number; outOfDate: boolean };
};

export async function loadTermsAdmin(): Promise<{ ok: true; data: TermsAdmin } | Failure> {
  try {
    const { data, error } = await supabase.rpc("admin_terms_status");
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    const rows = (data ?? []) as { item: string; key: string; value: string }[];
    const get = (item: string, key: string) => rows.find((r) => r.item === item && r.key === key)?.value ?? "";
    const part = (k: string) => ({
      published: get("published", k),
      accepted: get("accepted", k),
      blanks: Number(get("blanks", k) || 0),
      outOfDate: get("out_of_date", k) === "true",
    });
    const values: Record<string, string> = {};
    rows.filter((r) => r.item === "value").forEach((r) => (values[r.key] = r.value));
    return { ok: true, data: { values, fee: get("fee", "fee_pct"), business: part("business"), nova: part("nova") } };
  } catch {
    return FAIL;
  }
}

export async function setTermsValue(key: string, value: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("admin_set_terms_value", { p_key: key, p_value: value });
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

export async function publishTerms(): Promise<{ ok: true; count: number } | Failure> {
  try {
    const { data, error } = await supabase.rpc("admin_publish_terms");
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true, count: Number(data ?? 0) };
  } catch {
    return FAIL;
  }
}
