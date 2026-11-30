// The open chat for demonstrative ads (Day 24). Only for agreed deals on a demonstrative ad service.
import { supabase } from "./supabase";

export type ChatMessage = { id: string; mine: boolean; body: string; created_at: string };
type Failure = { ok: false; message: string };
const FAIL: Failure = { ok: false, message: "Something went wrong. Check your internet and try again." };

// novaId is only passed by the business; a Nova leaves it out.
export async function loadMessages(offerId: string, novaId?: string): Promise<{ ok: true; messages: ChatMessage[] } | Failure> {
  try {
    const { data, error } = await supabase.rpc("deal_messages_of", { p_offer: offerId, p_nova: novaId ?? null });
    if (error) return FAIL;
    return { ok: true, messages: (data ?? []) as ChatMessage[] };
  } catch {
    return FAIL;
  }
}

export async function sendMessage(offerId: string, body: string, novaId?: string): Promise<{ ok: true } | Failure> {
  try {
    const { error } = await supabase.rpc("send_deal_message", { p_offer: offerId, p_nova: novaId ?? null, p_body: body });
    if (error) return error.code === "P0001" && error.message ? { ok: false, message: error.message } : FAIL;
    return { ok: true };
  } catch {
    return FAIL;
  }
}

export const isDemoService = (platforms: string[]) => platforms.some((p) => p === "instagram_demo" || p === "tiktok_demo");

export const CONTACT_BLOCKED = "Phone numbers, emails and links cannot be sent in this chat. Keep the details in the deal.";

// The same check the database makes, so the person is told before sending.
export function hasContactDetails(t: string): boolean {
  return /(\d[ .()+-]*){7,}/.test(t) || /[a-z0-9._%+-]+@[a-z0-9.-]+/i.test(t) || /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|gh|me|link|co)\b)/i.test(t) || /(^|\s)@\w{3,}/.test(t);
}
