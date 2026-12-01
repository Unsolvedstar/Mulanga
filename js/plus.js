// Mulanga Plus: the paid tier, billed through Paystack. One subscription covers both partners.
// Payment happens on Paystack's own checkout page; the billing function (supabase/functions/billing)
// starts it and confirms it, and the database refuses Plus-only shared things to couples without Plus.

const PLUS_PRICES = {
  monthly: { label: 'Monthly', price: 'R59', per: 'a month' },
  yearly: { label: 'Yearly', price: 'R499', per: 'a year', note: 'Two months free' },
};
const PLUS_BENEFITS = [
  ['Deeper conversations', 'Question packs on money, conflict and repair, dreams, faith at home and (for married couples) intimacy.'],
  ['Every game', 'This or That, Bible Duel and Love Dice, alongside Know Me and Four in a Row.'],
  ['The full wardrobe', 'Crowns, hats, scarves, glasses, booties and every colour for your covenant lamb.'],
  ['Our story', 'A keepsake of your year: your promises, notes, answered prayers and dreams, ready to print.'],
];
// Lamb clothes and colours that need Plus (the rest stay free).
const PLUS_WEAR = new Set(['beanie', 'flowers', 'hat', 'crown', 'bowtie', 'bell', 'glasses', 'booties']);
const FREE_WOOL = 'cream', FREE_ACCENT = 'rose';

const PACKS = {
  money: { title: 'Money and provision', questions: [
    'What did money feel like in the home you grew up in?',
    'What is one money habit of mine you appreciate?',
    'How much should we save before we spend on something big?',
    'How do we want to decide on giving and tithing together?',
    'What would financial peace look like for us in five years?',
    'Is there a money worry you have not told me about?',
    'One pot, two pots, or both: how should we handle what we each earn?',
    'What is something you would love us to save towards?',
    'How do we want to handle helping family with money?',
    'What is one change we could make this month to be better stewards?',
  ] },
  repair: { title: 'Conflict and repair', questions: [
    'What do I do in an argument that makes you feel unheard?',
    'What helps you calm down when we disagree?',
    'How do you like an apology to be made?',
    'Is there an old hurt between us that still needs healing?',
    'What word could be our signal to pause and come back later?',
    'How can we fight for each other, and not against each other?',
    'What did your parents teach you about conflict, good or bad?',
    'How long do you need before you can talk after a hurt?',
    'What would "let not the sun go down upon your wrath" look like for us?',
    'What is one thing we keep arguing about that we could settle for good?',
  ] },
  dreams: { title: 'Dreams and the future', questions: [
    'Where do you see us in ten years?',
    'What dream have you given up on that you would like to bring back?',
    'What kind of home do you picture for us?',
    'How do you imagine us serving God together in the years ahead?',
    'What would you like us to have done by our 25th anniversary?',
    'What adventure should we have while we are young?',
    'What legacy do you want us to leave together?',
    'What do you hope our family looks like one day?',
    'What worries you about the future, and how can I help?',
    'What is one goal we could start on this year?',
  ] },
  faith: { title: 'Faith at home', questions: [
    'How would you like us to pray together?',
    'Which book of the Bible should we read together first?',
    'What would Sabbath rest look like in our home?',
    'How can we encourage each other spiritually without nagging?',
    'What does "Christ also loved the church, and gave himself for it" mean for us?',
    'Which church traditions do you want to keep in our home?',
    'When did you feel closest to God this year?',
    'How could we serve together in church or in our community?',
    'Which verse would you like on the wall of our home?',
    'How do we want to care for each other in seasons when faith feels hard?',
  ] },
  intimacy: { title: 'Intimacy in marriage', married: true, questions: [
    'What helps you feel emotionally close before we are physically close?',
    'What about our intimacy are you most thankful for?',
    'Is there anything you would like more of, or less of?',
    'What makes you feel most desired by me?',
    'How can we protect our intimacy when life is busy or stressful?',
    'What does "they twain shall be one flesh" mean to you?',
    'What kind of touch makes you feel loved without feeling pressured?',
    'What would a perfect romantic evening at home include?',
    'How could we make it easier to talk about intimacy?',
    'Is there something new you would like us to try together?',
  ] },
};

