// "Us": the space two people share. Their covenant, daily check-ins, a question a day,
// notes, shared dreams and date plans. It needs an account, because the other person reads it.
// Shared rows live online in the "shared" table, which only the two partners can reach
// (see supabase/schema.sql). A row whose id starts with "p:<user id>:" belongs to that
// partner and only they can change it. The last copy is kept on the device for offline reading.

const QUESTIONS = [
  'What is one small thing I do that makes you feel loved?',
  'What is a memory of us that you return to often?',
  'What are you looking forward to this month?',
  'When did you first know you wanted to be with me?',
  'What is something you wish we did more often?',
  'What made you laugh this week?',
  'What is a dream you have not told many people?',
  'How do you like to be comforted when you are sad?',
  'What did your family teach you about love?',
  'Where would you love us to travel together, and why there?',
  'What is something you are proud of me for?',
  'What is one way I could support you better this week?',
  'What song reminds you of us?',
  'What does a perfect lazy Sunday look like to you?',
  'What is a habit of mine you secretly find cute?',
  'What scares you about the future, and what excites you?',
  'Which of our little traditions do you love most?',
  'What would you like our home to feel like?',
  'What is something new you would like us to try together?',
  'When do you feel closest to me?',
  'What is a promise you want us to make for this year?',
  'What is something you need to hear from me more often?',
  'What is your favourite thing about our friendship?',
  'If we had a free day and no money worries, what would we do?',
  'What has been hard for you lately that I might not see?',
  'What is one thing you have learned from me?',
  'What does respect look like to you in a relationship?',
  'What is your favourite meal we have shared?',
  'How do you want us to handle disagreements?',
  'What three words would you use to describe us?',
  'What would you like us to be known for as a couple?',
  'What is a small win from today?',
  'Who is a couple you admire, and what do they do well?',
  'What do you hope people learn from watching us?',
  'What are you grateful for in our relationship right now?',
  'What did you need as a child that you still need sometimes?',
  'What is your idea of a romantic gesture?',
  'What part of your day do you most want to share with me?',
  'Is there something you would like to forgive or let go of?',
  'How could we make our mornings or evenings better together?',
  'What money goal would you love us to reach together?',
  'What is something about your faith or values you want me to understand?',
  'What is your favourite photo of us, and why?',
  'What makes you feel safe with me?',
  'What do you want more of this year: rest, adventure or growth?',
  'What would you write in a letter to us ten years from now?',
  'What is a compliment you have never forgotten?',
  'What do we do better now than we did a year ago?',
  'What would make this weekend special for you?',
  'What would you like me to ask you about more often?',
];

const PROMISE_IDEAS = [
  'I will speak kindly to you, even when I am upset.',
  'I will listen to understand, not to win.',
  'I will tell you the truth, gently.',
  'I will make time for just us every week.',
  'I will celebrate your wins as if they were mine.',
  'I will apologise when I am wrong, and mean it.',
  'I will protect your name when you are not in the room.',
  'I will support your dreams, even the ones that scare me.',
  'I will keep choosing you on the ordinary days.',
  'I will be honest about money and plan with you.',
  'I will ask for what I need instead of expecting you to guess.',
  'I will keep your secrets safe.',
  'I will keep growing, so you get the best of me.',
];

const DATE_IDEAS = [
  ['Sunset walk with your phones left at home', 'free'],
  ['Stargazing from the stoep or a rooftop', 'free'],
  ['Make a playlist of your songs and dance in the lounge', 'free'],
  ['Plan your dream holiday together, budget and all', 'free'],
  ['Look through old photos and tell the stories behind them', 'free'],
  ['Games night: cards, a board game, or a quiz about each other', 'free'],
  ['Go for a hike and take a photo at the top', 'free'],
  ['Write each other letters and read them aloud', 'free'],
  ['Watch the sunrise with coffee in a flask', 'free'],
  ['Visit a free museum or gallery and pick a favourite piece each', 'free'],
  ['Volunteer together for an afternoon', 'free'],
  ['Movie night with a theme, snacks and a dress code', 'free'],
  ['Cook a meal neither of you has made before', 'little'],
  ['Picnic in the park with food made at home', 'little'],
  ['Breakfast in bed, taking turns to make it', 'little'],
  ['Visit a local market and choose ingredients for dinner', 'little'],
  ['A braai for two', 'little'],
  ['Try a new coffee shop and rate it together', 'little'],
  ['Ice cream and a drive somewhere you have never been', 'little'],
  ['Recreate your first date', 'little'],
  ['Bake something together and deliver half to a friend', 'little'],
  ['A day at the beach or a dam', 'little'],
  ['Take a dance class', 'treat'],
  ['Dinner at the restaurant you have been saving for', 'treat'],
  ['A spa day or massages', 'treat'],
  ['A night away somewhere close by', 'treat'],
  ['A concert or a comedy show', 'treat'],
  ['A farm day out or a wine tasting', 'treat'],
  ['A pottery or painting class for two', 'treat'],
].map(([text, cost]) => ({ text, cost }));

const COSTS = { any: 'Any budget', free: 'Free', little: 'A little money', treat: 'A treat' };
const MOODS = [['😔', 'low'], ['😕', 'unsettled'], ['😐', 'okay'], ['🙂', 'good'], ['🥰', 'wonderful']];
const NEEDS = ['Kind words', 'Time together', 'A hug', 'Help with something', 'Some space', 'Nothing, just you'];
const NOTE_KINDS = {
  love: ['Love note', 'Tell them what you love about them today.'],
  thanks: ['Thank you', 'Be specific: what they did, and what it meant to you.'],
  sorry: ['I am sorry', 'Name what happened, own your part, and say what you will do differently. Leave out the "but".'],
  talk: ['Can we talk?', 'Start gently: "I feel … about … and I need …". Describe the situation, not their character.'],
};

