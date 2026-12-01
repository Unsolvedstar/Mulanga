// Mulanga Plus billing, through Paystack. The app calls this with an action:
//   checkout {plan}   -> a Paystack checkout link (the person pays on Paystack's own page)
//   verify {reference} -> confirms a payment after Paystack sends them back, and turns Plus on
//   manage            -> Paystack's page to cancel or change the card
//   cancel            -> stops renewing (used before an account is deleted)
// The Paystack secret key never leaves this function.
//
// Secrets: PAYSTACK_SECRET_KEY (sk_test_… or sk_live_…). Optional: SITE_URL, PAYSTACK_API.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SECRET = Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';
const API = Deno.env.get('PAYSTACK_API') ?? 'https://api.paystack.co';
const SITE = Deno.env.get('SITE_URL') ?? 'https://mulanga.vercel.app';
export const PLANS = {
  monthly: { name: 'Mulanga Plus Monthly', interval: 'monthly', amount: 5900 },   // R59.00
  yearly: { name: 'Mulanga Plus Yearly', interval: 'annually', amount: 49900 },   // R499.00
} as const;
type PlanKey = keyof typeof PLANS;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function paystack(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) throw new Error(body.message || `Paystack answered ${res.status}`);
  return body.data;
}

// Finds our plan on Paystack, creating it the first time.
const planCodes: Partial<Record<PlanKey, string>> = {};
async function planCode(key: PlanKey) {
  if (planCodes[key]) return planCodes[key]!;
  const want = PLANS[key];
  const list: Array<Record<string, unknown>> = await paystack('/plan?perPage=100');
  const found = list.find(p => p.name === want.name && p.amount === want.amount && p.interval === want.interval && !p.is_deleted);
  const code = found ? String(found.plan_code)
    : String((await paystack('/plan', { method: 'POST', body: JSON.stringify({ ...want, currency: 'ZAR' }) })).plan_code);
  return planCodes[key] = code;
}

export const periodEnd = (from: string | number | Date, plan: PlanKey) => {
  const d = new Date(from);
  if (plan === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(d.getUTCDate() + 1);   // a day's grace for the renewal to arrive
  return d.toISOString();
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  if (!SECRET) return reply(503, { error: 'Payments are not set up yet.' });

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user?.email) return reply(401, { error: 'Sign in first' });

  const body = await req.json().catch(() => ({}));
  const { data: mine } = await admin.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
  const active = mine && ['active', 'non-renewing', 'attention'].includes(mine.status) && Date.parse(mine.current_period_end) > Date.now();

  try {
    if (body.action === 'checkout') {
      const plan = body.plan as PlanKey;
      if (!(plan in PLANS)) return reply(400, { error: 'Choose monthly or yearly' });
      if (active) return reply(409, { error: 'Mulanga Plus is already active on your account.' });
      const tx = await paystack('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({
          email: user.email, amount: PLANS[plan].amount, currency: 'ZAR', plan: await planCode(plan),
          callback_url: `${SITE}/?paid=1`, metadata: { user_id: user.id, plan },
        }),
      });
      return reply(200, { url: tx.authorization_url, reference: tx.reference });
    }

    if (body.action === 'verify') {
      const reference = String(body.reference ?? '');
      if (!/^[\w.-]{1,100}$/.test(reference)) return reply(400, { error: 'Bad reference' });
      const tx = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
      const plan = tx?.metadata?.plan as PlanKey;
      // Only the person who started this payment can claim it.
      if (tx?.status !== 'success' || tx?.metadata?.user_id !== user.id || !(plan in PLANS)) return reply(400, { error: 'That payment was not completed.' });
      const { error } = await admin.rpc('record_payment', {
        p_user: user.id, p_customer: tx.customer?.customer_code ?? null, p_email: user.email, p_plan: plan, p_until: periodEnd(tx.paid_at ?? Date.now(), plan),
      });
      if (error) throw error;
      return reply(200, { ok: true });
    }

    if (body.action === 'manage') {
      if (!mine?.paystack_subscription) return reply(404, { error: 'Your subscription is still being set up. Try again in a minute.' });
      const link = await paystack(`/subscription/${encodeURIComponent(mine.paystack_subscription)}/manage/link`);
      return reply(200, { url: link.link });
    }

    if (body.action === 'cancel') {
      if (!mine?.paystack_subscription || !mine.paystack_email_token) return reply(200, { ok: true });
      await paystack('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: mine.paystack_subscription, token: mine.paystack_email_token }) });
      await admin.rpc('record_subscription', { p_customer: null, p_email: null, p_code: mine.paystack_subscription, p_token: null, p_status: 'non-renewing', p_plan: null, p_until: null });
      return reply(200, { ok: true });
    }

    return reply(400, { error: 'Unknown action' });
  } catch (e) {
    console.error('billing', body.action, e);
    return reply(502, { error: 'Could not reach Paystack. Please try again.' });
  }
});