const PAYSTACK_PAGE = /^https:\/\/([a-z0-9-]+\.)*paystack\.(com|co)\//;

const Plus = {
  status: { plus: false },
  loaded: false,
  loading: null,
  get active() { return Boolean(this.status?.plus); },

  async refresh() {
    if (!Cloud.user || !Cloud.client) { this.status = { plus: false }; return false; }
    const before = JSON.stringify(this.status);
    try {
      const { data, error } = await Cloud.client.rpc('plus_status');
      if (!error && data) this.status = data;
    } catch (e) { console.warn('Plus status unavailable', e); }
    this.loaded = true;
    return JSON.stringify(this.status) !== before;
  },
  ready() { return this.loaded ? Promise.resolve() : (this.loading ||= this.refresh().finally(() => { this.loading = null; })); },

  // Called when the signed-in person changes.
  async onUser(user) {
    if (!user) { this.status = { plus: false }; this.loaded = false; return; }
    const changed = await this.refresh();
    if (await this.handleReturn() || changed) App.render();
  },

  async call(action, extra = {}) {
    const { data, error } = await Cloud.client.functions.invoke('billing', { body: { action, ...extra } });
    if (error) {
      let message = 'Could not reach Paystack. Please try again.';
      try { message = (await error.context.json()).error || message; } catch { /* not JSON */ }
      throw new Error(message);
    }
    return data;
  },

  async checkout(plan) {
    try {
      const { url } = await this.call('checkout', { plan });
      if (!PAYSTACK_PAGE.test(url || '')) throw new Error('Paystack did not return a checkout page.');
      location.href = url;   // Paystack's own page; it sends her back here afterwards
    } catch (e) { toast(e.message); }
  },

  // Back from Paystack: the address carries ?reference=… to confirm.
  async handleReturn() {
    const params = new URLSearchParams(location.search);
    const reference = params.get('reference') || params.get('trxref');
    if (!reference) return false;
    history.replaceState(null, '', `${location.pathname}#plus`);
    try {
      await this.call('verify', { reference });
      await this.refresh();
      toast('Welcome to Mulanga Plus');
    } catch (e) { toast(e.message); }
    return true;
  },

  async manage() {
    try {
      const { url } = await this.call('manage');
      if (!PAYSTACK_PAGE.test(url || '')) throw new Error('Paystack did not return its page.');
      window.open(url, '_blank', 'noopener');
    } catch (e) { toast(e.message); }
  },

  offer(what) {
    modal(h('span', { className: 'tag' }, 'Mulanga Plus'),
      h('h2', {}, `${what} is part of Mulanga Plus`),
      h('p', {}, 'Plus adds question packs, every game, the full wardrobe for your lamb and your story keepsake. One subscription covers you both.'),
      h('a', { className: 'btn', href: '#plus' }, 'See Mulanga Plus'));
    return false;
  },
  // True when Plus is on; otherwise shows what Plus is and returns false.
  allows(what) { return this.active || this.offer(what); },
};

// ---------- The Plus page ----------

function priceCard(plan) {
  const p = PLUS_PRICES[plan];
  return h('section', { className: `panel price ${plan === 'yearly' ? 'best' : ''}` },
    h('span', { className: 'tag' }, p.label),
    p.note && h('span', { className: 'ribbon' }, p.note),
    h('p', { className: 'big' }, p.price), h('p', { className: 'soft' }, p.per),
    h('button', { className: 'wide', onclick: e => { e.target.disabled = true; Plus.checkout(plan).finally(() => { e.target.disabled = false; }); } },
      `Choose ${p.label.toLowerCase()}`));
}

