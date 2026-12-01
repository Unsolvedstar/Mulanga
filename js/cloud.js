// Accounts and sync with Supabase. The device copy stays the one the app reads,
// so everything keeps working offline and catches up later.
// supabase-js 2.119.2, bundled into the app (vendor/) so no third-party server can change it.
const SUPABASE_LIBRARY = new URL('vendor/supabase-2.119.2.js', document.baseURI).href;
const PAGE = 100;

const check = ({ data, error }) => { if (error) throw error; return data; };

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}
const toBlob = async dataUrl => (await fetch(dataUrl)).blob();
const toDataUrl = blob => new Promise((ok, no) => {
  const reader = new FileReader();
  reader.onload = () => ok(reader.result);
  reader.onerror = () => no(reader.error);
  reader.readAsDataURL(blob);
});

// Bring down everything changed on the server since the last visit.
async function pull(client, since) {
  const firstTime = !since;
  // Look back a minute so a change saved while we were reading is not missed.
  const from = since ? new Date(Date.parse(since) - 60000).toISOString() : '1970-01-01T00:00:00Z';
  let newest = since, changed = false;
  for (let start = 0; ; start += PAGE) {
    const rows = check(await client.from('records').select('id,data,updated,deleted,synced_at')
      .gt('synced_at', from).order('synced_at').order('id').range(start, start + PAGE - 1));
    for (const row of rows) {
      if (!newest || Date.parse(row.synced_at) > Date.parse(newest)) newest = row.synced_at;
      const local = await DB.meta(row.id);
      // On a new device her saved settings win over the blank ones just created.
      const wins = !local || row.updated > local.updated || (firstTime && row.id.startsWith('kv:'));
      if (!wins) continue;
      let value, path = row.data?.photo;
      if (!row.deleted) {
        const photo = path && await toDataUrl(check(await client.storage.from('photos').download(path)));
        if (row.id.startsWith('item:')) value = photo ? { ...row.data.item, image: photo } : row.data.item;
        else value = path ? photo : row.data.value;
      }
      if (await DB.applyRemote(row.id, value, row.updated, path, local?.updated)) changed = true;
    }
    if (rows.length < PAGE) return { newest, changed };
  }
}

// Send everything changed on this device. Photos go to private storage.
async function push(client, userId) {
  for (const meta of await DB.dirty()) {
    const value = await DB.read(meta.id);
    const isItem = meta.id.startsWith('item:');
    const image = isItem ? value?.image : meta.id === 'kv:me' ? value : null;
    let data = null, path = null;
    if (image) {
      path = `${userId}/${meta.id.replace(/[^a-z0-9]/gi, '_')}-${await hash(image)}`;
      if (path !== meta.path) {
        check(await client.storage.from('photos').upload(path, await toBlob(image), { upsert: true, contentType: image.slice(5, image.indexOf(';')) }));
      }
    }
    if (value !== undefined) {
      if (isItem) {
        const { image: _, ...rest } = value;
        data = { item: rest, ...(path && { photo: path }) };
      } else data = path ? { photo: path } : { value };
    }
    check(await client.from('records').upsert(
      { user_id: userId, id: meta.id, data, updated: meta.updated, deleted: value === undefined },
      { onConflict: 'user_id,id' }));
    if (meta.path && meta.path !== path) check(await client.storage.from('photos').remove([meta.path]));
    await DB.clean(meta.id, meta.updated, path);
  }
}

async function syncAccount(client, userId) {
  let state = await DB.state(), switched = false;
  // A different woman signing in on this device must never receive the previous one's things.
  if (state.owner && state.owner !== userId) {
    await DB.wipe();
    state = {};
    switched = true;
  }
  await DB.saveState({ owner: userId, since: state.since });
  const { newest, changed } = await pull(client, state.since);
  await DB.saveState({ owner: userId, since: newest || '1970-01-01T00:00:00.000Z' });
  await DB.adopt();
  await push(client, userId);
  return changed || switched;
}