const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
const fmtDate = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const when = at => {
  const d = new Date(at);
  return dateKey(d) === dateKey() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dateKey(d); };
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const prettyCode = code => code ? `${code.slice(0, 5)}-${code.slice(5)}` : '';
// Rotates through everyday, romantic, faith and (for married couples) intimate questions. See together.js.
const todaysQuestion = () => dailyQuestion();
const moodLine = m => [MOODS[m.mood] && `${MOODS[m.mood][0]} Feeling ${MOODS[m.mood][1]}`, m.need && `needs ${m.need.toLowerCase()}`]
  .filter(Boolean).join(' · ');
// Messages raised by the database functions are written for people; others are not.
const say = (e, fallback) => toast(e?.code === 'P0001' ? e.message : fallback);

// ---------- Notifications ----------
// Each phone registers itself; the "notify" function in Supabase sends to the partner's phones.

const keyBytes = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

const Push = {
  get supported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  get installedApp() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  get iphone() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  async subscription() {
    if (!this.supported) return null;
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
  },
  async state() {
    if (!CONFIG.vapidPublicKey) return 'unavailable';
    if (!this.supported) return this.iphone && !this.installedApp ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    return Notification.permission === 'granted' && await this.subscription() ? 'on' : 'off';
  },
  async save(sub) {
    const { endpoint, keys } = sub.toJSON();
    await Us.call('save_push', { endpoint_url: endpoint, key_p256dh: keys.p256dh, key_auth: keys.auth });
  },
  async on() {
    if (await Notification.requestPermission() !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(CONFIG.vapidPublicKey) });
    await this.save(sub);
    return true;
  },
  // Stop this phone receiving them. Used when turning off and when signing out.
  async off() {
    const sub = await this.subscription().catch(() => null);
    if (!sub) return;
    try { if (Cloud.user) check(await Cloud.client.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)); }
    catch (e) { console.warn(e); }
    await sub.unsubscribe();
  },
  // Keep this phone linked to whoever is signed in on it.
  async relink() {
    try {
      const sub = CONFIG.vapidPublicKey && this.supported && Notification.permission === 'granted' && await this.subscription();
      if (sub) await this.save(sub);
    } catch (e) { console.warn(e); }
  },
  // Tell the partner about one of her own rows ("join" when she has just joined).
  send(id) {
    if (!CONFIG.vapidPublicKey || !Us.paired) return;
    Cloud.client.functions.invoke('notify', { body: { id } })
      .then(({ error }) => error && console.warn('Notification not sent', error))
      .catch(e => console.warn('Notification not sent', e));
  },
};

// ---------- Distance ----------
// Locations are rounded to about 1 km and only saved when she taps the button. It never tracks her.

const roughly = n => Math.round(n * 100) / 100;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
function distanceKm(a, b) {
  const s = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}
function midpoint(a, b) {
  const p1 = rad(a.lat), p2 = rad(b.lat), l1 = rad(a.lon), dl = rad(b.lon - a.lon);
  const bx = Math.cos(p2) * Math.cos(dl), by = Math.cos(p2) * Math.sin(dl);
  const lat = Math.atan2(Math.sin(p1) + Math.sin(p2), Math.hypot(Math.cos(p1) + bx, by));
  return { lat: deg(lat), lon: (deg(l1 + Math.atan2(by, Math.cos(p1) + bx)) + 540) % 360 - 180 };
}
const ago = at => {
  const mins = Math.round((Date.now() - at) / 60000);
  return mins < 60 ? (mins <= 1 ? 'just now' : `${mins} minutes ago`) : mins < 1440 ? plural(Math.round(mins / 60), 'hour') + ' ago' : plural(Math.round(mins / 1440), 'day') + ' ago';
};
const hereNow = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('This phone cannot share its location.'));
  navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => no(new Error(e.code === 1
    ? 'Location is blocked for this app. Allow it in your settings to use this.' : 'Could not find your location. Try again outside or with Wi-Fi on.')),
  { enableHighAccuracy: false, timeout: 20000, maximumAge: 10 * 60000 });
});

