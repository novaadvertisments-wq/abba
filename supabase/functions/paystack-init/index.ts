// Business taps "Pay": the app calls this with the business's own login.
// The database decides the amount; the app can only say WHICH deal.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user?.email) return json({ error: 'Sign in first' }, 401);

    // Day 35: limits per person and per internet address, kept in the database (the secret key never leaves this function).
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const ip = (req.headers.get('cf-connecting-ip') ?? (req.headers.get('x-forwarded-for') ?? '').split(',')[0]).trim();
    const lim = async (key: string, max: number, secs: number) => {
      const r = await admin.rpc('rate_check', { p_key: key, p_max: max, p_seconds: secs });
      return !r.error && r.data === true; // if the check itself fails, refuse
    };
    if (!(await lim('pi-user:' + u.user.id, 20, 3600)) || (/^[0-9a-fA-F:.]{3,45}$/.test(ip) && !(await lim('pi-ip:' + ip, 60, 3600)))) {
      return json({ error: 'Too many tries. Please wait a little and try again.' }, 429);
    }

    const body = await req.json().catch(() => ({}));
    const isId = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v));
    const negotiation_id = body?.negotiation_id ?? null, group_id = body?.group_id ?? null, bundle_id = body?.bundle_id ?? null, ambassador_id = body?.ambassador_id ?? null;
    if (!isId(negotiation_id) || !isId(group_id) || !isId(bundle_id) || !isId(ambassador_id)) return json({ error: 'Something went wrong. Try again.' }, 400);
    const { data, error } = await sb.rpc('start_payment', { p_negotiation: negotiation_id, p_group: group_id, p_bundle: bundle_id, p_ambassador: ambassador_id });
    // Only sentences we wrote ourselves (code P0001) go back to the phone. Anything else could reveal how the database is built.
    if (error) return json({ error: error.code === 'P0001' && error.message ? error.message : 'Payment could not start. Try again.' }, 400);
    const pay = Array.isArray(data) ? data[0] : data;

    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: u.user.email,
        amount: Number(pay.amount_pesewas),   // pesewas
        currency: 'GHS',
        reference: pay.reference,
        channels: ['mobile_money', 'card'],
        callback_url: Deno.env.get('PAYMENT_RETURN_URL') ?? undefined,
      }),
    });
    const out = await res.json();
    if (!res.ok || !out?.status) return json({ error: 'Payment could not start. Try again.' }, 502);
    return json({ authorization_url: out.data.authorization_url, reference: pay.reference });
  } catch (_e) {
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
});
