// The covenant lamb: a 3D mascot conceived the day both partners sign their covenant.
// It grows for 280 days (40 weeks, like a baby), curled in a glowing bubble, and is then born.
// Both partners can name it and dress it. Its look is the shared row "lamb".
// Three.js r170, kept in the app (vendor/) rather than loaded from a third-party server.
const THREE_URL = new URL('vendor/three-0.170.0.module.js', document.baseURI).href;
let threeLoading = null;
const loadThree = () => threeLoading ||= import(THREE_URL).catch(e => { threeLoading = null; throw e; });

const GESTATION_DAYS = 280;
// [id, label, unlocked in week]
const WARDROBE = {
  head: [['none', 'Nothing', 0], ['bow', 'Bow', 1], ['beanie', 'Beanie', 4], ['flowers', 'Flower crown', 12], ['hat', 'Sun hat', 20], ['crown', 'Little crown', 32]],
  neck: [['none', 'Nothing', 0], ['scarf', 'Scarf', 8], ['bowtie', 'Bow tie', 16], ['bell', 'Bell', 24]],
  face: [['none', 'Nothing', 0], ['blush', 'Rosy cheeks', 2], ['glasses', 'Glasses', 26]],
  feet: [['none', 'Nothing', 0], ['booties', 'Booties', 28]],
};
const SLOT_NAMES = { head: 'Head', neck: 'Neck', face: 'Face', feet: 'Feet' };
const WOOL = { cream: 0xfbf1e3, snow: 0xffffff, blush: 0xf9d7de, caramel: 0xe2bd93, cloud: 0xd6d9e4 };
const ACCENTS = { rose: 0xe0507a, sky: 0x4f9fe0, gold: 0xe3ad2f, mint: 0x48bf96, lilac: 0x9c75d6 };
const SIZES = ['a tiny spark', 'a tiny spark', 'a tiny spark', 'a poppy seed', 'a sesame seed', 'a lentil', 'a blueberry', 'a raspberry',
  'a cherry', 'a strawberry', 'a fig', 'a lime', 'a lemon', 'a peach', 'an apple', 'an avocado', 'a pear', 'a sweet potato', 'a mango',
  'a banana', 'a carrot', 'a papaya', 'a grapefruit', 'an ear of corn', 'a cauliflower', 'a lettuce', 'a cabbage', 'an aubergine',
  'a butternut', 'a coconut', 'a pineapple', 'a squash', 'a honeydew melon', 'a cantaloupe', 'a bunch of bananas', 'a winter melon',
  'a big papaya', 'a pumpkin', 'a watermelon', 'a big watermelon'];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function lambState() {
  const look = Us.get('lamb') || {};
  if (!look.conceived) return { look, waiting: true, p: 0, week: 0 };
  const days = Math.max(0, (Date.now() - look.conceived) / 86400000);
  return {
    look, days,
    p: Math.min(1, days / GESTATION_DAYS),
    week: Math.min(40, Math.floor(days / 7) + 1),
    born: days >= GESTATION_DAYS,
    bornAt: look.conceived + GESTATION_DAYS * 86400000,
  };
}

// The lamb is conceived the day the covenant is first sealed. Signing again never resets it.
function ensureConceived(s) {
  const look = Us.get('lamb') || {};
  if (s.sealed && !look.conceived) Us.write('lamb', { ...look, conceived: s.sealedAt }, true);
}

const unlocked = (week, born) => ([, , w]) => born || week >= w;

// ---------- 3D ----------

function heartGeometry(THREE) {
  const s = new THREE.Shape();
  s.moveTo(5, 5); s.bezierCurveTo(5, 5, 4, 0, 0, 0); s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19); s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0); s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 4, curveSegments: 16 });
  g.center(); g.rotateZ(Math.PI); g.scale(0.012, 0.012, 0.012);
  return g;
}