const Us = {
  owner: null,       // the signed-in user whose shared space is loaded
  couple: null,
  rows: new Map(),
  channel: null,
  loading: null,
  error: false,
  timer: null,
  watch: null,       // redraws an open game window when a change arrives
  listening: null,   // the couple whose private channel is open

  get me() { return this.owner; },
  get partner() { const c = this.couple; return c && (c.partner_a === this.owner ? c.partner_b : c.partner_a); },
  get paired() { return Boolean(this.couple?.partner_b); },
  mine(key) { return `p:${this.owner}:${key}`; },
  theirs(key) { return `p:${this.partner}:${key}`; },
  get(id) { return this.rows.get(id)?.data; },
  list(prefix) { return [...this.rows.values()].filter(r => r.id.startsWith(prefix)); },
  // Personal rows of one kind from both partners, e.g. kind('note').
  kind(kind) { return [...this.rows.values()].filter(r => r.id.startsWith('p:') && r.id.split(':')[2] === kind); },
  nameOf(id) { return this.get(`p:${id}:name`)?.name || (id === this.owner ? 'You' : 'Your partner'); },

  // Called whenever the signed-in person may have changed, and before showing anything shared.
  onUser(user) {
    if ((user?.id || null) === this.owner) return this.loading || Promise.resolve();
    this.reset();
    this.owner = user?.id || null;
    if (!this.owner) return Promise.resolve();
    this.restore();
    return this.refresh();
  },
  ready() { return this.onUser(Cloud.user); },
  refresh() {
    if (!this.owner || !Cloud.client) return Promise.resolve();
    return this.loading = this.load().then(() => this.changed());
  },

  async load() {
    const owner = this.owner;
    try {
      const couple = check(await Cloud.client.from('couples').select('*').limit(1))[0] || null;
      const rows = new Map();
      if (couple) {
        for (let start = 0; ; start += PAGE) {
          const page = check(await Cloud.client.from('shared').select('id,author,data,updated_at')
            .eq('couple_id', couple.id).order('id').range(start, start + PAGE - 1));
          page.forEach(r => rows.set(r.id, r));
          if (page.length < PAGE) break;
        }
      }
      if (owner !== this.owner) return;
      this.couple = couple;
      this.rows = rows;
      this.error = false;
      this.store();
      this.subscribe();
      await this.shareName();
      Push.relink();
    } catch (e) {
      console.warn('The shared space is unavailable', e);
      if (owner === this.owner) this.error = true;
    }
  },

  // Her partner sees the name she chose under "Me".
  async shareName() {
    const name = (await DB.get('profile', {})).name;
    if (this.couple && name && this.get(this.mine('name'))?.name !== name) await this.write(this.mine('name'), { name }, true);
  },

  async write(id, data, quiet) {
    if (!this.couple) return false;
    try {
      const row = check(await Cloud.client.from('shared').upsert({ couple_id: this.couple.id, id, data }, { onConflict: 'couple_id,id' })
        .select('id,author,data,updated_at').single());
      this.rows.set(row.id, row);
      this.store();
      return true;
    } catch (e) {
      console.warn(e);
      if (!quiet) toast('Not saved. Check your internet and try again.');
      return false;
    }
  },

  async erase(id) {
    try {
      check(await Cloud.client.from('shared').delete().match({ couple_id: this.couple.id, id }));
      this.rows.delete(id);
      this.store();
      return true;
    } catch (e) {
      console.warn(e);
      toast('Not removed. Check your internet and try again.');
      return false;
    }
  },

  async call(fn, args) {
    const { data, error } = await Cloud.client.rpc(fn, args);
    if (error) throw error;
    return data;
  },

  // Live changes from the partner's phone.
  // A private channel: the database lets only the two partners listen, and only the database sends on it.
  async subscribe() {
    const id = this.couple?.id;
    if (this.listening === id) return;
    this.unsubscribe();
    if (!id) return;
    this.listening = id;
    try { await Cloud.client.realtime.setAuth(); } catch (e) { console.warn(e); }
    if (this.listening !== id) return;
    this.channel = Cloud.client.channel(`couple:${id}`, { config: { private: true } })
      .on('broadcast', { event: 'shared' }, ({ payload }) => {
        if (payload?.op === 'DELETE') this.rows.delete(payload.id);
        else if (payload?.row?.id) this.rows.set(payload.row.id, payload.row);
        else return;
        // An open game window redraws straight away, so a partner's move appears live.
        try { this.watch?.(); } catch (e) { console.warn(e); }
        this.changed();
      })
      .on('broadcast', { event: 'couple' }, () => this.refresh())
      .subscribe();
  },
  unsubscribe() {
    if (this.channel) Cloud.client.removeChannel(this.channel);
    this.channel = null;
    this.listening = null;
  },

  // Forget everything shared, including the copy on this device.
  reset() {
    this.unsubscribe();
    if (this.owner) try { localStorage.removeItem(`mulanga-us-${this.owner}`); } catch { /* storage unavailable */ }
    Object.assign(this, { owner: null, couple: null, rows: new Map(), error: false, loading: null });
  },
  store() {
    if (!this.owner) return;
    try { localStorage.setItem(`mulanga-us-${this.owner}`, JSON.stringify({ couple: this.couple, rows: [...this.rows.values()] })); }
    catch { /* storage full or unavailable */ }
  },
  restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(`mulanga-us-${this.owner}`));
      if (saved) { this.couple = saved.couple; this.rows = new Map(saved.rows.map(r => [r.id, r])); }
    } catch { /* nothing usable saved */ }
  },

  // Redraw after a change, but never while she is typing or has a window open.
  changed(delay = 300) {
    this.store();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!['', '#home', '#us', '#covenant', '#games', '#lamb', '#plus', '#story'].includes(location.hash)) return;
      const active = document.activeElement;
      const busy = document.getElementById('modal').open || (active?.closest?.('#view') && active.matches('input, textarea, select'));
      if (busy) return this.changed(2000);
      App.render();
    }, delay);
  },

  // Cards for the home feed.
  homePins() {
    if (!Cloud.enabled) return [];
    const go = () => { location.hash = 'us'; };
    const pin = (tag, title, text) => h('article', { className: 'pin blush click', tabIndex: 0, onclick: go, onkeydown: e => e.key === 'Enter' && go() },
      h('div', { className: 'body' }, h('span', { className: 'tag' }, tag), h('h3', {}, title), text && h('p', { style: 'white-space:pre-wrap' }, text)));
    if (!this.couple) return [pin('Us', 'Make a covenant with your person', 'Write your promises, sign them together, and keep them alive day by day.')];
    if (!this.paired) return [];
    const partner = this.nameOf(this.partner);
    const st = lambState(), stage = h('div', { className: 'lamb-stage' });
    mountLamb(stage, { height: 190, interactive: false });
    const lamb = h('article', { className: 'pin click lamb-pin', tabIndex: 0, onclick: () => { location.hash = 'lamb'; }, onkeydown: e => e.key === 'Enter' && (location.hash = 'lamb') },
      stage, h('div', { className: 'body' }, h('span', { className: 'tag' }, st.look.name || 'Our covenant lamb'), h('p', {}, lambCaption(st))));
    const mood = this.get(this.theirs(`mood:${dateKey()}`));
    const note = this.kind('note').filter(r => r.id.startsWith(this.theirs('note:')) && Date.now() - r.data.at < 3 * 86400000)
      .sort((a, b) => b.data.at - a.data.at)[0];
    const visit = this.get('visit');
    const days = visit?.date ? daysBetween(new Date(), parseDay(visit.date)) : -1;
    return [
      lamb,
      days >= 0 && pin('Next visit', days === 0 ? `You see ${partner} today!` : `${plural(days, 'day')} until you see ${partner}`),
      note && pin(`From ${partner}`, NOTE_KINDS[note.data.kind]?.[0] || 'A note', note.data.text.slice(0, 280)),
      mood && pin(`${partner} today`, moodLine(mood)),
      !this.get(this.mine(`answer:${dateKey()}`)) && pin('Question for you both', todaysQuestion()),
    ].filter(Boolean);
  },
};

const card = (tag, title, ...body) => h('section', { className: 'panel' },
  h('span', { className: 'tag' }, tag), title && h('h3', {}, title), ...body);

// ---------- Starting, joining and leaving ----------

