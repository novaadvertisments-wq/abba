// ABBA Edge Function: purge-files
// Deletes deal files that should not be kept (finished deals, unused files, leftovers) and tells the database.
// The database decides WHAT is due (files_due_for_purge); this function only deletes those files.
//
// Setup (once, in the Supabase dashboard):
//   1. Edge Functions > Deploy a new function > "Via Editor". Name it  purge-files  and paste this whole file.
//   2. Edge Functions > Secrets: add  PURGE_SECRET  (any long random text you invent; keep it to yourself).
//   3. In the function's settings, switch "Verify JWT" OFF. The function checks the secret header itself.
//   4. Integrations > Cron > Create job: every 5 minutes (so proof screenshots go almost at once), type "Supabase Edge Function" = purge-files,
//      method POST, and add an HTTP header named  x-abba-secret  with the SAME value as PURGE_SECRET.
// The database keys (SUPABASE_URL and the secret key) are provided to the function automatically.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("PURGE_SECRET") ?? "";
  if (!secret || !sameText(secret, req.headers.get("x-abba-secret") ?? "")) return new Response("no", { status: 401 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const a = await db.rpc("files_due_for_purge");
  const b = await db.rpc("shots_due_for_purge");
  if (a.error || b.error) return new Response("could not list", { status: 500 });
  const due = [...((a.data ?? []) as { bucket: string; path: string }[]), ...((b.data ?? []) as { bucket: string; path: string }[])];
  const gone: string[] = [];
  for (const bucket of ["deal-files", "deal-previews", "verification-shots"]) {
    const paths = due.filter((d) => d.bucket === bucket).map((d) => d.path).slice(0, 500);
    for (let i = 0; i < paths.length; i += 100) {
      const chunk = paths.slice(i, i + 100);
      const { error: e } = await db.storage.from(bucket).remove(chunk);
      if (!e) gone.push(...chunk);
    }
  }
  if (gone.length) await db.rpc("mark_files_purged", { p_paths: gone });
  await db.rpc("run_offapp_check"); // quiet check for deals taken off the app; cheap to repeat
  return new Response(`removed ${gone.length}`);
});