function buildLamb(THREE, look) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
  const wool = std(WOOL[look.wool] || WOOL.cream, { roughness: 1 });
  const skin = std(0xf3d3c3, { roughness: 0.7 });
  const dark = std(0x2b1d22, { roughness: 0.35 });
  const pink = std(0xf29bb2, { roughness: 0.6 });
  const accent = std(ACCENTS[look.accent] || ACCENTS.rose, { roughness: 0.55 });
  const white = std(0xffffff, { roughness: 0.6 });
  const gold = std(0xf0c24b, { roughness: 0.25, metalness: 0.7 });
  const ball = (mat, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(sphere, mat);
    m.scale.set(r * sx, r * sy, r * sz); m.position.set(x, y, z); m.castShadow = true;
    return m;
  };

  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.8; root.add(body);
  body.add(ball(wool, 1, 0, 0, 0, 0.58, 0.46, 0.68));
  // Fluffy wool: puffs spread over an ellipsoid.
  const puffs = 30;
  for (let i = 0; i < puffs; i++) {
    const y = 1 - (i / (puffs - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    body.add(ball(wool, 0.2 + rnd() * 0.07, Math.cos(a) * r * 0.56, y * 0.42, Math.sin(a) * r * 0.66));
  }
  const tail = ball(wool, 0.13, 0, 0.12, -0.7); body.add(tail);

  const head = new THREE.Group(); head.position.set(0, 0.38, 0.62); body.add(head);
  head.add(ball(skin, 1, 0, 0, 0, 0.34, 0.32, 0.33));
  for (const [x, y, z, r] of [[0, 0.27, -0.02, 0.14], [-0.13, 0.24, 0, 0.11], [0.13, 0.24, 0, 0.11], [-0.06, 0.25, 0.12, 0.1], [0.07, 0.25, 0.12, 0.1]]) head.add(ball(wool, r, x, y, z));
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(side * 0.12, 0.04, 0.27); head.add(eye);
    eye.add(ball(dark, 0.055, 0, 0, 0));
    eye.add(ball(white, 0.018, 0.018, 0.02, 0.045));
    eyes.push(eye);
  }
  const cheeks = [-1, 1].map(side => {
    const c = ball(std(0xff8fab, { transparent: true, opacity: look.face === 'blush' ? 0.85 : 0.35 }), 0.065, side * 0.2, -0.07, 0.24, 1, 0.7, 0.4);
    c.castShadow = false; head.add(c); return c;
  });
  head.add(ball(pink, 0.04, 0, -0.06, 0.32, 1.35, 0.85, 0.8));
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI), dark);
  smile.position.set(0, -0.12, 0.3); smile.rotation.z = Math.PI; head.add(smile);
  const ears = [-1, 1].map(side => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.27, 0.12, 0); head.add(pivot);
    pivot.add(ball(skin, 1, side * 0.14, 0, 0, 0.19, 0.065, 0.1));
    pivot.add(ball(pink, 1, side * 0.15, 0.012, 0.02, 0.13, 0.04, 0.06));
    pivot.rotation.z = side * -0.45; pivot.userData.side = side;
    return pivot;
  });
  const legs = [];
  for (const [x, z] of [[-0.27, 0.3], [0.27, 0.3], [-0.27, -0.3], [0.27, -0.3]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.55, z); root.add(pivot);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.36, 6, 12), skin);
    leg.position.y = -0.27; leg.castShadow = true; pivot.add(leg);
    pivot.add(ball(look.feet === 'booties' ? accent : dark, 0.1, 0, -0.5, 0.01, 1, 0.6, 1.05));
    if (look.feet === 'booties') {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 20), white);
      cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.42; pivot.add(cuff);
    }
    legs.push(pivot);
  }

  // Clothes.
  const hatAt = new THREE.Group(); hatAt.position.y = 0.06; head.add(hatAt);
  if (look.head === 'bow') {
    const bow = new THREE.Group(); bow.position.set(0.17, 0.3, 0.06); bow.rotation.z = -0.3;
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 20), accent);
      cone.rotation.z = side * Math.PI / 2; cone.position.x = side * -0.075; bow.add(cone);
    }
    bow.add(ball(accent, 0.042, 0, 0, 0)); hatAt.add(bow);
  } else if (look.head === 'beanie') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), accent);
    cap.position.y = 0.08; cap.scale.y = 0.9; hatAt.add(cap);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 10, 32), white);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.09; hatAt.add(rim);
    hatAt.add(ball(white, 0.09, 0, 0.42, 0));
  } else if (look.head === 'flowers') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 8, 36), std(0x6aa865));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.21; hatAt.add(ring);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      hatAt.add(ball([accent, white, gold][i % 3], 0.05, Math.cos(a) * 0.27, 0.23, Math.sin(a) * 0.27));
    }
  } else if (look.head === 'hat') {
    const straw = std(0xf0d79c);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.025, 40), straw); brim.position.y = 0.24; brim.castShadow = true; hatAt.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.2, 32), straw); top.position.y = 0.34; top.castShadow = true; hatAt.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.05, 32), accent); band.position.y = 0.27; hatAt.add(band);
  } else if (look.head === 'crown') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.11, 8, 1, true), std(0xf0c24b, { roughness: 0.25, metalness: 0.7, side: THREE.DoubleSide }));
    crown.position.y = 0.33; hatAt.add(crown);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      hatAt.add(ball(i % 2 ? accent : gold, 0.03, Math.cos(a) * 0.18, 0.4, Math.sin(a) * 0.18));
    }
  }
  if (look.face === 'glasses') {
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), dark);
      lens.position.set(side * 0.12, 0.04, 0.31); head.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), dark);
    bridge.rotation.z = Math.PI / 2; bridge.position.set(0, 0.05, 0.32); head.add(bridge);
  }
  const neck = new THREE.Group(); neck.position.set(0, 0.24, 0.5); neck.rotation.x = -0.5; body.add(neck);
  if (look.neck === 'scarf') {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 12, 32), accent); loop.rotation.x = Math.PI / 2; neck.add(loop);
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.05), accent); end.position.set(0.12, -0.14, 0.24); end.rotation.z = 0.2; neck.add(end);
  } else if (look.neck === 'bowtie') {
    const tie = new THREE.Group(); tie.position.set(0, 0, 0.27);
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 16), accent);
      cone.rotation.z = side * Math.PI / 2; cone.position.x = side * -0.06; tie.add(cone);
    }
    tie.add(ball(accent, 0.032, 0, 0, 0)); neck.add(tie);
  } else if (look.neck === 'bell') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 32), accent); collar.rotation.x = Math.PI / 2; neck.add(collar);
    neck.add(ball(gold, 0.065, 0, -0.06, 0.26));
  }
  return { root, body, head, eyes, ears, legs, tail, cheeks };
}