async function createInvite() {
  try {
    Us.couple = await Us.call('create_couple');
    await Us.refresh();
    App.render();
  } catch (e) { say(e, 'Could not create an invite. Check your internet.'); }
}

async function joinCouple(code) {
  if (!code.trim()) return toast('Type the code your partner sent you');
  try {
    const joined = await Us.call('join_couple', { code });
    if (!joined?.id) return toast('That code is not valid or has expired. Ask your partner for a new one.');
    try { localStorage.removeItem('mulanga-join'); } catch { /* storage unavailable */ }
    await Us.refresh();
    Push.send('join');
    App.render();
    toast('You are joined. Welcome, you two.');
  } catch (e) { say(e, 'Could not join. Check your internet.'); }
}

async function leaveCouple() {
  const question = Us.paired
    ? `Leave this covenant? Your promises, notes, answers, dreams and plans will be deleted for both of you. This cannot be undone.`
    : 'Cancel this invite? Anything you have written here will be deleted.';
  if (!confirm(question)) return;
  const wasPaired = Us.paired;
  try {
    await Us.call('leave_couple');
    Us.couple = null;
    Us.rows = new Map();
    Us.subscribe();
    Us.store();
    App.render();
    toast(wasPaired ? 'You have left the covenant' : 'Invite cancelled');
  } catch (e) { say(e, 'Could not do that. Check your internet.'); }
}

const intro = () => h('p', { className: 'soft' },
  'A covenant is a promise made on purpose. Write your promises to each other, sign them together, ' +
  'and keep them alive with small daily moments: a check-in, a question, a note.');

function startCards() {
  const pending = (() => { try { return localStorage.getItem('mulanga-join') || ''; } catch { return ''; } })();
  const code = h('input', { value: pending, placeholder: 'e.g. 4F2A9-C81B0', autocapitalize: 'characters', autocomplete: 'off', maxLength: 16 });
  const join = card('Join', 'Did your partner invite you?', h('label', {}, 'Their code', code),
    h('button', { onclick: () => joinCouple(code.value) }, 'Join'));
  const start = card('Start', 'Invite your partner',
    h('p', {}, 'You get a code to send them. Once they join, this becomes your shared space.'),
    h('button', { onclick: createInvite }, 'Create an invite'));
  return h('div', { className: 'cards' }, pending ? [join, start] : [start, join]);
}

function inviteCard() {
  const c = Us.couple, code = c.invite_code;
  const expired = !code || Date.parse(c.invite_expires) < Date.now();
  const link = `${location.origin}${location.pathname}#join=${code}`;
  const message = `Will you make a covenant with me on Mulanga? Open ${link} or enter the code ${prettyCode(code)}.`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ text: message }); } catch { /* she closed the share sheet */ } return; }
    try { await navigator.clipboard.writeText(message); toast('Invite copied. Paste it into a message.'); }
    catch { toast(`Send them this code: ${prettyCode(code)}`); }
  };
  return card('Waiting for your partner', 'Send your invite',
    expired ? h('p', {}, 'Your code has expired.')
      : [h('p', { className: 'big' }, prettyCode(code)),
        h('p', { className: 'soft' }, `It works until ${fmtDate(c.invite_expires)} and stops working once they join.`)],
    h('div', { className: 'row' },
      expired ? h('button', { onclick: createInvite }, 'Make a new code') : [
        h('button', { onclick: share }, 'Share invite'),
        h('a', { className: 'btn ghost', href: `https://wa.me/?text=${encodeURIComponent(message)}`, target: '_blank', rel: 'noopener' }, 'WhatsApp')],
      h('button', { className: 'ghost small', onclick: leaveCouple }, 'Cancel invite')));
}

// ---------- The covenant ----------

async function covenantState() {
  const ids = [Us.couple.partner_a, Us.couple.partner_b];
  const promises = id => (id && Us.get(`p:${id}:promises`)?.list) || [];
  const current = await hash(JSON.stringify(ids.map(promises)));
  const seal = id => id && Us.get(`p:${id}:seal`);
  const signed = id => seal(id)?.hash === current;
  const sealed = Us.paired && ids.every(id => promises(id).length && signed(id));
  const sealedAt = sealed ? Math.max(...ids.map(id => seal(id).at)) : null;
  // Once a year each of them renews their signature.
  const stale = id => sealed && Date.now() - seal(id).at > 365 * 86400000;
  const renewDue = sealed && ids.some(stale);
  return { current, promises, seal, signed, sealed, sealedAt, stale, renewDue };
}

function editPromises(list) {
  const text = h('textarea', { rows: 8, value: list.join('\n'), placeholder: 'One promise per line' });
  const add = idea => { text.value = (text.value.trim() ? `${text.value.trim()}\n` : '') + idea; };
  modal(h('h2', {}, 'My promises'),
    h('p', { className: 'soft' }, 'Write each promise on its own line, in your own words. If you change them, you both sign again.'),
    h('label', {}, 'I promise…', text),
    h('p', { className: 'soft' }, 'Need a start? Tap one to add it.'),
    h('div', { className: 'row' }, PROMISE_IDEAS.map(idea => h('button', { className: 'chip', onclick: () => add(idea) }, idea))),
    h('button', { style: 'margin-top:14px', onclick: async () => {
      const lines = text.value.split('\n').map(l => l.trim().slice(0, 200)).filter(Boolean).slice(0, 12);
      if (!await Us.write(Us.mine('promises'), { list: lines })) return;
      if (JSON.stringify(lines) !== JSON.stringify(list)) Push.send(Us.mine('promises'));
      closeModal(); App.render();
    } }, 'Save'));
}

