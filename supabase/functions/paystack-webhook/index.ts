// Paystack calls this. Deploy with:  npx supabase functions deploy paystack-webhook --no-verify-jwt
// Rules: check the signature first, answer 200 fast, never trust the body for money:
// the database re-checks reference, amount and currency, and ignores repeats.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { verifyPaystack } from '../_shared/paystack-sig.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  const body = await req.text();
  const ok = await verifyPaystack(body, req.headers, {
    signing: Deno.env.get('PAYSTACK_WEBHOOK_SECRET') ?? undefined,
    secretKey: Deno.env.get('PAYSTACK_SECRET_KEY') ?? undefined,
  });
  if (!ok) return new Response('bad signature', { status: 401 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const ev = JSON.parse(body);
  const d = ev.data ?? {};
  const key = `${ev.event}:${d.id ?? d.reference ?? d.transfer_code ?? crypto.randomUUID()}`;

  let result = 'ignored';
  if (ev.event === 'charge.success') {
    const r = await sb.rpc('record_paystack_paid', { p_event_key: key, p_reference: d.reference, p_amount_pesewas: d.amount, p_currency: d.currency, p_txn_id: String(d.id ?? '') });
    result = r.error ? 'error:' + r.error.message : String(r.data);
  } else if (ev.event === 'transfer.success' || ev.event === 'transfer.failed' || ev.event === 'transfer.reversed') {
    const r = await sb.rpc('record_transfer_result', { p_event_key: key, p_transfer_reference: d.reference, p_result: ev.event.split('.')[1] });
    result = r.error ? 'error:' + r.error.message : String(r.data);
  }
  // 200 for everything we understood or can safely ignore; 500 only if our database failed so Paystack retries
  return new Response(result.startsWith('error:') ? 'retry' : 'ok', { status: result.startsWith('error:') ? 500 : 200 });
});
