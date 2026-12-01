// Home feed, settings, backup and navigation.
App.views.home = async () => {
  const [items, profile, favourites, streak] = await Promise.all([
    DB.items(), DB.get('profile', {}), DB.get('favourites', []), checkIn()]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  // Today's Bible verse leads the feed; the everyday encouragement follows it.
  const verse = verseFor();
  const line = `${verse.text} (${verse.ref})`;
  const loved = favourites.includes(line);
  const motivation = [
    h('article', { className: 'pin feature' }, h('div', { className: 'body' },
      h('span', { className: 'tag' }, 'Today’s verse'),
      h('p', { className: 'scripture' }, verse.text),
      h('p', { className: 'ref' }, `${verse.ref} · KJV`),
      h('button', { className: 'ghost small', onclick: async () => {
        await DB.set('favourites', loved ? favourites.filter(f => f !== line) : [...favourites, line]);
        App.render();
      } }, loved ? '♥ Saved' : '♡ Save'))),
    h('article', { className: 'pin' }, h('div', { className: 'body' },
      h('span', { className: 'tag' }, 'A word for you'), h('p', { className: 'quote', style: 'font-size:20px' }, motivationFor(dayNumber()))))];

  const action = (tag, title, button, onclick) => h('article', { className: 'pin blush' }, h('div', { className: 'body' },
    h('span', { className: 'tag' }, tag), h('h3', {}, title), h('button', { className: 'small', onclick }, button)));

  const pins = [
    profile.note && h('article', { className: 'pin blush' }, h('div', { className: 'body' },
      h('span', { className: 'tag' }, 'A note for you'), h('p', { className: 'quote', style: 'white-space:pre-wrap' }, profile.note))),
    ...motivation,
    ...Us.homePins(),
    action('Outfit', 'Not sure what to wear?', 'Style me', () => whatToWear(items)),
    ...items.filter(i => i.kind === 'dream').slice(0, 2).map(dreamPin),
    action('Brain', 'Today’s word is waiting', 'Play', () => { location.hash = 'play'; }),
    ...items.filter(i => i.kind !== 'dream').slice(0, 20).map(i => i.kind === 'look' ? lookPin(i) : garmentPin(i)),
    favourites.length > 0 && h('article', { className: 'pin' }, h('div', { className: 'body' },
      h('span', { className: 'tag' }, 'Words you saved'), favourites.slice(-3).reverse().map(f => h('p', {}, f)))),
    !items.some(i => i.kind === 'dream') && action('Dream', 'What are you working towards?', 'Add a dream', () => editDream({})),
    !items.some(i => i.kind === 'garment') && action('Closet', 'Saw something you like? Screenshot it.', 'Add it', () => { location.hash = 'closet'; }),
  ].filter(Boolean);

  return [h('span', { className: 'tag' }, new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', {}, profile.name ? `${greeting}, ${profile.name}` : greeting),
    h('p', { className: 'soft' }, `Day ${streak} of showing up for yourself`),
    h('div', { className: 'masonry' }, pins)];
};

async function exportBackup() {
  const kv = {};
  for (const key of await DB.keys()) kv[key] = await DB.get(key);
  const blob = new Blob([JSON.stringify({ app: 'mulanga', version: 1, items: await DB.items(), kv })], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `mulanga-backup-${dateKey()}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// A backup file could have been changed by someone else, so only well-formed things are restored.
async function importBackup(file) {
  if (file.size > 200 * 1024 * 1024) throw new Error('That file is too big to be a Mulanga backup');
  const data = JSON.parse(await file.text());
  if (data?.app !== 'mulanga' || !Array.isArray(data.items)) throw new Error('Not a Mulanga backup');
  const okItem = item => item && typeof item === 'object' && typeof item.id === 'string' && /^[\w-]{1,80}$/.test(item.id)
    && ['garment', 'look', 'dream'].includes(item.kind)
    && (item.image === undefined || (typeof item.image === 'string' && item.image.startsWith('data:image/') && safeUrl(item.image)));
  for (const item of data.items.filter(okItem)) await DB.put(item);
  for (const [key, value] of Object.entries(data.kv && typeof data.kv === 'object' ? data.kv : {})) {
    if (/^[\w:.-]{1,100}$/.test(key) && JSON.stringify(value ?? null).length < 5_000_000) await DB.set(key, value);
  }
}

async function openSettings() {
  const profile = await DB.get('profile', {});
  const name = h('input', { value: profile.name || '', placeholder: 'Your name', maxLength: 30 });
  const note = h('textarea', { value: profile.note || '', rows: 3, maxLength: 300, placeholder: 'Words you want to see every time you open the app' });
  const restore = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    try { await importBackup(restore.files[0]); closeModal(); App.render(); toast('Backup restored'); }
    catch { toast('That backup file could not be read'); }
  } });
  modal(h('h2', {}, 'Me'),
    h('label', {}, 'What should I call you?', name),
    h('label', {}, 'A note pinned to your home', note),
    h('button', { onclick: async () => {
      await DB.set('profile', { ...profile, name: name.value.trim(), note: note.value.trim() });
      closeModal(); App.render();
      Us.shareName();
    } }, 'Save'),
    h('h3', { style: 'margin-top:20px' }, 'Mulanga Plus'),
    h('p', { className: 'soft' }, Plus.active ? '✦ Plus is on for you both.' : 'Question packs, every game, the full wardrobe and your story keepsake.'),
    h('a', { className: 'btn ghost small', href: '#plus' }, Plus.active ? 'Your plan' : 'See Mulanga Plus'),
    h('h3', { style: 'margin-top:20px' }, 'My account'),
    accountPanel(),
    h('h3', { style: 'margin-top:20px' }, 'Your memories'),
    h('button', { className: 'ghost', onclick: exportBackup }, 'Download backup'),
    h('label', {}, 'Restore a backup', restore));
}

let renderCount = 0, lastRoute = null;
App.render = async () => {
  // An invite link (#join=CODE) opens the Us page with the code filled in.
  const join = location.hash.match(/^#join=([\w-]{1,20})$/);
  if (join) {
    try { localStorage.setItem('mulanga-join', join[1]); } catch { /* storage unavailable */ }
    history.replaceState(null, '', '#us');
  }
  // A returning member's saved session takes a moment to load. Wait for it (at most five seconds,
  // in case she is offline), so pages never draw as if she were signed out.
  if (Cloud.restoring) await Promise.race([Cloud.ready, new Promise(ok => setTimeout(ok, 5000))]);
  // Visitors without an account see the landing page; members go straight into the app.
  const member = Cloud.member;
  document.body.classList.toggle('landing', !member);
  const asked = App.views[location.hash.slice(1)] && location.hash !== '#landing' ? location.hash.slice(1) : 'home';
  const route = member ? asked : 'landing';
  const turn = ++renderCount;
  const moved = route !== lastRoute;
  lastRoute = route;
  App.keyHandler = null;
  if (member) { Nav.setActive(route); Nav.avatar(); }
  // Pages below the main sections get a back button, so nobody is ever stuck.
  document.getElementById('backBtn').hidden = !member || MAIN_PAGES.includes(route);
  try {
    const content = (await App.views[route]()).flat().filter(c => c !== null && c !== undefined && c !== false && c !== '');
    if (turn !== renderCount) return;
    const view = document.getElementById('view');
    const swap = () => {
      view.replaceChildren(...content);
      // New pages rise in gently; live updates to the same page do not.
      view.classList.toggle('enter', moved);
      if (moved) setTimeout(() => view.classList.remove('enter'), 900);
    };
    if (moved && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // A newer page change may cut this animation short; the page still updates, so that is fine.
      const t = document.startViewTransition(swap);
      for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {});
    } else swap();
  } catch (e) {
    console.error(e);
    document.getElementById('view').replaceChildren(h('p', { className: 'empty' }, 'Something went wrong. If you are in private browsing, open the app in a normal window.'));
  }
};

// Back: return to the page she came from, or, if she arrived here directly, to the page above it.
const MAIN_PAGES = ['home', 'us', 'lamb', 'play', 'landing'];
const PARENT = { covenant: 'us', games: 'play', closet: 'home', tryon: 'closet', dream: 'home', plus: 'us', story: 'plus' };
let steps = 0, goingBack = false;
document.getElementById('backBtn').addEventListener('click', () => {
  if (steps > 0) { goingBack = true; history.back(); }
  else location.hash = PARENT[lastRoute] || 'home';
});
addEventListener('hashchange', () => {
  if (goingBack) { steps = Math.max(0, steps - 1); goingBack = false; } else steps++;
  closeModal(); scrollTo(0, 0); App.render();
});
addEventListener('keydown', e => {
  if (!App.keyHandler || document.getElementById('modal').open) return;
  if (e.target.closest('button, a, input, select, textarea') && (e.key === 'Enter' || e.target.matches('input, select, textarea'))) return;
  App.keyHandler(e);
});
document.getElementById('settingsBtn').addEventListener('click', openSettings);
document.getElementById('landingSignIn').addEventListener('click', goTo('in'));
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
App.render();
Cloud.init();