function promisesCard(s, id) {
  const mine = id === Us.me, list = s.promises(id), seal = s.seal(id);
  const status = !seal ? 'Not signed yet' : s.signed(id) ? `Signed ${fmtDate(seal.at)}` : 'Changed since signing';
  let actions = null;
  if (mine) {
    const partnerList = s.promises(Us.partner);
    const blocker = !Us.paired ? 'You can sign once your partner joins.'
      : !list.length ? 'Write at least one promise first.'
      : !partnerList.length ? `${Us.nameOf(Us.partner)} has not written their promises yet.` : '';
    const sign = async () => {
      const verb = s.signed(id) ? 'Renew' : 'Sign';
      if (!confirm(`${verb} this covenant? You are promising ${Us.nameOf(Us.partner)} everything you wrote, and receiving their promises.`)) return;
      if (!await Us.write(Us.mine('seal'), { hash: s.current, at: Date.now() })) return;
      Push.send(Us.mine('seal'));
      App.render(); toast(verb === 'Renew' ? 'Renewed' : 'Signed');
    };
    actions = [
      h('div', { className: 'row', style: 'margin-top:10px' },
        h('button', { className: 'ghost small', onclick: () => editPromises(list) }, list.length ? 'Edit my promises' : 'Write my promises'),
        (!s.signed(id) || s.stale(id)) && h('button', { className: 'small', disabled: Boolean(blocker), onclick: sign }, s.signed(id) ? 'Renew my signature' : 'Sign')),
      !s.signed(id) && blocker && h('p', { className: 'soft' }, blocker)];
  }
  return card(status, mine ? 'I promise' : `${Us.nameOf(id)} promises`,
    list.length ? h('ol', { className: 'promises' }, list.map(p => h('li', {}, p)))
      : h('p', { className: 'soft' }, 'Nothing written yet.'),
    actions);
}

App.views.covenant = async () => {
  if (!Cloud.user) return App.views.us();
  await Us.ready();
  if (!Us.couple) return App.views.us();
  const s = await covenantState();
  ensureConceived(s);
  const since = Us.get('since')?.date;
  const names = `${Us.nameOf(Us.couple.partner_a)} & ${Us.nameOf(Us.couple.partner_b)}`;
  return [
    h('h1', {}, 'Our covenant'),
    s.sealed ? h('section', { className: 'panel covenant' },
      h('span', { className: 'tag' }, 'Sealed'),
      h('h2', {}, names),
      h('p', {}, `Made on ${fmtDate(s.sealedAt)}`),
      since && h('p', { className: 'soft' }, `Together since ${fmtDate(parseDay(since))}`),
      s.renewDue && h('p', {}, 'A year has passed. Read your promises to each other, then renew your signatures.'),
      h('p', {}, 'The day you sealed it, your covenant lamb began to grow.'),
      h('a', { className: 'btn ghost', href: '#lamb' }, 'See our lamb'))
      : h('p', { className: 'soft' }, 'Each of you writes your promises. When you have both signed, your covenant is sealed. ' +
        'If either of you changes a promise, you both sign again. Once a year, read it together and renew it.'),
    h('div', { className: 'cards' },
      promisesCard(s, Us.me),
      Us.partner ? promisesCard(s, Us.partner) : inviteCard(),
      Us.paired && revealCard({ tag: 'This week', title: 'Did we keep our promises?', key: `week:${weekKey()}`,
        rateLabel: 'How close did you feel to each other this week? (1 to 5)',
        placeholder: 'Which promise did they keep for you this week, and how did it feel?' })),
  ];
};

// ---------- Daily moments ----------

function checkInCard() {
  const key = Us.mine(`mood:${dateKey()}`), mine = Us.get(key) || {};
  const theirs = Us.get(Us.theirs(`mood:${dateKey()}`)), partner = Us.nameOf(Us.partner);
  const save = async patch => {
    if (!await Us.write(key, { ...mine, ...patch, at: Date.now() })) return;
    if (patch.need && patch.need !== mine.need) Push.send(key);
    App.render();
  };
  return card('Today', 'How are you, really?',
    h('div', { className: 'row', role: 'group', 'aria-label': 'My mood' }, MOODS.map(([icon, word], i) =>
      h('button', { className: `mood ${mine.mood === i ? 'on' : ''}`, title: word, 'aria-label': word, 'aria-pressed': String(mine.mood === i), onclick: () => save({ mood: i }) }, icon))),
    h('p', { className: 'soft', style: 'margin-bottom:6px' }, 'Today I need'),
    h('div', { className: 'row', role: 'group', 'aria-label': 'Today I need' }, NEEDS.map(n =>
      h('button', { className: `chip ${mine.need === n ? 'on' : ''}`, 'aria-pressed': String(mine.need === n), onclick: () => save({ need: mine.need === n ? '' : n }) }, n))),
    h('p', { className: 'partner' }, theirs ? `${partner}: ${moodLine(theirs) || 'checked in'}` : `${partner} has not checked in yet today.`));
}

// A question both answer. Her partner's answer shows once she has answered too.
// `after` redraws something other than the page once she has answered (a question-pack window).
function revealCard({ tag, title, key, placeholder, rateLabel, after }) {
  const mine = Us.get(Us.mine(key)), theirs = Us.get(Us.theirs(key)), partner = Us.nameOf(Us.partner);
  const text = h('textarea', { rows: 3, maxLength: 800, placeholder, value: mine?.text || '' });
  let score = mine?.score || 0;
  const scale = rateLabel && h('div', { className: 'row', role: 'group', 'aria-label': rateLabel });
  const drawScale = () => scale?.replaceChildren(...[1, 2, 3, 4, 5].map(n =>
    h('button', { className: `chip ${n === score ? 'on' : ''}`, 'aria-pressed': String(n === score), onclick: () => { score = n; drawScale(); } }, String(n))));
  drawScale();
  const answer = !theirs
    ? h('p', { className: 'soft' }, mine ? `Waiting for ${partner} to answer.` : `${partner} sees your answer once they have answered too.`)
    : !mine ? h('p', { className: 'partner' }, `${partner} has answered. Answer too, to see theirs.`)
    : h('div', { className: 'partner' }, h('strong', {}, partner), theirs.score ? ` · ${theirs.score} of 5` : '',
      h('p', { style: 'white-space:pre-wrap;margin:4px 0 0' }, theirs.text));
  return card(tag, title,
    rateLabel && [h('p', { className: 'soft', style: 'margin-bottom:6px' }, rateLabel), scale],
    text,
    h('div', { className: 'row', style: 'margin:8px 0' }, h('button', { className: 'small', onclick: async () => {
      if (!text.value.trim()) return toast('Write your answer first');
      if (rateLabel && !score) return toast('Choose a number first');
      if (!await Us.write(Us.mine(key), { text: text.value.trim(), ...(score && { score }), at: Date.now() })) return;
      if (!mine) Push.send(Us.mine(key));
      (after || App.render)();
    } }, mine ? 'Update' : 'Share my answer')),
    answer);
}

