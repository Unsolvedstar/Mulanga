// The main navigation: five knots on a braid of three strands, "a threefold cord" (Ecclesiastes 4:12).
// The strands flow slowly, pass over and under one another, and pull tight into a knot
// around the page you are on. When you move, the knot slides along the cord to the new page.
const Nav = (() => {
  const nav = document.querySelector('.cord');
  const canvas = nav.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const knots = [...nav.querySelectorAll('.knot')];
  const sheet = document.getElementById('sheet');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');

  let xs = [], cy = 30, width = 0, height = 0;
  let target = 0, current = -1, phase = 0, last = 0, running = false;

  const measure = () => {
    const box = canvas.getBoundingClientRect();
    width = box.width; height = box.height;
    xs = knots.map(k => { const r = k.querySelector('.bead').getBoundingClientRect(); return r.left + r.width / 2 - box.left; });
    // The cord runs through the middle of a resting (not raised) bead.
    const resting = knots.find(k => !k.classList.contains('heart') && !k.classList.contains('on'))?.querySelector('.bead').getBoundingClientRect();
    if (resting) cy = resting.top + resting.height / 2 - box.top;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const active = knots.findIndex(k => k.classList.contains('on'));
    if (active >= 0) target = xs[active];
    if (current < 0) current = target;
  };

  const gauss = (x, at, spread) => Math.exp(-((x - at) ** 2) / (2 * spread * spread));
  const amplitude = x => {
    let a = 7.5;
    a *= 1 - 0.94 * gauss(x, current, 24);                       // the knot at the current page
    for (const k of xs) a *= 1 - 0.42 * gauss(x, k, 12);          // a soft twist at every knot
    return a * Math.min(1, x / 34, (width - x) / 34);              // taper into the ends
  };

  function draw() {
    ctx.clearRect(0, 0, width, height);
    if (!width) return;
    const colours = dark.matches ? ['#e7c36a', '#f08bab', '#b996f2'] : ['#c39a3a', '#d6517b', '#6b2a4b'];
    const wave = (2 * Math.PI) / 64, step = 6, left = 8, right = width - 8;
    const y = (k, x) => cy + amplitude(x) * Math.sin(x * wave + phase + (k * 2 * Math.PI) / 3);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // The braid is drawn in narrow vertical strips. Within each strip the strands are drawn from
    // back to front, and the front one clears a thin gap around itself, so they pass over and
    // under one another like a real braid. Clipping keeps each gap inside its own strip.
    for (let x = left; x < right; x += step) {
      const x2 = Math.min(x + step, right);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, 0, x2 - x, height); ctx.clip();
      const order = [0, 1, 2]
        .map(k => ({ k, depth: Math.cos((x + step / 2) * wave + phase + (k * 2 * Math.PI) / 3) }))
        .sort((p, q) => p.depth - q.depth);
      for (const { k } of order) {
        ctx.beginPath();
        for (let px = x - 3; px <= x2 + 3; px += 1.5) { const py = y(k, px); if (px === x - 3) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 5; ctx.stroke();
        ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 2.2; ctx.strokeStyle = colours[k]; ctx.stroke();
      }
      ctx.restore();
    }
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 33) return;                   // about 30 frames a second is plenty
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    phase += dt * 1.6;
    current += (target - current) * Math.min(1, dt * 9);
    draw();
  }
  const start = () => {
    if (still.matches) { running = false; current = target; draw(); return; }
    if (running || document.hidden) return;
    running = true; last = performance.now() - 34; requestAnimationFrame(frame);
  };
  const stop = () => { running = false; };

  function setActive(route) {
    knots.forEach(k => {
      const on = (k.dataset.routes || '').split(' ').includes(route);
      k.classList.toggle('on', on);
      if (k.tagName === 'A') { if (on) k.setAttribute('aria-current', 'page'); else k.removeAttribute('aria-current'); }
    });
    requestAnimationFrame(() => { measure(); start(); if (still.matches) draw(); });
  }

  // The "More" sheet.
  document.getElementById('moreBtn').addEventListener('click', () => sheet.showModal());
  sheet.addEventListener('click', e => {
    if (e.target === sheet || e.target.closest('a')) sheet.close();
  });
  document.getElementById('sheetMe').addEventListener('click', () => { sheet.close(); openSettings(); });
  addEventListener('hashchange', () => { if (sheet.open) sheet.close(); });

  // The avatar shows her initials once she has told us her name.
  async function avatar() {
    const name = (await DB.get('profile', {}).catch(() => ({}))).name || '';
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    document.getElementById('settingsBtn').textContent = initials || 'Me';
  }

  new ResizeObserver(() => { measure(); draw(); }).observe(nav);
  document.fonts?.ready.then(() => { measure(); draw(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  still.addEventListener?.('change', start);
  dark.addEventListener?.('change', draw);

  return { setActive, avatar };
})();
