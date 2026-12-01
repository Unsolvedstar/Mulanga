// Closet, try-on studio and "what should I wear?"
const CATEGORIES = ['Top', 'Bottom', 'Dress', 'Outerwear', 'Shoes', 'Bag', 'Accessory'];
const OCCASIONS = ['Everyday', 'Work', 'Date night', 'Church or ceremony', 'Party', 'Active'];

function openGarment(item) {
  modal(
    h('h2', {}, item.name),
    h('img', { src: item.image, alt: item.name, className: 'preview' }),
    h('p', { className: 'soft' }, [item.category, item.occasion, item.status === 'wish' ? 'On the wishlist' : 'Owned', item.price ? `Price ${item.price}` : null].filter(Boolean).join(' · ')),
    h('div', { className: 'row' },
      h('button', { onclick: () => { App.tryOnId = item.id; closeModal(); location.hash = 'tryon'; App.render(); } }, 'Try it on'),
      item.status === 'wish' && h('button', { className: 'ghost', onclick: async () => { await DB.put({ ...item, status: 'owned' }); closeModal(); App.render(); } }, 'I bought it'),
      h('button', { className: 'ghost', onclick: async () => {
        if (!confirm(`Remove "${item.name}"?`)) return;
        await DB.remove(item.id); closeModal(); App.render();
      } }, 'Delete')),
  );
}

const garmentPin = item => h('article', { className: 'pin click', tabIndex: 0, onclick: () => openGarment(item), onkeydown: e => e.key === 'Enter' && openGarment(item) },
  h('img', { src: item.image, alt: item.name }),
  h('div', { className: 'body' }, h('h3', {}, item.name), h('span', { className: 'tag' }, item.status === 'wish' ? 'Wishlist' : item.category)));

const lookPin = look => h('article', { className: 'pin click', tabIndex: 0, onclick: () => modal(
    h('img', { src: look.image, alt: 'Saved look', className: 'preview' }),
    h('div', { className: 'row', style: 'margin-top:12px' },
      h('a', { className: 'btn', href: look.image, download: 'my-look.png' }, 'Download'),
      h('button', { className: 'ghost', onclick: async () => { await DB.remove(look.id); closeModal(); App.render(); } }, 'Delete'))) },
  h('img', { src: look.image, alt: 'Saved look' }),
  h('div', { className: 'body' }, h('span', { className: 'tag' }, 'My look')));

function whatToWear(items) {
  const occasion = h('select', {}, OCCASIONS.map(c => h('option', {}, c)));
  const weather = h('select', {}, ['Warm', 'Mild', 'Cold'].map(c => h('option', {}, c)));
  const out = h('div');
  const choose = () => {
    const owned = items.filter(i => i.kind === 'garment' && i.status === 'owned');
    // Prefer pieces tagged for the occasion, then fall back to anything of that type.
    const from = cat => {
      const all = owned.filter(i => i.category === cat);
      const fit = all.filter(i => i.occasion === occasion.value);
      return all.length ? pick(fit.length ? fit : all) : null;
    };
    const dress = from('Dress'), top = from('Top'), bottom = from('Bottom');
    const useDress = dress && (!top || !bottom || Math.random() < .4);
    const base = useDress ? [dress] : [top, bottom];
    const outfit = [...base, weather.value === 'Cold' || (weather.value === 'Mild' && Math.random() < .5) ? from('Outerwear') : null,
      from('Shoes'), from('Bag'), from('Accessory')].filter(Boolean);
    if (!useDress && !(top && bottom)) {
      out.replaceChildren(h('p', { className: 'soft' }, 'Add at least one dress, or a top and a bottom you own, and I can style you.'));
      return;
    }
    out.replaceChildren(
      h('div', { className: 'strip' }, outfit.map(i => h('button', { title: i.name, onclick: () => openGarment(i) }, h('img', { src: i.image, alt: i.name })))),
      h('p', {}, outfit.map(i => i.name).join(' + ')));
  };
  modal(h('h2', {}, 'What should I wear?'), h('label', {}, 'Where are you going?', occasion), h('label', {}, 'Weather', weather),
    h('button', { onclick: choose }, 'Style me'), out);
}

App.views.closet = async () => {
  const items = await DB.items();
  const grid = h('div', { className: 'masonry' });
  const filter = h('select', { style: 'width:auto', onchange: () => show() },
    ['All', 'Wishlist', 'Saved looks', ...CATEGORIES].map(c => h('option', {}, c)));
  const show = () => {
    const v = filter.value;
    const list = items.filter(i => v === 'All' ? true : v === 'Wishlist' ? i.status === 'wish' : v === 'Saved looks' ? i.kind === 'look' : i.category === v);
    grid.replaceChildren(...list.map(i => i.kind === 'look' ? lookPin(i) : garmentPin(i)));
    if (!list.length) grid.replaceChildren(h('p', { className: 'empty' }, 'Nothing here yet. Add a photo or a shop screenshot.'));
  };
  show();
  return [h('h1', {}, 'My closet'),
    h('div', { className: 'row', style: 'margin-bottom:14px' }, filePicker('Add photo or screenshot', addGarment),
      h('button', { className: 'ghost', onclick: () => whatToWear(items) }, 'What should I wear?'), filter),
    grid];
};