function writeNote(kind) {
  const select = h('select', {}, Object.entries(NOTE_KINDS).map(([k, [label]]) => h('option', { value: k }, label)));
  select.value = kind;
  const hint = h('p', { className: 'soft' });
  const text = h('textarea', { rows: 5, maxLength: 1000 });
  const showHint = () => { hint.textContent = NOTE_KINDS[select.value][1]; };
  select.addEventListener('change', showHint);
  showHint();
  modal(h('h2', {}, `A note for ${Us.nameOf(Us.partner)}`),
    h('label', {}, 'Kind of note', select), hint, h('label', {}, 'Your words', text),
    h('button', { onclick: async () => {
      if (!text.value.trim()) return toast('Write something first');
      const id = Us.mine(`note:${uid()}`);
      if (await Us.write(id, { kind: select.value, text: text.value.trim(), at: Date.now() })) {
        Push.send(id);
        closeModal(); App.render(); toast('Sent');
      }
    } }, 'Send'));
}

function noteItem(row) {
  const [, from, , nid] = row.id.split(':');
  const mine = from === Us.me, receiver = mine ? Us.partner : Us.me;
  const loved = Us.get(`p:${receiver}:heart:${nid}`);
  const toggleLove = async () => {
    const key = Us.mine(`heart:${nid}`);
    if (await (loved ? Us.erase(key) : Us.write(key, { at: Date.now() }))) App.render();
  };
  return h('div', { className: 'note' },
    h('span', { className: 'tag' }, `${NOTE_KINDS[row.data.kind]?.[0] || 'Note'} · ${mine ? 'from you' : `from ${Us.nameOf(from)}`} · ${when(row.data.at)}`),
    h('p', {}, row.data.text),
    h('div', { className: 'row' }, mine
      ? [loved && h('span', { className: 'soft' }, `♥ ${Us.nameOf(receiver)} loved this`),
        h('button', { className: 'ghost small', onclick: async () => { if (confirm('Delete this note?') && await Us.erase(row.id)) App.render(); } }, 'Delete')]
      : h('button', { className: 'ghost small', 'aria-pressed': String(Boolean(loved)), onclick: toggleLove }, loved ? '♥ Loved' : '♡ Love this')));
}

function notesCard() {
  const notes = Us.kind('note').sort((a, b) => b.data.at - a.data.at).slice(0, 20);
  return card('Notes', 'Between us',
    h('div', { className: 'row' }, Object.entries(NOTE_KINDS).map(([k, [label]]) => h('button', { className: 'chip', onclick: () => writeNote(k) }, label))),
    notes.length ? notes.map(noteItem) : h('p', { className: 'soft' }, `Leave ${Us.nameOf(Us.partner)} a note. They see it the next time they open the app.`));
}

// ---------- Together ----------

function heroCard(s) {
  const since = Us.get('since')?.date;
  const input = h('input', { type: 'date', value: since || '', max: dateKey(), 'aria-label': 'The day we got together', style: 'flex:1;min-width:0' });
  const setDate = h('div', { className: 'row' }, input, h('button', { className: 'ghost small', onclick: async () => {
    if (!input.value) return toast('Choose a date first');
    if (await Us.write('since', { date: input.value })) App.render();
  } }, 'Save'));
  let story;
  if (since) {
    const start = parseDay(since), today = new Date();
    let next = new Date(today.getFullYear(), start.getMonth(), start.getDate());
    if (daysBetween(today, next) < 0) next = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
    const days = Math.max(0, daysBetween(start, today)), until = daysBetween(today, next), years = next.getFullYear() - start.getFullYear();
    story = [h('p', { className: 'big' }, days.toLocaleString()), h('p', {}, days === 1 ? 'day together' : 'days together'),
      years > 0 && h('p', {}, until === 0 ? `Happy anniversary! ${plural(years, 'year')} today.` : `${plural(years, 'year')} in ${plural(until, 'day')}`),
      h('details', {}, h('summary', {}, 'Change our date'), setDate)];
  } else story = [h('p', {}, 'When did your story start?'), setDate];
  const covenant = s.sealed ? `Covenant made ${fmtDate(s.sealedAt)}${s.renewDue ? '. Time to renew it.' : ''}`
    : s.signed(Us.me) ? `Waiting for ${Us.nameOf(Us.partner)} to sign your covenant`
    : 'Your covenant is waiting for your promises';
  return h('section', { className: 'panel hero' },
    h('span', { className: 'tag' }, 'Us'),
    h('h2', { style: 'margin-top:4px' }, `${Us.nameOf(Us.me)} & ${Us.nameOf(Us.partner)}`),
    story,
    h('p', { style: 'margin-top:14px' }, covenant),
    h('a', { className: 'btn ghost', href: '#covenant' }, 'Open our covenant'));
}

function sharedDream(row) {
  const did = row.id.slice('dream:'.length), d = row.data;
  const gifts = Us.kind('save').filter(r => r.id.split(':')[3] === did);
  const total = list => Math.round(list.reduce((sum, r) => sum + (+r.data.amount || 0), 0) * 100) / 100;
  const saved = Math.max(0, total(gifts));
  const percent = d.target ? Math.min(100, Math.round(saved / d.target * 100)) : null;
  const amount = h('input', { type: 'number', step: 'any', placeholder: 'Amount', style: 'width:110px', 'aria-label': `Amount saved towards ${d.title}` });
  const byMe = total(gifts.filter(r => r.id.startsWith(Us.mine('save:'))));
  return h('div', { className: 'note' },
    h('h3', {}, d.title),
    d.why && h('p', { className: 'soft' }, d.why),
    d.target > 0 ? [h('div', { className: 'bar' }, h('i', { style: `width:${percent}%` })),
      h('p', {}, `${saved.toLocaleString()} of ${d.target.toLocaleString()} (${percent}%)`)]
      : saved > 0 && h('p', {}, `${saved.toLocaleString()} saved together`),
    gifts.length > 0 && h('p', { className: 'soft' }, `You: ${byMe.toLocaleString()} · ${Us.nameOf(Us.partner)}: ${(Math.round((total(gifts) - byMe) * 100) / 100).toLocaleString()}`),
    h('div', { className: 'row' }, amount,
      h('button', { className: 'small', onclick: async () => {
        const n = +amount.value;
        if (!n) return toast('Type an amount first');
        if (await Us.write(Us.mine(`save:${did}:${uid()}`), { amount: n, at: Date.now() })) App.render();
      } }, 'Add savings'),
      h('button', { className: 'ghost small', onclick: () => editSharedDream(row) }, 'Edit')));
}

