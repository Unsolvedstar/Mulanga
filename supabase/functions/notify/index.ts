// Sends a notification to the partner of whoever calls it.
// The caller only names one of their own shared rows (or "join"); the message is built here,
// so nobody can make it send text of their choosing. Notes are never quoted, so nothing
// private shows on a lock screen.
//
// Secrets (set with `npx supabase secrets set`): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Only real push services, so this function cannot be used to call arbitrary addresses.
const PUSH_HOSTS = ['.googleapis.com', '.mozilla.com', '.mozaws.net', '.windows.com', '.apple.com'];
const isPushService = (endpoint: string) => {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && PUSH_HOSTS.some(h => url.hostname.endsWith(h));
  } catch { return false; }
};

const NOTE_TITLES: Record<string, string> = {
  love: 'sent you a love note 💌',
  thanks: 'sent you a thank-you',
  sorry: 'sent you an apology',
  talk: 'would like to talk',
};

const GAME_TITLES: Record<string, string> = { know: 'Know Me', match: 'This or That', bible: 'Bible Duel', four: 'Four in a Row' };

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user) return reply(401, { error: 'Sign in first' });

  const body = await req.json().catch(() => ({}));
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id || id.length > 120) return reply(400, { error: 'Bad request' });

  const { data: couple } = await admin.from('couples').select('id,partner_a,partner_b')
    .or(`partner_a.eq.${user.id},partner_b.eq.${user.id}`).maybeSingle();
  if (!couple?.partner_b) return reply(200, { sent: 0 });
  const partner = couple.partner_a === user.id ? couple.partner_b : couple.partner_a;

  const fetchRow = async (rowId: string) => (await admin.from('shared').select('data,author,updated_at')
    .eq('couple_id', couple.id).eq('id', rowId).maybeSingle()).data;
  const row = async (rowId: string) => (await fetchRow(rowId))?.data;
  const name = String((await row(`p:${user.id}:name`))?.name || 'Your partner').slice(0, 40);

  let message: { title: string; body: string; url: string; tag: string } | null = null;
  let version = '';   // which change this is about; each change notifies only once
  if (id === 'join') {
    if (couple.partner_b !== user.id) return reply(400, { error: 'Only the partner who joined can announce it' });
    version = couple.id;
    message = { title: `${name} joined you on Mulanga`, body: 'Your shared space is ready.', url: '#us', tag: 'join' };
  } else if (id.startsWith('game:') || id === 'dice') {
    // Shared rows: only announce a change the caller made.
    const shared = await fetchRow(id);
    if (!shared || shared.author !== user.id) return reply(400, { error: 'Not your change' });
    version = shared.updated_at;
    const g = shared.data, title = GAME_TITLES[g?.type] || 'a game';
    if (id === 'dice') message = { title: `${name} rolled the love dice 🎲`, body: 'See what it says.', url: '#games', tag: 'dice' };
    else if (g?.type === 'four' && g.last >= 0) {
      message = g.winner
        ? { title: g.winner === 'draw' ? `Your game with ${name} is a draw` : `${name} won Four in a Row`, body: 'Open it to see your love dare.', url: '#games', tag: id }
        : { title: `Your move!`, body: `${name} played in Four in a Row.`, url: '#games', tag: id };
    } else message = { title: `${name} challenged you to ${title}`, body: 'Play from wherever you are.', url: '#games', tag: id };
  } else if (id === 'visit') {
    // Shared by both; only the one who set it last may announce it.
    const visit = await fetchRow('visit');
    if (!visit || visit.author !== user.id) return reply(400, { error: 'Not your change' });
    version = visit.updated_at;
    message = { title: `${name} set the date for your next visit`, body: 'The countdown has started.', url: '#us', tag: 'visit' };
  } else {
    if (!id.startsWith(`p:${user.id}:`)) return reply(400, { error: 'Not your row' });
    const found = await fetchRow(id);
    if (!found) return reply(404, { error: 'Not found' });
    const data = found.data;
    version = found.updated_at;
    const kind = id.split(':')[2];
    if (kind === 'note') {
      message = { title: `${name} ${NOTE_TITLES[data.kind] || 'sent you a note'}`, body: 'Open Mulanga to read it.', url: '#us', tag: id };
    } else if (kind === 'mood' && data.need) {
      message = { title: `${name} checked in`, body: `Today they need: ${String(data.need).toLowerCase().slice(0, 60)}`, url: '#us', tag: 'mood' };
    } else if (kind === 'answer') {
      message = { title: `${name} answered today's question`, body: 'Answer too, to see what they said.', url: '#us', tag: 'answer' };
    } else if (kind === 'week') {
      message = { title: `${name} looked back on your week`, body: 'Did you keep your promises? Add your side.', url: '#covenant', tag: 'week' };
    } else if (kind === 'promises') {
      message = { title: `${name} updated their promises`, body: 'Read them, then sign your covenant again.', url: '#covenant', tag: 'promises' };
    } else if (kind === 'play') {
      const gid = id.split(':')[3];
      const game = (await row(`game:${gid}`)) || {};
      const theirs = await row(`p:${partner}:play:${gid}`);
      message = theirs?.done
        ? { title: `The results are in: ${GAME_TITLES[game.type] || 'your game'}`, body: `See who won, and the love dare.`, url: '#games', tag: `game:${gid}` }
        : { title: `${name} played ${GAME_TITLES[game.type] || 'a game'}`, body: 'Your turn! Play to see the results.', url: '#games', tag: `game:${gid}` };
    } else if (kind === 'seal') {
      message = { title: `${name} signed your covenant ✍️`, body: 'Open it to read their promises.', url: '#covenant', tag: 'seal' };
    }
  }
  if (!message) return reply(200, { sent: 0 });

  // Once per change, and at most 60 an hour per sender, so nobody can flood their partner's phone.
  const { data: fresh, error: claimError } = await admin.rpc('claim_notification', { sender: user.id, row_key: id, version: String(version) });
  if (claimError) { console.error('claim failed', claimError); return reply(500, { error: 'Try again later' }); }
  if (!fresh) return reply(200, { sent: 0, skipped: true });

  const { data: phones } = await admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_id', partner);
  let sent = 0;
  for (const phone of phones ?? []) {
    if (!isPushService(phone.endpoint)) continue;
    try {
      await webpush.sendNotification(
        { endpoint: phone.endpoint, keys: { p256dh: phone.p256dh, auth: phone.auth } },
        JSON.stringify(message), { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // The phone unsubscribed or the app was removed: forget it.
      if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('endpoint', phone.endpoint);
      else console.error('Push failed', status, e);
    }
  }
  return reply(200, { sent });
});
