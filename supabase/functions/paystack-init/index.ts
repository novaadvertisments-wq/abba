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

    const { negotiation_id = null, group_id = null } = await req.json();
    const { data, error } = await sb.rpc('start_payment', { p_negotiation: negotiation_id, p_group: group_id });
    if (error) return json({ error: error.message }, 400);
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