function editSharedDream(row) {
  const d = row?.data || {};
  const title = h('input', { value: d.title || '', maxLength: 60, placeholder: 'e.g. Our first home' });
  const why = h('textarea', { value: d.why || '', rows: 3, maxLength: 400, placeholder: 'Why it matters to us' });
  const target = h('input', { type: 'number', min: 0, step: 'any', value: d.target || '', placeholder: 'Optional' });
  modal(h('h2', {}, row ? 'Edit our dream' : 'A new dream for us'),
    h('label', {}, 'Our dream', title), h('label', {}, 'Our why', why), h('label', {}, 'Savings goal', target),
    h('div', { className: 'row' },
      h('button', { onclick: async () => {
        if (!title.value.trim()) return toast('Give your dream a name');
        const data = { created: d.created || Date.now(), title: title.value.trim(), why: why.value.trim(), target: +target.value || 0 };
        if (await Us.write(row?.id || `dream:${uid()}`, data)) { closeModal(); App.render(); }
      } }, 'Save'),
      row && h('button', { className: 'ghost', onclick: async () => {
        if (!confirm('Delete this dream for both of you?')) return;
        if (!await Us.erase(row.id)) return;
        const did = row.id.slice('dream:'.length);
        for (const g of Us.kind('save').filter(r => r.id.startsWith(Us.mine('save:')) && r.id.split(':')[3] === did)) await Us.erase(g.id);
        closeModal(); App.render();
      } }, 'Delete')));
}

function dreamsCard() {
  const dreams = Us.list('dream:').sort((a, b) => a.data.created - b.data.created);
  return card('Our dreams', 'What we are building',
    dreams.length ? dreams.map(sharedDream) : h('p', { className: 'soft' }, 'A home, a wedding, a trip, a business. Save towards it together.'),
    h('button', { className: 'small', style: 'margin-top:10px', onclick: () => editSharedDream() }, 'Add a dream'));
}

function datesCard() {
  let budget = 'any', idea = null;
  const line = h('p', { className: 'quote' });
  const next = () => {
    const pool = DATE_IDEAS.filter(d => budget === 'any' || d.cost === budget);
    idea = pick(pool.length > 1 ? pool.filter(d => d !== idea) : pool);
    line.textContent = idea.text;
  };
  const select = h('select', { 'aria-label': 'Budget', onchange: () => { budget = select.value; next(); } },
    Object.entries(COSTS).map(([k, v]) => h('option', { value: k }, v)));
  next();
  const addPlan = async text => { if (await Us.write(`plan:${uid()}`, { text, done: false, at: Date.now() })) App.render(); };
  const own = h('input', { placeholder: 'Or add your own plan', maxLength: 120, style: 'flex:1;min-width:0' });
  const plans = Us.list('plan:').sort((a, b) => (a.data.done - b.data.done) || b.data.at - a.data.at);
  return card('Date night', 'Something to look forward to',
    select, line,
    h('div', { className: 'row' },
      h('button', { className: 'ghost small', onclick: next }, 'Another idea'),
      h('button', { className: 'small', onclick: () => addPlan(idea.text) }, 'Add to our plans')),
    h('h3', { style: 'margin-top:18px' }, 'Our plans'),
    plans.length ? plans.map(r => h('div', { className: `plan ${r.data.done ? 'done' : ''}` },
      h('input', { type: 'checkbox', checked: r.data.done, 'aria-label': `Done: ${r.data.text}`,
        onchange: async e => { if (await Us.write(r.id, { ...r.data, done: e.target.checked })) App.render(); } }),
      h('span', {}, r.data.text),
      h('button', { className: 'ghost small', 'aria-label': `Remove ${r.data.text}`, onclick: async () => { if (await Us.erase(r.id)) App.render(); } }, '×')))
      : h('p', { className: 'soft' }, 'Nothing planned yet.'),
    h('div', { className: 'row', style: 'margin-top:8px' }, own,
      h('button', { className: 'small', onclick: () => own.value.trim() ? addPlan(own.value.trim()) : toast('Type a plan first') }, 'Add')));
}

