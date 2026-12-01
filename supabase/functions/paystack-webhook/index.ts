// Receives Paystack's events about Mulanga Plus: payments, renewals, cancellations and failures.
// Every event must carry Paystack's signature (HMAC-SHA512 of the body with our secret key);
// anything else is refused, so nobody can fake a payment.
// In Paystack: Settings > API Keys & Webhooks > Webhook URL = <project>/functions/v1/paystack-webhook
import { createClient } from 'npm:@supabase/supabase-js@2';

const SECRET = Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const encode = (s: string) => new TextEncoder().encode(s);
async function signature(raw: string) {
  const key = await crypto.subtle.importKey('raw', encode(SECRET), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, encode(raw)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Compares without leaking, through timing, how much of a forged signature was right.
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

type Plan = 'monthly' | 'yearly';
const ours = (plan: { name?: unknown } | undefined) => typeof plan?.name === 'string' && plan.name.startsWith('Mulanga Plus');
const planOf = (plan: { interval?: unknown } | undefined): Plan => (plan?.interval === 'annually' ? 'yearly' : 'monthly');
const withGrace = (date: string | number | Date, days = 1) => { const d = new Date(date); d.setUTCDate(d.getUTCDate() + days); return d.toISOString(); };
const periodEnd = (from: string | number | Date, plan: Plan) => {
  const d = new Date(from);
  if (plan === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1);
  return withGrace(d);
};
const isUuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

async function rpc(fn: string, args: Record<string, unknown>) {
  const { error } = await admin.rpc(fn, args);
  if (error) throw error;
}

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  const raw = await req.text();
  if (raw.length > 200_000) return new Response('Too large', { status: 413 });
  const given = (req.headers.get('x-paystack-signature') ?? '').toLowerCase();
  if (!SECRET || !given || !same(given, await signature(raw))) return new Response('Invalid signature', { status: 401 });

  let event: { event?: string; data?: Record<string, any> };
  try { event = JSON.parse(raw); } catch { return new Response('Bad JSON', { status: 400 }); }
  const d = event.data ?? {};
  const customer = d.customer?.customer_code ?? null;
  const email = d.customer?.email ?? null;
  const subscription = (code: string | null, token: string | null, status: string | null, until: string | null) =>
    rpc('record_subscription', { p_customer: customer, p_email: email, p_code: code, p_token: token, p_status: status, p_plan: ours(d.plan) ? planOf(d.plan) : null, p_until: until });

  try {
    switch (event.event) {
      case 'charge.success': {
        if (!ours(d.plan)) break;   // not a Mulanga Plus payment
        const metadata = typeof d.metadata === 'object' && d.metadata ? d.metadata : {};
        await rpc('record_payment', {
          p_user: isUuid(metadata.user_id) ? metadata.user_id : null, p_customer: customer, p_email: email,
          p_plan: planOf(d.plan), p_until: periodEnd(d.paid_at ?? Date.now(), planOf(d.plan)),
        });
        break;
      }
      case 'subscription.create':
        if (!ours(d.plan)) break;
        await subscription(d.subscription_code ?? null, d.email_token ?? null, 'active', d.next_payment_date ? withGrace(d.next_payment_date) : null);
        break;
      case 'subscription.not_renew':
        await subscription(d.subscription_code ?? null, null, 'non-renewing', null);
        break;
      case 'subscription.disable':
        await subscription(d.subscription_code ?? null, null, 'cancelled', null);
        break;
      case 'invoice.payment_failed':
        await subscription(d.subscription?.subscription_code ?? null, null, 'attention', null);
        break;
    }
  } catch (e) {
    console.error('paystack-webhook', event.event, e);
    return new Response('Try again', { status: 500 });   // Paystack retries
  }
  return new Response('ok');
});
