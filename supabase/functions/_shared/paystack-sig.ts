// Checks that a webhook really came from Paystack. Pure function.
// New style: header "Paystack-Signature: t=<unix>,v1=<keyid>:<hexsig>"  (key = whsec_..., signs "<t>.<body>")
// Old style: header "X-Paystack-Signature: <hexsig>"                    (key = secret key, signs "<body>")
export async function hmacSha512Hex(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export async function verifyPaystack(
  body: string,
  headers: { get(n: string): string | null },
  secrets: { signing?: string; secretKey?: string },
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const modern = headers.get('paystack-signature');
  if (modern && secrets.signing) {
    const parts = Object.fromEntries(modern.split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; }));
    const t = Number(parts.t);
    const v1 = String(parts.v1 ?? '').split(':').pop() ?? '';
    if (!Number.isFinite(t) || Math.abs(nowSeconds - t) > 300) return false;
    return same(await hmacSha512Hex(secrets.signing, `${t}.${body}`), v1);
  }
  const legacy = headers.get('x-paystack-signature');
  if (legacy && secrets.secretKey) return same(await hmacSha512Hex(secrets.secretKey, body), legacy);
  return false;
}
