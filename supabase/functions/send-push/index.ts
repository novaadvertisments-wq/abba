// ABBA Edge Function: send-push
// Sends the phone alerts that the database queued (table push_outbox). Called by a Database Webhook on every new row.
//
// Setup (once, in the Supabase dashboard):
//   1. Edge Functions > Deploy a new function > "Via Editor". Name it  send-push  and paste this whole file.
//   2. Edge Functions > Secrets: add  PUSH_WEBHOOK_SECRET  (any long random text you invent; keep it to yourself).
//   3. In the function's settings, switch "Verify JWT" OFF. The function checks the secret header itself.
//   4. Database > Webhooks > Create a new hook:  table push_outbox, event Insert, type Supabase Edge Function = send-push,
//      and add an HTTP header named  x-abba-secret  with the SAME value as PUSH_WEBHOOK_SECRET.
// The database keys (SUPABASE_URL and the secret key) are provided to the function automatically.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const EXPO_URL = "https://exp.host/--/api/v2/push/send";

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "";
  const given = req.headers.get("x-abba-secret") ?? "";
  if (!secret || !sameText(secret, given)) return new Response("no", { status: 401 });
  let row: { id?: number; user_id?: string; title?: string; body?: string; ref_id?: string | null } | undefined;
  try {
    const j = await req.json();
    row = j?.record;
  } catch {
    return new Response("bad", { status: 400 });
  }
  if (!row?.id || !row.user_id) return new Response("ok");

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: claimed } = await db.from("push_outbox").update({ sent_at: new Date().toISOString() }).eq("id", row.id).is("sent_at", null).select("id");
  if (!claimed || claimed.length === 0) return new Response("already sent");
  const { data: tokens } = await db.from("push_tokens").select("token").eq("user_id", row.user_id);
  if (!tokens || tokens.length === 0) return new Response("no phones");

  const messages = tokens.map((t: { token: string }) => ({
    to: t.token, title: String(row!.title ?? "ABBA").slice(0, 80), body: String(row!.body ?? "").slice(0, 160), sound: "default", channelId: "default",
  }));
  const res = await fetch(EXPO_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(messages) });
  try {
    const out = await res.json();
    const bad: string[] = [];
    (out?.data ?? []).forEach((r: { status?: string; details?: { error?: string } }, i: number) => {
      if (r?.status === "error" && r.details?.error === "DeviceNotRegistered") bad.push(tokens[i].token);
    });
    if (bad.length) await db.from("push_tokens").delete().in("token", bad);
  } catch { /* ignore */ }
  return new Response("sent");
});