// Draws the lamb into `holder`. Stops by itself when the holder leaves the page.
// `state` shows a given lamb instead of the couple's own (the landing page uses this).
async function mountLamb(holder, { height = 260, interactive = true, state: given = null } = {}) {
  holder.style.height = `${height}px`;
  let THREE;
  try { THREE = await loadThree(); }
  catch { holder.replaceChildren(h('p', { className: 'soft lamb-offline' }, 'Connect to the internet once to meet your lamb.')); return null; }
  // The page may still be animating in; wait (up to about 3 seconds) for the lamb's place to appear.
  for (let i = 0; i < 180 && !holder.isConnected; i++) await new Promise(ok => requestAnimationFrame(ok));
  if (!holder.isConnected) return null;

  const canvas = h('canvas', { className: 'lamb-canvas', role: 'img', 'aria-label': 'Your covenant lamb' });
  holder.replaceChildren(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
  catch { holder.replaceChildren(h('p', { className: 'soft lamb-offline' }, 'This phone cannot show 3D right now.')); return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff5f1, 0xe9c3cd, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(2.5, 5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { near: 1, far: 14, left: -3, right: 3, top: 3, bottom: -3 });
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffc7d6, 1.4); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // The glowing bubble the lamb grows in.
  const bubbleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0xff8fb0) }, glow: { value: 1 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float glow; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(color, (f * 0.9 + 0.05) * glow); }',
  });
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), bubbleMat);
  bubble.position.y = 1.15; scene.add(bubble);
  const innerLight = new THREE.PointLight(0xff9ab8, 2, 4); innerLight.position.set(0, 1.2, 0.6); scene.add(innerLight);

  const sparkGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 70; i++) { const a = Math.random() * Math.PI * 2, r = 1.3 + Math.random() * 0.9; pts.push(Math.cos(a) * r, 0.2 + Math.random() * 2.2, Math.sin(a) * r); }
  sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffb3c8, size: 0.05, transparent: true, opacity: 0.8, depthWrite: false }));
  scene.add(sparks);

  const heartGeo = heartGeometry(THREE);
  const heartMat = new THREE.MeshStandardMaterial({ color: 0xff5f8f, emissive: 0xff3d77, emissiveIntensity: 0.6, roughness: 0.4 });
  const spark = new THREE.Mesh(heartGeo, heartMat); spark.position.y = 1.15; scene.add(spark);

  const turn = new THREE.Group(); scene.add(turn);
  let lamb = null, state = given || lambState();
  const rebuild = () => {
    if (lamb) {
      turn.remove(lamb.root);
      lamb.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } });
    }
    lamb = buildLamb(THREE, state.look);
    turn.add(lamb.root);
  };
  rebuild();

  const floaters = [];
  const burst = (n = 6) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(heartGeo, heartMat);
      m.position.set((Math.random() - 0.5) * 1.2, 1.2 + Math.random() * 0.6, 0.4 + Math.random() * 0.4);
      m.scale.setScalar(0.4 + Math.random() * 0.5);
      m.userData = { born: performance.now(), vy: 0.6 + Math.random() * 0.6, spin: (Math.random() - 0.5) * 3 };
      scene.add(m); floaters.push(m);
    }
  };

  // Drag to turn it; tap to make it hop.
  let dragging = false, startX = 0, moved = 0, targetY = 0.5, hopAt = -10, look = 0;
  if (interactive) {
    canvas.addEventListener('pointerdown', e => { dragging = true; startX = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      const rect = canvas.getBoundingClientRect();
      look = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      if (!dragging) return;
      targetY += (e.clientX - startX) * 0.01; moved += Math.abs(e.clientX - startX); startX = e.clientX;
    });
    canvas.addEventListener('pointerup', () => { dragging = false; if (moved < 6) { hopAt = performance.now() / 1000; burst(); } });
    canvas.addEventListener('pointercancel', () => { dragging = false; });
  }

  const resize = () => {
    const w = holder.clientWidth || 300;
    renderer.setSize(w, height, false);
    canvas.style.width = '100%'; canvas.style.height = `${height}px`;
    camera.aspect = w / height; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(holder); resize();
  // Only draw while the lamb is on screen, to save the phone's battery.
  let onScreen = true;
  const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
  io.observe(canvas);

  let nextBlink = 2, blinkUntil = 0, nextKick = 4, kickUntil = 0, lastHeart = 0, lastFrame = 0;
  const clock = new THREE.Clock();
  const stop = () => {
    renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect();
    scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } });
    renderer.dispose(); renderer.forceContextLoss();
  };
  renderer.setAnimationLoop(now => {
    if (!canvas.isConnected) return stop();
    if (document.hidden || !onScreen || now - lastFrame < 32) return;   // about 30 frames a second
    lastFrame = now;
    const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
    const { p, born, waiting } = state;
    const L = lamb;

    // Growth.
    const growing = !waiting && !born;
    const size = born ? 1 : 0.25 + 0.75 * (1 - (1 - p) ** 1.8);
    L.root.visible = !waiting && (born || p > 0.06);
    spark.visible = waiting || (!born && p <= 0.06);
    bubble.visible = !born; innerLight.visible = !born;
    const beat = 1 + 0.06 * Math.max(0, Math.sin(t * 7)) * Math.max(0, Math.sin(t * 3.5));
    bubbleMat.uniforms.glow.value = (waiting ? 0.55 : 1) * beat;
    spark.scale.setScalar((waiting ? 2 : 1 + p * 12) * beat);
    spark.rotation.y = t * 0.8;
    spark.material.emissiveIntensity = waiting ? 0.25 : 0.6;

    const legGrow = born ? 1 : smooth(0.25, 0.55, p), earGrow = born ? 1 : 0.4 + 0.6 * smooth(0.15, 0.5, p);
    L.legs.forEach(l => l.scale.set(1, Math.max(0.05, legGrow), 1));
    L.ears.forEach(e => e.scale.setScalar(earGrow));
    L.root.scale.setScalar(size * (born ? 1 : 0.8));

    if (growing) {
      // Curled up and floating in the bubble, with the odd little kick.
      L.root.position.set(0, 1.15 - 0.8 * size * 0.8 + Math.sin(t * 1.2) * 0.05, 0);
      L.root.rotation.set(0.25, Math.sin(t * 0.3) * 0.4, 0);
      L.head.rotation.set(0.55, 0, 0);
      if (p > 0.4 && t > nextKick) { kickUntil = t + 0.35; nextKick = t + 3 + Math.random() * 5; }
      L.legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -1 : 1) * 1.25 + (t < kickUntil && i === 1 ? -0.6 * Math.sin((kickUntil - t) * 9) : 0); });
    } else {
      // Born: standing, breathing, looking around and hopping when tapped.
      const hop = Math.max(0, 1 - (t - hopAt) * 2.2);
      L.root.position.set(0, Math.abs(Math.sin(hop * Math.PI)) * 0.35 * (hop > 0 ? 1 : 0), 0);
      L.root.rotation.set(0, 0, 0);
      L.head.rotation.x += ((-0.05 + Math.sin(t * 0.7) * 0.05) - L.head.rotation.x) * 0.1;
      L.head.rotation.y += (look * 0.5 - L.head.rotation.y) * 0.08;
      L.legs.forEach(l => { l.rotation.x = hop > 0 ? Math.sin(hop * Math.PI) * 0.4 : 0; });
    }
    L.body.scale.set(1, 1 + Math.sin(t * 2.4) * 0.015, 1);
    L.tail.position.x = Math.sin(t * (born ? 9 : 3)) * 0.04;
    L.ears.forEach(e => { e.rotation.z = e.userData.side * (-0.45 + Math.sin(t * 2 + e.userData.side) * 0.06); });

    // Eyes stay closed until late in the pregnancy; then blinks.
    if (t > nextBlink) { blinkUntil = t + 0.13; nextBlink = t + 2.5 + Math.random() * 3; }
    const awake = born || p > 0.75;
    const open = awake ? (t < blinkUntil ? 0.1 : 1) : (p > 0.6 && Math.sin(t * 0.4) > 0.97 ? 0.5 : 0.1);
    L.eyes.forEach(e => { e.scale.y += (open - e.scale.y) * 0.4; });

    // Happy when both have shown up today.
    if (state.happy && t - lastHeart > 4) { lastHeart = t; burst(2); }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const m = floaters[i], age = (performance.now() - m.userData.born) / 1000;
      m.position.y += m.userData.vy * dt; m.rotation.y += m.userData.spin * dt;
      m.scale.multiplyScalar(age > 1.4 ? 0.95 : 1);
      if (age > 2.2) { scene.remove(m); floaters.splice(i, 1); }
    }

    turn.rotation.y += (targetY - turn.rotation.y) * 0.08;
    if (!dragging) targetY += dt * 0.12;
    sparks.rotation.y = t * 0.05;
    camera.position.set(0, born ? 1.3 : 1.5, born ? 5.2 : 6.2);
    camera.lookAt(0, born ? 0.75 : 1.1, 0);
    renderer.render(scene, camera);
  });

  return {
    update(next) { state = next; rebuild(); },
    setHappy(happy) { state.happy = happy; },
    celebrate() { burst(10); },
  };
}

