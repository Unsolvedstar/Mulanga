// Shared helpers and on-device storage. Syncing lives in cloud.js.
const App = { views: {} };

// Links and pictures may never run script or show other kinds of data, wherever their address came from.
const UNSAFE_URL = /^\s*(javascript|vbscript|file|data:(?!image\/(png|jpe?g|webp|gif)[;,]))/i;
const safeUrl = v => typeof v === 'string' && !UNSAFE_URL.test(v);

// Build DOM nodes. Text is always inserted as text, never as HTML.
function h(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if ((k === 'href' || k === 'src') && !safeUrl(v)) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false));
  return node;
}

// "meta" records when each thing changed and whether it still needs to be synced.
// Record ids are "item:<id>" or "kv:<key>".
const DB = (() => {
  let opening;
  const open = () => opening ||= new Promise((ok, no) => {
    const req = indexedDB.open('mulanga', 2);
    req.onupgradeneeded = () => {
      const db = req.result, has = name => db.objectStoreNames.contains(name);
      if (!has('items')) db.createObjectStore('items', { keyPath: 'id' });
      if (!has('kv')) db.createObjectStore('kv');
      if (!has('meta')) db.createObjectStore('meta', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      ok(req.result);
    };
    req.onerror = () => no(req.error);
  });
  // Runs fn inside one transaction. fn may return a request, or a function giving the result.
  const tx = async (stores, mode, fn) => {
    const db = await open();
    return new Promise((ok, no) => {
      const t = db.transaction(stores, mode);
      const out = fn(name => t.objectStore(name));
      t.oncomplete = () => ok(typeof out === 'function' ? out() : out?.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  const place = id => id.startsWith('item:') ? ['items', id.slice(5)] : ['kv', id.slice(3)];
  const write = (store, id, value) => {
    const [name, key] = place(id);
    if (value === undefined) store(name).delete(key);
    else if (name === 'items') store(name).put(value);
    else store(name).put(value, key);
  };
  // A change made by her: save it and mark it for syncing, both or neither.
  const change = async (id, value) => {
    await tx(['items', 'kv', 'meta'], 'readwrite', store => {
      const req = store('meta').get(id);
      req.onsuccess = () => store('meta').put({ ...req.result, id, updated: Math.max(Date.now(), (req.result?.updated || 0) + 1), dirty: true });
      write(store, id, value);
    });
    api.onChange?.();
  };
  const all = name => tx([name], 'readonly', s => s(name).getAll());

  const api = {
    onChange: null,
    items: async () => (await all('items')).sort((a, b) => b.created - a.created),
    put: item => change(`item:${item.id}`, item),
    remove: id => change(`item:${id}`, undefined),
    get: async (key, fallback) => (await tx(['kv'], 'readonly', s => s('kv').get(key))) ?? fallback,
    set: (key, value) => change(`kv:${key}`, value),
    keys: () => tx(['kv'], 'readonly', s => s('kv').getAllKeys()),

    // Used by sync only.
    read: id => { const [name, key] = place(id); return tx([name], 'readonly', s => s(name).get(key)); },
    meta: id => tx(['meta'], 'readonly', s => s('meta').get(id)),
    dirty: async () => (await all('meta')).filter(m => m.dirty),
    state: async () => (await api.meta('sync')) || {},
    saveState: state => tx(['meta'], 'readwrite', s => s('meta').put({ ...state, id: 'sync' })),
    // Apply a server change unless she edited the same thing while it was downloading.
    applyRemote: (id, value, updated, path, expected) => tx(['items', 'kv', 'meta'], 'readwrite', store => {
      let applied = false;
      const req = store('meta').get(id);
      req.onsuccess = () => {
        if (req.result?.updated !== expected) return;
        write(store, id, value);
        store('meta').put({ id, updated, path, dirty: false });
        applied = true;
      };
      return () => applied;
    }),
    clean: (id, updated, path) => tx(['meta'], 'readwrite', s => {
      const req = s('meta').get(id);
      req.onsuccess = () => s('meta').put({ ...req.result, path, dirty: req.result.updated !== updated });
    }),
    // Queue things saved before she had an account.
    adopt: async () => {
      const known = new Set((await all('meta')).map(m => m.id));
      const found = [...(await all('items')).map(i => [`item:${i.id}`, i.created || 1]), ...(await api.keys()).map(k => [`kv:${k}`, 1])]
        .filter(([id]) => !known.has(id));
      await tx(['meta'], 'readwrite', s => { for (const [id, updated] of found) s('meta').put({ id, updated, dirty: true }); });
    },
    wipe: () => tx(['items', 'kv', 'meta'], 'readwrite', s => { for (const n of ['items', 'kv', 'meta']) s(n).clear(); }),
    forgetSync: () => tx(['meta'], 'readwrite', s => { s('meta').clear(); }),
  };
  return api;
})();

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNumber = () => {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
const pick = list => list[Math.floor(Math.random() * list.length)];
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function toast(message) {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

function modal(...content) {
  const m = document.getElementById('modal');
  m.replaceChildren(...content, h('div', { className: 'row', style: 'margin-top:14px' },
    h('button', { className: 'ghost', onclick: () => m.close() }, 'Close')));
  if (!m.open) m.showModal();
  return m;
}
const closeModal = () => document.getElementById('modal').close();

const loadImage = src => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => no(new Error('That file could not be read as a picture.'));
  img.src = src;
});

// Read a picked file and shrink it so storage stays small.
async function readPhoto(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = h('canvas', { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function filePicker(label, onPhoto) {
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try { await onPhoto(await readPhoto(file)); }
    catch (e) { toast(e.message || 'Something went wrong with that picture.'); }
  } });
  return h('span', {}, input, h('button', { onclick: () => input.click() }, label));
}