const Cloud = {
  enabled: Boolean(CONFIG.supabaseUrl && CONFIG.supabaseKey),
  client: null,
  user: null,
  status: '',
  running: null,
  again: false,
  timer: null,

  async init() {
    if (!this.enabled || this.client) return;
    try {
      const { createClient } = await import(SUPABASE_LIBRARY);
      if (this.client) return;
      this.client = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
    } catch (e) {
      console.warn('Sign-in is unavailable while offline', e);
      this.markReady();
      return;
    }
    this.client.auth.onAuthStateChange((event, session) => {
      const wasMember = this.member;
      this.user = session?.user || null;
      this.restoring = false;
      this.markReady();
      // Supabase calls must run outside this callback.
      setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY') newPassword();
        if (this.user) this.sync();
        Us.onUser(this.user);
        Plus.onUser(this.user);
        // Moving between the landing page and the app.
        if (wasMember !== this.member) App.render();
      });
    });
  },

  // Someone with an account: signed in, or (while the app starts) holding a saved session.
  // Without an online setup the app runs on this device only, so everyone is a member.
  restoring: false,
  get member() { return !this.enabled || Boolean(this.user) || this.restoring; },

  schedule() {
    clearTimeout(this.timer);
    if (this.user) this.timer = setTimeout(() => this.sync(), 2000);
  },

  // Only one sync runs at a time; a request made during one causes another afterwards.
  sync() {
    if (!this.user) return Promise.resolve(false);
    if (this.running) { this.again = true; return this.running; }
    return this.running = (async () => {
      let ok = true, changed = false;
      try {
        do {
          this.again = false;
          changed = await syncAccount(this.client, this.user.id) || changed;
        } while (this.again && this.user);
        this.status = `Saved to your account at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      } catch (e) {
        ok = false;
        console.warn('Sync failed', e);
        this.status = 'Not synced yet. I will try again when you are online.';
      }
      this.running = null;
      // Do not interrupt an open window, a game or a try-on.
      if (changed && !document.getElementById('modal').open && !['#play', '#tryon'].includes(location.hash)) App.render();
      return ok;
    })();
  },

  async signOut() {
    const ok = await this.sync();
    if (!ok && !confirm('Some changes are not saved to your account yet and will be lost. Sign out anyway?')) return false;
    clearTimeout(this.timer);
    await Push.off().catch(e => console.warn(e));
    await this.client.auth.signOut({ scope: 'local' });
    this.user = null;
    await DB.wipe();
    App.layers = [];
    return true;
  },

  async deleteAccount() {
    await this.running;
    await Push.off().catch(e => console.warn(e));
    // Stop Mulanga Plus renewing first, so nobody is charged for an account that no longer exists.
    await Plus.refresh();
    if (Plus.status?.mine && Plus.status.mine.status !== 'cancelled') {
      try { await Plus.call('cancel'); }
      catch { throw new Error('Could not cancel your Mulanga Plus subscription. Cancel it from the Plus page first, then delete your account.'); }
    }
    const photos = this.client.storage.from('photos');
    for (;;) {
      const files = check(await photos.list(this.user.id, { limit: PAGE }));
      if (!files.length) break;
      const removed = check(await photos.remove(files.map(f => `${this.user.id}/${f.name}`)));
      if (!removed.length) throw new Error('Photos could not be removed');
    }
    check(await this.client.rpc('delete_my_account'));
    await this.client.auth.signOut({ scope: 'local' });
    this.user = null;
    await DB.forgetSync();
  },
};

function newPassword() {
  const password = h('input', { type: 'password', autocomplete: 'new-password', minLength: 8 });
  modal(h('h2', {}, 'Choose a new password'), h('label', {}, 'New password (8 or more characters, with letters and numbers)', password),
    h('button', { onclick: async () => {
      const { error } = await Cloud.client.auth.updateUser({ password: password.value });
      if (error) return toast(error.message);
      closeModal();
      toast('Password changed');
    } }, 'Save password'));
}

// The account section of the "Me" window.
function accountPanel() {
  if (!Cloud.enabled) return h('p', { className: 'soft' }, 'Everything stays on this device. Download a backup now and then so you never lose it.');
  if (!Cloud.client) return h('p', { className: 'soft' }, 'Connect to the internet to sign in.');
  const box = h('div');

  if (Cloud.user) {
    box.append(
      h('p', {}, `Signed in as ${Cloud.user.email}`),
      h('p', { className: 'soft' }, Cloud.status),
      h('div', { className: 'row' },
        h('button', { className: 'small', onclick: async () => { await Cloud.sync(); toast(Cloud.status); } }, 'Sync now'),
        h('button', { className: 'ghost small', onclick: async () => {
          if (!await Cloud.signOut()) return;
          closeModal(); App.render(); toast('Signed out');
        } }, 'Sign out'),
        h('button', { className: 'ghost small', onclick: async () => {
          if (!confirm('Permanently delete your account and everything saved online? This includes your covenant and everything you share with your partner, for both of you. This device keeps its copy of your own things.')) return;
          try { await Cloud.deleteAccount(); closeModal(); toast('Account deleted'); }
          catch (e) { console.warn(e); toast(/Plus/.test(e.message) ? e.message : 'Could not delete the account. Please try again.'); }
        } }, 'Delete account')));
    return box;
  }

  const email = h('input', { type: 'email', autocomplete: 'email' });
  const password = h('input', { type: 'password', autocomplete: 'current-password' });
  const redirect = location.origin + location.pathname;
  const attempt = async (action, done) => {
    if (!email.value.trim()) return toast('Type your email address');
    try {
      const result = await action(email.value.trim());
      if (result.error) return toast(result.error.message);
      done(result);
    } catch { toast('Could not reach your account. Check your internet.'); }
  };
  box.append(
    h('p', { className: 'soft' }, 'Sign in to keep your closet and dreams safe and see them on any device. Your photos are then stored online. Other users cannot open them, but the people who run this app can access stored data.'),
    h('label', {}, 'Email', email),
    h('label', {}, 'Password (8 or more characters, with letters and numbers)', password),
    h('div', { className: 'row' },
      h('button', { onclick: () => attempt(
        address => Cloud.client.auth.signInWithPassword({ email: address, password: password.value }),
        () => { closeModal(); toast('Welcome back'); }) }, 'Sign in'),
      h('button', { className: 'ghost', onclick: () => {
        if (password.value.length < 8 || !/[a-z]/i.test(password.value) || !/\d/.test(password.value)) return toast('Use at least 8 characters, with letters and numbers');
        attempt(address => Cloud.client.auth.signUp({ email: address, password: password.value, options: { emailRedirectTo: redirect } }),
          result => { closeModal(); toast(result.data.session ? 'Welcome!' : 'Check your email to confirm your account'); });
      } }, 'Create account'),
      h('button', { className: 'ghost small', onclick: () => attempt(
        address => Cloud.client.auth.resetPasswordForEmail(address, { redirectTo: redirect }),
        () => toast('Check your email for a reset link')) }, 'Forgot password')));
  return box;
}

DB.onChange = () => Cloud.schedule();
addEventListener('online', async () => { await Cloud.init(); Cloud.sync(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) Cloud.sync(); });

// Settles once we know whether someone is signed in (or that we cannot tell, when offline).
Cloud.ready = new Promise(resolve => { Cloud.markReady = resolve; });
if (!Cloud.enabled) Cloud.markReady();

// A returning member's session is saved on the device, so the app opens straight into the app
// instead of flashing the landing page while the session is checked.
Cloud.restoring = Cloud.enabled && (() => {
  try { return Boolean(localStorage.getItem(`sb-${new URL(CONFIG.supabaseUrl).hostname.split('.')[0]}-auth-token`)); }
  catch { return false; }
})();