// ---------- Cards and page ----------

function lambCaption(st) {
  if (st.waiting) return 'Your lamb is waiting. It begins to grow the day you have both signed your covenant.';
  if (st.born) {
    const weeks = Math.floor((Date.now() - st.bornAt) / (7 * 86400000));
    return `Born ${fmtDate(st.bornAt)}${weeks > 0 ? ` · ${plural(weeks, 'week')} old` : ' · a newborn!'}`;
  }
  return `Week ${st.week} of 40 · about the size of ${SIZES[st.week - 1]}`;
}

const bothShowedUp = () => Boolean(Us.get(Us.mine(`mood:${dateKey()}`)) && Us.get(Us.theirs(`mood:${dateKey()}`)));

function lambCard() {
  const st = lambState();
  const stage = h('div', { className: 'lamb-stage' });
  mountLamb(stage, { height: 240 }).then(ctrl => ctrl?.setHappy(bothShowedUp()));
  return h('section', { className: 'panel lamb-card' },
    h('span', { className: 'tag' }, 'Our covenant lamb'),
    h('h3', {}, st.look.name || 'Our little lamb'),
    stage,
    h('p', {}, lambCaption(st)),
    !st.waiting && !st.born && h('div', { className: 'bar' }, h('i', { style: `width:${Math.round(st.p * 100)}%` })),
    h('div', { className: 'row' },
      h('a', { className: 'btn', href: '#lamb' }, st.waiting ? 'Meet your lamb' : 'Dress and name'),
      st.waiting && h('a', { className: 'btn ghost', href: '#covenant' }, 'Sign our covenant')));
}

