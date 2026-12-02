// The landing page: what visitors see before they have an account. Members never see it;
// app.js sends them straight into the app (their session is remembered on the device).

const SVG = 'http://www.w3.org/2000/svg';
function icon(...paths) {
  const svg = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const d of paths) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.append(p); }
  return svg;
}
const ICONS = {
  covenant: ['M12 6.5A7 7 0 0 1 17.63 16.25 7 7 0 0 1 12 6.5Z', 'M17.63 16.25A7 7 0 0 1 6.37 16.25 7 7 0 0 1 17.63 16.25Z', 'M6.37 16.25A7 7 0 0 1 12 6.5 7 7 0 0 1 6.37 16.25Z'],
  verse: ['M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z', 'M4 20.5A2.5 2.5 0 0 0 6.5 21H20', 'M12 7v6M9.5 9.5h5'],
  play: ['M4 8.5A4.5 4.5 0 0 1 8.5 4h7A4.5 4.5 0 0 1 20 8.5v7a4.5 4.5 0 0 1-4.5 4.5h-7A4.5 4.5 0 0 1 4 15.5z', 'M9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01'],
  lamb: ['M7 10a3 3 0 0 1 5-2.2A3 3 0 0 1 17 10a3 3 0 0 1-1 5.6V19h-8v-3.4A3 3 0 0 1 7 10z', 'M10 12h.01M14 12h.01'],
  pray: ['M12 3v5M9.5 5.5h5', 'M7 21c0-4 1.5-7 5-9 3.5 2 5 5 5 9'],
  near: ['M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11z', 'M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
};
const FEATURES = [
  ['covenant', 'Your covenant', 'Write your promises to each other and sign them together. Renew them every year.'],
  ['verse', 'A verse every day', 'A King James verse on love and marriage for every day of the year, in a new order each year.'],
  ['play', 'Play together', 'Know Me, Bible Duel, Four in a Row and more, played live from your own phones.'],
  ['lamb', 'The covenant lamb', 'Conceived the day you both sign. It grows for nine months, and you dress it together.'],
  ['pray', 'Pray and check in', 'A shared prayer list, a question a day, and a gentle way to say what you need today.'],
  ['near', 'Close, even apart', 'See how far apart you are, count down to your next visit, and get a nudge when they reach out.'],
];

function authCard(mode) {
  const box = h('section', { className: 'panel auth', id: 'begin' });
  const email = h('input', { type: 'email', autocomplete: 'email', placeholder: 'you@example.com', required: true });
  const password = h('input', { type: 'password', autocomplete: mode === 'up' ? 'new-password' : 'current-password', placeholder: mode === 'up' ? '8+ characters, letters and numbers' : 'Your password' });
  const redirect = location.origin + location.pathname;
  const busy = on => box.querySelectorAll('button').forEach(b => { b.disabled = on; });
  const welcomeIn = () => { if (!location.hash || location.hash === '#home' || location.hash === '#us') App.render(); else location.hash = 'home'; };
  const attempt = async (action, done) => {
    if (!Cloud.client) return toast('Connect to the internet to continue.');
    if (!email.value.trim()) return toast('Type your email address');
    busy(true);
    try {
      const result = await action(email.value.trim());
      if (result.error) return toast(result.error.message);
      done(result);
    } catch { toast('Could not reach Mulanga. Check your internet.'); }
    finally { busy(false); }
  };
  const submit = () => {
    if (mode === 'up') {
      if (password.value.length < 8 || !/[a-z]/i.test(password.value) || !/\d/.test(password.value)) return toast('Use at least 8 characters, with letters and numbers');
      attempt(address => Cloud.client.auth.signUp({ email: address, password: password.value, options: { emailRedirectTo: redirect } }),
        result => { if (result.data.session) { toast('Welcome to Mulanga'); welcomeIn(); } else toast('Check your email to confirm your account'); });
    } else {
      attempt(address => Cloud.client.auth.signInWithPassword({ email: address, password: password.value }), () => { toast('Welcome back'); welcomeIn(); });
    }
  };
  const swap = next => { box.replaceWith(authCard(next)); document.getElementById('begin')?.querySelector('input')?.focus(); };
  box.append(
    h('div', { className: 'auth-tabs', role: 'tablist' },
      h('button', { className: mode === 'up' ? 'on' : '', role: 'tab', 'aria-selected': String(mode === 'up'), onclick: () => swap('up') }, 'Create account'),
      h('button', { className: mode === 'in' ? 'on' : '', role: 'tab', 'aria-selected': String(mode === 'in'), onclick: () => swap('in') }, 'Sign in')),
    h('h2', {}, mode === 'up' ? 'Begin your covenant' : 'Welcome back'),
    h('p', { className: 'soft' }, mode === 'up' ? 'Each of you makes your own account. Then one of you invites the other.' : 'Sign in to return to your covenant.'),
    h('form', { onsubmit: e => { e.preventDefault(); submit(); } },
      h('label', {}, 'Email', email),
      h('label', {}, 'Password', password),
      h('button', { type: 'submit', className: 'wide' }, mode === 'up' ? 'Create my account' : 'Sign in')),
    mode === 'in' && h('button', { className: 'ghost small', onclick: () => attempt(
      address => Cloud.client.auth.resetPasswordForEmail(address, { redirectTo: redirect }), () => toast('Check your email for a reset link')) }, 'Forgot your password?'),
    h('p', { className: 'fine' }, 'Your account keeps your covenant private to the two of you. We never show ads or sell your data.'));
  return box;
}

const goTo = mode => () => {
  const card = document.getElementById('begin');
  if (!card) return;
  const current = card.querySelector('.auth-tabs .on')?.textContent === 'Sign in' ? 'in' : 'up';
  if (current !== mode) card.replaceWith(authCard(mode));
  document.getElementById('begin').scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => document.getElementById('begin')?.querySelector('input')?.focus({ preventScroll: true }), 500);
};