function distanceCard() {
  const partner = Us.nameOf(Us.partner);
  const mine = Us.get(Us.mine('place')), theirs = Us.get(Us.theirs('place'));
  const share = async () => {
    try {
      const c = await hereNow();
      const place = { lat: roughly(c.latitude), lon: roughly(c.longitude), at: Date.now(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
      if (await Us.write(Us.mine('place'), place)) { App.render(); toast('Location updated'); }
    } catch (e) { toast(e.message); }
  };
  const stop = async () => { if (await Us.erase(Us.mine('place'))) { App.render(); toast('You stopped sharing your location'); } };

  let result;
  if (mine && theirs) {
    const km = distanceKm(mine, theirs);
    const mid = midpoint(mine, theirs);
    result = [
      km < 2 ? h('p', { className: 'big' }, 'Together 💞')
        : [h('p', { className: 'big' }, `${Math.round(km).toLocaleString()} km`), h('p', {}, `apart, in a straight line (${Math.round(km * 0.621371).toLocaleString()} miles)`)],
      km >= 2 && h('a', { className: 'btn ghost', target: '_blank', rel: 'noopener',
        href: `https://www.google.com/maps/search/?api=1&query=${mid.lat.toFixed(3)},${mid.lon.toFixed(3)}` }, 'Meet halfway'),
      h('p', { className: 'soft' }, `Updated: you ${ago(mine.at)}, ${partner} ${ago(theirs.at)}`)];
  } else if (theirs) result = h('p', {}, `${partner} has shared their location. Share yours to see the distance between you.`);
  else if (mine) result = h('p', {}, `Waiting for ${partner} to share their location.`);
  else result = h('p', {}, 'See how far apart you are. Your partner sees roughly where you are (to about 1 km), only when you tap the button. It never tracks you.');

  // Their local time, when they are in another time zone.
  let clock = null;
  if (theirs?.tz && theirs.tz !== Intl.DateTimeFormat().resolvedOptions().timeZone) {
    try { clock = h('p', {}, `It is ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: theirs.tz })} for ${partner} now.`); }
    catch { /* unknown time zone */ }
  }

  // The next time they see each other.
  const visit = Us.get('visit');
  const days = visit?.date ? daysBetween(new Date(), parseDay(visit.date)) : null;
  const pickDate = h('input', { type: 'date', min: dateKey(), value: days !== null && days >= 0 ? visit.date : '', 'aria-label': 'Date of our next visit', style: 'flex:1;min-width:0' });
  const saveVisit = async () => {
    if (!pickDate.value) return toast('Choose a date first');
    if (await Us.write('visit', { date: pickDate.value })) { Push.send('visit'); App.render(); }
  };
  const countdown = days === null || days < 0 ? h('p', {}, 'When will you see each other next?')
    : days === 0 ? h('p', { className: 'quote' }, 'Today is the day you see each other!')
    : h('p', { className: 'quote' }, `${plural(days, 'day')} until you see each other (${fmtDate(parseDay(visit.date))})`);

  return card('Distance', mine && theirs ? `You and ${partner}` : 'How far apart are we?',
    result, clock,
    h('div', { className: 'row', style: 'margin-top:8px' },
      h('button', { className: 'small', onclick: share }, mine ? 'Update my location' : 'Share my location'),
      mine && h('button', { className: 'ghost small', onclick: stop }, 'Stop sharing')),
    h('h3', { style: 'margin-top:18px' }, 'Next visit'),
    countdown,
    h('div', { className: 'row' }, pickDate, h('button', { className: 'ghost small', onclick: saveVisit }, 'Save')));
}

function notifyCard(state) {
  if (state === 'unavailable') return null;
  const partner = Us.paired ? Us.nameOf(Us.partner) : 'your partner';
  const text = {
    on: `This phone tells you when ${partner} sends a note, needs something, answers a question or signs your covenant.`,
    off: `Get told when ${partner} sends a note, needs something, answers a question or signs your covenant. Notes are never shown on the lock screen.`,
    blocked: 'Notifications are blocked for this app. Allow them in your phone or browser settings, then come back here.',
    install: 'On iPhone, first add Mulanga to your home screen (Share, then Add to Home Screen). Open it from there and turn notifications on.',
    unsupported: 'This browser cannot show notifications. Try Chrome, or install the app.',
  }[state];
  const toggle = async () => {
    try {
      if (state === 'on') { await Push.off(); toast('Notifications are off on this phone'); }
      else toast(await Push.on() ? 'Notifications are on' : 'Notifications were not allowed');
    } catch (e) { console.warn(e); toast('Could not change notifications. Check your internet.'); }
    App.render();
  };
  return card('Notifications', state === 'on' ? 'On for this phone' : 'Know when they reach out', h('p', {}, text),
    (state === 'on' || state === 'off') && h('button', { className: state === 'on' ? 'ghost small' : 'small', onclick: toggle }, state === 'on' ? 'Turn off' : 'Turn on'));
}

// ---------- The page ----------

App.views.us = async () => {
  const head = h('h1', {}, 'Us');
  if (!Cloud.enabled) return [head, h('p', { className: 'empty' }, 'Sharing with a partner needs the online setup described in README.md.')];
  if (!Cloud.user) return [head, intro(),
    h('p', {}, 'You both need an account, so your shared space is private to the two of you.'),
    h('button', { onclick: openSettings }, 'Sign in or create an account')];
  await Us.ready();
  if (!Us.couple) {
    if (Us.error) return [head, h('p', { className: 'empty' }, 'Could not reach your shared space. Check your internet.'),
      h('button', { onclick: async () => { await Us.refresh(); App.render(); } }, 'Try again')];
    return [head, intro(), startCards()];
  }
  const offline = Us.error && h('p', { className: 'soft' }, 'Offline: showing what was saved on this phone.');
  const pushState = await Push.state();
  if (!Us.paired) return [head, offline, intro(), h('div', { className: 'cards' }, inviteCard(),
    card('While you wait', 'Write your promises', h('p', {}, 'Start your side of the covenant now. Your partner sees it when they join.'),
      h('a', { className: 'btn', href: '#covenant' }, 'Open our covenant')),
    verseCard(),
    notifyCard(pushState))];
  const s = await covenantState();
  ensureConceived(s);
  return [head, offline,
    h('div', { className: 'cards' },
      lambCard(),
      verseCard(),
      heroCard(s),
      pushState === 'off' && notifyCard(pushState),
      challengeCard(),
      checkInCard(),
      revealCard({ tag: 'Question of the day', title: todaysQuestion(), key: `answer:${dateKey()}`, placeholder: 'Your answer' }),
      playCard(),
      notesCard(),
      prayerCard(),
      packsCard(),
      distanceCard(),
      dreamsCard(),
      datesCard(),
      aboutUsCard(),
      plusCard(),
      pushState !== 'off' && notifyCard(pushState)),
    h('p', { style: 'margin-top:24px' }, h('button', { className: 'ghost small', onclick: leaveCouple }, 'Leave this covenant'))];
};

addEventListener('online', () => Us.refresh());
// A tapped notification asks an open app window to show its page.
navigator.serviceWorker?.addEventListener('message', e => {
  if (typeof e.data?.go === 'string' && /^#[a-z]+$/.test(e.data.go)) location.hash = e.data.go;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) Us.refresh(); });