App.views.lamb = async () => {
  if (!Cloud.user) return App.views.us();
  await Us.ready();
  if (!Us.couple) return App.views.us();
  const st = lambState();
  const stage = h('div', { className: 'lamb-stage big' });
  const ctrlReady = mountLamb(stage, { height: innerWidth >= 1024 ? 480 : 380 });
  ctrlReady.then(ctrl => ctrl?.setHappy(bothShowedUp()));

  const save = async patch => {
    const look = { ...(Us.get('lamb') || {}), ...patch };
    if (!await Us.write('lamb', look)) return;
    const ctrl = await ctrlReady;
    const next = lambState();
    ctrl?.update(next); ctrl?.celebrate();
    wardrobe.replaceChildren(...wardrobeParts(next));
  };
  const name = h('input', { value: st.look.name || '', maxLength: 30, placeholder: 'e.g. Grace', style: 'flex:1;min-width:0' });
  const wardrobe = h('div');
  const chip = (label, on, onclick, disabled, title) => h('button', { className: `chip ${on ? 'on' : ''}`, 'aria-pressed': String(on), disabled, title, onclick }, label);
  const colourChip = (k, on, free, pick) => {
    const name = k[0].toUpperCase() + k.slice(1), paid = !free && !Plus.active;
    return chip(paid ? `✦ ${name}` : name, on, paid ? () => Plus.offer('Every colour') : pick);
  };
  const wardrobeParts = s => {
    if (s.waiting) return [h('p', { className: 'soft' }, 'Clothes unlock as your lamb grows.')];
    return [
      ...Object.entries(WARDROBE).map(([slot, items]) => h('div', { className: 'slot' },
        h('p', { className: 'tag' }, SLOT_NAMES[slot]),
        h('div', { className: 'row' }, items.map(item => {
          const [id, label, week] = item, open = unlocked(s.week, s.born)(item);
          const paid = PLUS_WEAR.has(id) && !Plus.active;   // Plus clothes show a ✦ and explain Plus
          return chip(!open ? `🔒 ${label}` : paid ? `✦ ${label}` : label, (s.look[slot] || 'none') === id,
            paid ? () => Plus.offer('The full wardrobe') : () => save({ [slot]: id }), !open, open ? '' : `Unlocks in week ${week}`);
        })))),
      h('div', { className: 'slot' }, h('p', { className: 'tag' }, 'Wool'),
        h('div', { className: 'row' }, Object.keys(WOOL).map(k => colourChip(k, (s.look.wool || FREE_WOOL) === k, k === FREE_WOOL, () => save({ wool: k }))))),
      h('div', { className: 'slot' }, h('p', { className: 'tag' }, 'Colour of clothes'),
        h('div', { className: 'row' }, Object.keys(ACCENTS).map(k => colourChip(k, (s.look.accent || FREE_ACCENT) === k, k === FREE_ACCENT, () => save({ accent: k }))))),
    ];
  };
  wardrobe.replaceChildren(...wardrobeParts(st));

  return [
    h('h1', {}, st.look.name || 'Our covenant lamb'),
    h('div', { className: 'studio' },
      h('div', {}, stage,
        h('p', { className: 'soft', style: 'text-align:center' }, 'Drag to turn. Tap to make it hop.')),
      h('div', {},
        h('section', { className: 'panel' },
          h('p', { className: 'quote' }, lambCaption(st)),
          !st.waiting && !st.born && [h('div', { className: 'bar' }, h('i', { style: `width:${Math.round(st.p * 100)}%` })),
            h('p', { className: 'soft' }, `Due ${fmtDate(st.bornAt)}`)],
          st.waiting && h('a', { className: 'btn', href: '#covenant' }, 'Sign our covenant'),
          h('p', { className: 'soft' }, 'Your lamb is your covenant, growing. It is happiest on days you both check in.'),
          h('p', { className: 'scripture small' }, '“A threefold cord is not quickly broken.” Ecclesiastes 4:12')),
        h('section', { className: 'panel' },
          h('span', { className: 'tag' }, 'Name'),
          h('div', { className: 'row' }, name, h('button', { className: 'small', onclick: () => {
            if (!name.value.trim()) return toast('Choose a name first');
            save({ name: name.value.trim() });
          } }, 'Save'))),
        h('section', { className: 'panel' }, h('span', { className: 'tag' }, 'Dress your lamb'), wardrobe))),
  ];
};
