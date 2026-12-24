// Day 44: cancelling an agreed deal. The database decides what is allowed and what happens to the money.
import { supabase } from "./supabase";

type Result = { ok: true; message: string } | { ok: false; message: string };
const FAIL: Result = { ok: false, message: "Something went wrong. Check your internet and try again." };

export async function cancelAsBusiness(negotiationId: string): Promise<Result> {
  try {
    const { data, error } = await supabase.rpc("cancel_deal", { p_negotiation: negotiationId, p_reason: "" });
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true, message: String(data ?? "Cancelled.") };
  } catch {
    return FAIL;
  }
}

export async function cancelAsNova(offerId: string): Promise<Result> {
  try {
    const { data, error } = await supabase.rpc("cancel_my_deal", { p_offer: offerId, p_reason: "" });
    if (error) return error.code === "P0001" ? { ok: false, message: error.message } : FAIL;
    return { ok: true, message: String(data ?? "Cancelled.") };
  } catch {
    return FAIL;
  }
}