App.views.landing = async () => {
  const invited = (() => { try { return localStorage.getItem('mulanga-join'); } catch { return null; } })();
  const stage = h('div', { className: 'lamb-stage hero-lamb' });
  mountLamb(stage, { height: innerWidth >= 1024 ? 460 : 320, state: {
    look: { head: 'flowers', neck: 'bowtie', wool: 'cream', accent: 'rose' }, born: true, p: 1, waiting: false, happy: true, bornAt: Date.now() } });
  const v = verseFor();
  return [
    h('section', { className: 'hero-land' },
      h('div', { className: 'hero-copy' },
        invited && h('p', { className: 'invite-note' }, 'You have been invited to a covenant. Create your account to join.'),
        h('img', { className: 'hero-logo', src: 'logo.webp', alt: 'Mulanga', width: 720, height: 709 }),
        h('span', { className: 'tag' }, 'A Christian covenant app for two'),
        h('h1', { className: 'display' }, 'Love, kept as a covenant.'),
        h('p', { className: 'lede' }, 'Mulanga is a place for the two of you to make promises before God and keep them day by day, whether you share a home or live in different cities.'),
        h('div', { className: 'row' },
          h('button', { onclick: goTo('up') }, invited ? 'Accept the invitation' : 'Begin your covenant'),
          h('button', { className: 'ghost', onclick: goTo('in') }, 'I already have an account')),
        h('p', { className: 'fine' }, 'Free to start · Private to the two of you · Works on any phone or computer')),
      h('figure', { className: 'hero-art' }, stage,
        h('figcaption', { className: 'soft' }, 'Your covenant lamb is conceived the day you both sign, and grows for 40 weeks.'))),

    h('section', { className: 'panel verse land-verse' },
      h('span', { className: 'tag' }, 'Today’s verse'),
      h('p', { className: 'scripture' }, v.text),
      h('p', { className: 'ref' }, `${v.ref} · KJV`)),

    h('h2', { className: 'section-title' }, 'Everything a covenant needs'),
    h('div', { className: 'features' }, FEATURES.map(([key, title, text]) =>
      h('article', { className: 'panel feature-card' }, h('span', { className: 'feature-icon' }, icon(...ICONS[key])), h('h3', {}, title), h('p', { className: 'soft' }, text)))),

    h('h2', { className: 'section-title' }, 'How it begins'),
    h('ol', { className: 'steps' },
      [['Make your accounts', 'Each of you signs up on your own phone.'],
        ['Invite your person', 'Send a link by WhatsApp or text. They join with one tap.'],
        ['Sign your covenant', 'Write your promises, sign together, and watch your lamb begin to grow.']]
        .map(([title, text], i) => h('li', { className: 'panel' }, h('span', { className: 'numeral' }, ['I', 'II', 'III'][i]), h('h3', {}, title), h('p', { className: 'soft' }, text)))),

    h('h2', { className: 'section-title' }, 'Free to begin'),
    h('div', { className: 'prices' },
      h('section', { className: 'panel price' }, h('span', { className: 'tag' }, 'Mulanga'), h('p', { className: 'big' }, 'Free'),
        h('ul', { className: 'ticks' }, ['Your covenant and the lamb', 'A verse and a question every day', 'Notes, check-ins and prayer', 'Know Me and Four in a Row'].map(t => h('li', {}, t)))),
      h('section', { className: 'panel price best' }, h('span', { className: 'tag' }, 'Mulanga Plus'), h('span', { className: 'ribbon' }, 'For both of you'),
        h('p', { className: 'big' }, 'R59'), h('p', { className: 'soft' }, 'a month, or R499 a year'),
        h('ul', { className: 'ticks' }, PLUS_BENEFITS.map(([t]) => h('li', {}, t))))),
    h('section', { className: 'panel hero promise' },
      h('span', { className: 'tag' }, 'Private by design'),
      h('h2', {}, 'Only the two of you.'),
      h('p', {}, 'What you share is visible only to your partner. No ads, no selling your data, and you can delete everything at any time.')),

    authCard('up'),

    h('footer', { className: 'land-foot' },
      h('p', { className: 'scripture small' }, '“A threefold cord is not quickly broken.” Ecclesiastes 4:12'),
      h('p', { className: 'fine' }, `© ${new Date().getFullYear()} Mulanga`)),
  ];
};