// The try-on studio layers cut-out garments over her own photo.
App.views.tryon = async () => {
  const garments = (await DB.items()).filter(i => i.kind === 'garment');
  const mePhoto = await DB.get('me');
  const me = mePhoto ? await loadImage(mePhoto) : null;
  const W = 600, H = 800;
  const canvas = h('canvas', { width: W, height: H, style: 'max-height:68vh;background:var(--blush)', 'aria-label': 'Try-on preview' });
  const ctx = canvas.getContext('2d');
  const layers = App.layers ||= [];
  let selected = layers.length - 1;

  const size = h('input', { type: 'range', min: 40, max: 900, oninput: e => { if (layers[selected]) { layers[selected].width = +e.target.value; draw(); } } });
  const stretch = h('input', { type: 'range', min: 50, max: 180, oninput: e => { if (layers[selected]) { layers[selected].stretch = e.target.value / 100; draw(); } } });
  const turn = h('input', { type: 'range', min: -180, max: 180, oninput: e => { if (layers[selected]) { layers[selected].angle = e.target.value * Math.PI / 180; draw(); } } });
  const sync = () => {
    const l = layers[selected];
    for (const s of [size, stretch, turn]) s.disabled = !l;
    if (l) { size.value = l.width; stretch.value = l.stretch * 100; turn.value = l.angle * 180 / Math.PI; }
  };

  const heightOf = l => l.width * l.img.height / l.img.width * l.stretch;
  const draw = (outline = true) => {
    ctx.clearRect(0, 0, W, H);
    if (me) {
      const s = Math.min(W / me.width, H / me.height);
      ctx.drawImage(me, (W - me.width * s) / 2, (H - me.height * s) / 2, me.width * s, me.height * s);
    } else {
      ctx.fillStyle = '#8a6a72';
      ctx.font = '24px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Add a full-length photo of yourself', W / 2, H / 2);
    }
    layers.forEach((l, i) => {
      const hgt = heightOf(l);
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      ctx.drawImage(l.img, -l.width / 2, -hgt / 2, l.width, hgt);
      if (outline && i === selected) {
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = '#7a2e43';
        ctx.lineWidth = 2;
        ctx.strokeRect(-l.width / 2, -hgt / 2, l.width, hgt);
      }
      ctx.restore();
    });
  };

  const wear = async item => {
    const startY = { Top: 290, Outerwear: 300, Dress: 380, Bottom: 500, Shoes: 720, Bag: 450, Accessory: 170 };
    layers.push({ img: await loadImage(item.image), x: W / 2, y: startY[item.category] ?? H / 2,
      width: item.category === 'Shoes' || item.category === 'Accessory' ? 160 : 280, stretch: 1, angle: 0 });
    selected = layers.length - 1;
    sync(); draw();
  };

  const hit = (x, y) => {
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i], dx = x - l.x, dy = y - l.y;
      const rx = dx * Math.cos(-l.angle) - dy * Math.sin(-l.angle), ry = dx * Math.sin(-l.angle) + dy * Math.cos(-l.angle);
      if (Math.abs(rx) <= l.width / 2 && Math.abs(ry) <= heightOf(l) / 2) return i;
    }
    return -1;
  };
  const pointers = new Map();
  const point = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };
  canvas.onpointerdown = e => {
    const p = point(e);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, p);
    if (pointers.size === 1) { selected = hit(p.x, p.y); sync(); draw(); }
  };
  // One finger moves the garment, two fingers pinch to resize it.
  canvas.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const before = pointers.get(e.pointerId), now = point(e), l = layers[selected];
    if (l && pointers.size === 1) { l.x += now.x - before.x; l.y += now.y - before.y; }
    if (l && pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
      const ratio = Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(before.x - other.x, before.y - other.y) || 1);
      l.width = Math.max(40, Math.min(900, l.width * ratio));
      sync();
    }
    pointers.set(e.pointerId, now);
    draw();
  };
  canvas.onpointerup = canvas.onpointercancel = e => pointers.delete(e.pointerId);

  if (App.tryOnId) {
    const item = garments.find(g => g.id === App.tryOnId);
    App.tryOnId = null;
    if (item) await wear(item);
  }
  sync(); draw();

  return [h('h1', {}, 'Try it on'),
    h('p', { className: 'soft' }, '1. Add your photo. 2. Add a screenshot and the clothes are cut out for you. 3. Drag them onto yourself, then pinch or use the sliders to fit.'),
    h('div', { className: 'studio' },
      canvas,
      h('div', { className: 'panel' },
        h('div', { className: 'row' }, filePicker(me ? 'Change my photo' : 'Add my photo', async src => { await DB.set('me', src); App.render(); }),
          filePicker('Add clothes screenshot', addGarment)),
        h('h3', { style: 'margin-top:14px' }, 'Tap a piece to wear it'),
        garments.length
          ? h('div', { className: 'strip' }, garments.map(g => h('button', { title: g.name, onclick: () => wear(g) }, h('img', { src: g.image, alt: g.name }))))
          : h('p', { className: 'soft' }, 'No clothes yet. Add a screenshot above.'),
        h('label', {}, 'Size', size),
        h('label', {}, 'Length', stretch),
        h('label', {}, 'Tilt', turn),
        h('div', { className: 'row' },
          h('button', { className: 'ghost small', onclick: () => { if (selected >= 0) { layers.splice(selected, 1); selected = layers.length - 1; sync(); draw(); } } }, 'Take off'),
          h('button', { className: 'ghost small', onclick: () => { layers.length = 0; selected = -1; sync(); draw(); } }, 'Clear all'),
          h('button', { className: 'small', onclick: async () => {
            if (!layers.length) return toast('Put something on first');
            draw(false);
            await DB.put({ id: uid(), kind: 'look', created: Date.now(), image: canvas.toDataURL('image/jpeg', .88) });
            draw();
            toast('Look saved to your closet');
          } }, 'Save look')),
        h('p', { className: 'soft' }, 'This is a preview to judge colour and style. It does not show how the fabric will fit your body.')))];
};