const benefits = () => h('div', { className: 'features' }, PLUS_BENEFITS.map(([title, text]) =>
  h('article', { className: 'panel feature-card' }, h('span', { className: 'tag' }, 'Plus'), h('h3', {}, title), h('p', { className: 'soft' }, text))));

App.views.plus = async () => {
  await Plus.ready();
  const s = Plus.status, head = [h('span', { className: 'tag' }, 'For the two of you'), h('h1', {}, 'Mulanga Plus')];
  if (s.plus) {
    const mine = s.mine;
    const plan = mine && PLUS_PRICES[mine.plan];
    return [...head,
      h('section', { className: 'panel hero' },
        h('span', { className: 'tag' }, 'Active'),
        h('h2', { style: 'margin-top:4px' }, 'Plus is on for both of you'),
        s.payer === 'me' && mine
          ? [h('p', {}, `${plan.label} plan, ${plan.price} ${plan.per}. ${mine.status === 'non-renewing' ? 'Ends' : 'Renews'} ${fmtDate(mine.until)}.`),
            mine.status === 'attention' && h('p', {}, 'Your last payment did not go through. Please update your card so Plus continues.'),
            h('div', { className: 'row' },
              h('a', { className: 'btn ghost', href: '#story' }, 'Our story'),
              mine.manageable && h('button', { className: 'ghost', onclick: () => Plus.manage() }, 'Manage or cancel'))]
          : [h('p', {}, `${Us.paired ? Us.nameOf(Us.partner) : 'Your partner'}’s subscription covers you both.`),
            h('a', { className: 'btn ghost', href: '#story' }, 'Our story')]),
      benefits()];
  }
  return [...head,
    h('p', { className: 'lede' }, 'Go deeper together. One subscription covers both of you, whoever pays.'),
    h('div', { className: 'prices' }, priceCard('monthly'), priceCard('yearly')),
    h('p', { className: 'fine', style: 'text-align:center' }, 'Secure payment by Paystack. Your card details never reach Mulanga. Cancel any time. Prices in South African rand.'),
    h('h2', { className: 'section-title' }, 'What Plus adds'),
    benefits()];
};

// ---------- Deeper conversations ----------

function packsCard() {
  const packs = Object.entries(PACKS).filter(([, p]) => !p.married || isMarried());
  const answered = id => PACKS[id].questions.filter((_, i) => Us.get(Us.mine(`pack:${id}:${i}`))).length;
  return card('Deeper conversations', Plus.active ? 'Question packs for you two' : '✦ Part of Mulanga Plus',
    h('p', { className: 'soft' }, 'Ten questions on one theme, answered by both of you. You see each other’s answers once you have both answered.'),
    h('div', { className: 'row' }, packs.map(([id, p]) => h('button', { className: 'chip',
      onclick: () => Plus.allows(`The “${p.title}” pack`) && openPack(id) },
      `${Plus.active ? '' : '✦ '}${p.title}${Plus.active ? ` · ${answered(id)}/10` : ''}`))));
}

function openPack(id) {
  const pack = PACKS[id];
  let n = pack.questions.findIndex((_, i) => !Us.get(Us.mine(`pack:${id}:${i}`)));
  if (n < 0) n = 0;
  const draw = () => modal(
    h('span', { className: 'tag' }, `${pack.title} · ${n + 1} of ${pack.questions.length}`),
    revealCard({ tag: pack.title, title: pack.questions[n], key: `pack:${id}:${n}`, placeholder: 'Your answer', after: draw }),
    h('div', { className: 'row', style: 'margin-top:12px' },
      n > 0 && h('button', { className: 'ghost small', onclick: () => { n--; draw(); } }, 'Previous'),
      n < pack.questions.length - 1 && h('button', { className: 'small', onclick: () => { n++; draw(); } }, 'Next question')));
  Us.watch = draw;
  document.getElementById('modal').addEventListener('close', () => { if (Us.watch === draw) Us.watch = null; App.render(); }, { once: true });
  draw();
}

function plusCard() {
  return Plus.active
    ? card('Mulanga Plus', 'Plus is on', h('p', { className: 'soft' }, 'Question packs, every game, the full wardrobe and your story keepsake.'),
      h('div', { className: 'row' }, h('a', { className: 'btn small', href: '#story' }, 'Our story'), h('a', { className: 'btn ghost small', href: '#plus' }, 'Your plan')))
    : card('Mulanga Plus', 'Go deeper together',
      h('p', {}, 'Question packs, every game, the full wardrobe for your lamb and a keepsake of your story. One subscription covers you both.'),
      h('a', { className: 'btn', href: '#plus' }, 'See Mulanga Plus'));
}

// ---------- Our story: a printable keepsake ----------

App.views.story = async () => {
  if (!Cloud.user) return App.views.us();
  await Promise.all([Us.ready(), Plus.ready()]);
  const head = h('h1', {}, 'Our story');
  if (!Us.paired) return [head, h('p', { className: 'empty' }, 'Invite your partner on the Us page first.')];
  if (!Plus.active) return [head, h('p', { className: 'soft' }, 'A keepsake of your year together, ready to print.'), plusCard()];
  const s = await covenantState(), a = Us.couple.partner_a, b = Us.couple.partner_b;
  const since = Us.get('since')?.date;
  const notes = Us.kind('note').filter(r => ['love', 'thanks'].includes(r.data.kind)).sort((x, y) => x.data.at - y.data.at);
  const prayers = Us.list('prayer:').filter(r => r.data.answered);
  const dreams = Us.list('dream:');
  const answers = Us.kind('answer').length + Us.kind('pack').length;
  const lamb = lambState();
  const section = (title, ...body) => h('section', { className: 'panel story' }, h('h2', {}, title), ...body);
  return [
    h('span', { className: 'tag' }, String(new Date().getFullYear())),
    h('h1', {}, `${Us.nameOf(a)} & ${Us.nameOf(b)}`),
    h('p', { className: 'scripture small' }, '“A threefold cord is not quickly broken.” Ecclesiastes 4:12'),
    h('div', { className: 'row no-print' }, h('button', { onclick: () => print() }, 'Print or save as PDF')),
    section('Our covenant',
      s.sealed ? h('p', {}, `Sealed on ${fmtDate(s.sealedAt)}.`) : h('p', { className: 'soft' }, 'Not yet sealed.'),
      since && h('p', {}, `Together since ${fmtDate(parseDay(since))}.`),
      [a, b].map(id => [h('h3', {}, `${Us.nameOf(id)} promised`), h('ol', { className: 'promises' }, s.promises(id).map(p => h('li', {}, p)))])),
    !lamb.waiting && section(lamb.look.name || 'Our lamb', h('p', {}, lambCaption(lamb))),
    notes.length > 0 && section('Words we gave each other', notes.map(r => h('div', { className: 'note' },
      h('span', { className: 'tag' }, `${Us.nameOf(r.id.split(':')[1])} · ${fmtDate(r.data.at)}`), h('p', {}, r.data.text)))),
    prayers.length > 0 && section('Prayers God answered', h('ul', {}, prayers.map(r => h('li', {}, `${r.data.text} (${fmtDate(r.data.answeredAt)})`)))),
    dreams.length > 0 && section('What we are building', h('ul', {}, dreams.map(r => h('li', {}, r.data.title)))),
    section('Our year in numbers', h('p', {}, `${plural(notes.length, 'note')} of love and thanks · ${plural(answers, 'answered question')} · ${plural(prayers.length, 'answered prayer')}`)),
  ];
};

addEventListener('visibilitychange', async () => {
  // Coming back from Paystack's page, or after the partner subscribed.
  if (!document.hidden && Cloud.user && await Plus.refresh()) App.render();
});
