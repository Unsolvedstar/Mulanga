// Automatic cut-out. A clothing recognition model runs on the device; pictures are never uploaded.
// The first use downloads the model (about 30 MB), after which the browser keeps it.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
const MODEL = 'Xenova/segformer_b2_clothes';

// Model labels grouped into the pieces a person would choose between.
const PIECES = [
  { name: 'Top or jacket', category: 'Top', labels: ['Upper-clothes', 'Scarf'] },
  { name: 'Skirt', category: 'Bottom', labels: ['Skirt'] },
  { name: 'Trousers', category: 'Bottom', labels: ['Pants', 'Belt'] },
  { name: 'Dress', category: 'Dress', labels: ['Dress'] },
  { name: 'Shoes', category: 'Shoes', labels: ['Left-shoe', 'Right-shoe'] },
  { name: 'Bag', category: 'Bag', labels: ['Bag'] },
  { name: 'Hat or glasses', category: 'Accessory', labels: ['Hat', 'Sunglasses'] },
];
const CLOTHING = ['Upper-clothes', 'Scarf', 'Skirt', 'Pants', 'Belt', 'Dress'];

let segmenter;
function loadSegmenter() {
  return segmenter ||= import(LIBRARY)
    .then(({ pipeline }) => pipeline('image-segmentation', MODEL, { dtype: 'q8' }))
    .catch(e => { segmenter = null; throw e; });
}

const canvasFrom = source => {
  const c = h('canvas', { width: source.width, height: source.height });
  c.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0);
  return c;
};

// Keep only the pixels that any of the masks mark.
function applyMasks(picture, masks) {
  const c = canvasFrom(picture), x = c.getContext('2d');
  const data = x.getImageData(0, 0, c.width, c.height);
  for (let p = 0; p < c.width * c.height; p++) {
    if (!masks.some(m => m.data[p] > 127)) data.data[p * 4 + 3] = 0;
  }
  x.putImageData(data, 0, 0);
  return c;
}

// Crop away empty space so the item sizes properly on her photo. Returns null if nothing is left.
function trim(canvas) {
  const { width, height } = canvas;
  const px = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (px[(y * width + x) * 4 + 3] > 20) {
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  const out = h('canvas', { width: right - left + 1, height: bottom - top + 1 });
  out.getContext('2d').drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

// Backup method for plain backgrounds: flood fill inward from the edges.
function removeBackground(picture, tolerance = 40) {
  const c = canvasFrom(picture), x = c.getContext('2d');
  const { width, height } = c;
  const data = x.getImageData(0, 0, width, height), px = data.data;
  const corners = [0, width - 1, (height - 1) * width, width * height - 1];
  const bg = [0, 1, 2].map(i => corners.map(p => px[p * 4 + i]).sort((a, b) => a - b)[1]);
  const seen = new Uint8Array(width * height);
  const stack = [];
  const visit = p => {
    if (seen[p]) return;
    seen[p] = 1;
    const i = p * 4;
    if (px[i + 3] === 0 || Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]) <= tolerance) {
      px[i + 3] = 0;
      stack.push(p);
    }
  };
  for (let i = 0; i < width; i++) { visit(i); visit((height - 1) * width + i); }
  for (let i = 0; i < height; i++) { visit(i * width); visit(i * width + width - 1); }
  while (stack.length) {
    const p = stack.pop(), col = p % width;
    if (col > 0) visit(p - 1);
    if (col < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < width * (height - 1)) visit(p + width);
  }
  x.putImageData(data, 0, 0);
  return c;
}

// Returns the choices to offer, best first: [{ name, category, canvas }]
async function autoCutOut(picture) {
  let found = [];
  let problem = '';
  try {
    const segment = await loadSegmenter();
    found = await segment(picture.toDataURL('image/png'));
  } catch (e) {
    console.warn('Clothing recognition unavailable', e);
    problem = 'I could not load the clothing recogniser (check the internet connection), so I only removed the plain background.';
  }
  const area = picture.width * picture.height;
  const covered = mask => mask.data.reduce((n, v) => n + (v > 127), 0);
  // Ignore tiny specks the model sometimes mislabels.
  const masks = new Map(found.filter(f => covered(f.mask) > area * .004).map(f => [f.label, f.mask]));
  const choices = [];
  const add = (name, category, labels) => {
    const use = labels.filter(l => masks.has(l)).map(l => masks.get(l));
    const canvas = use.length && trim(applyMasks(picture, use));
    if (canvas) choices.push({ name, category, canvas });
  };
  const pieces = PIECES.filter(p => p.labels.some(l => masks.has(l)));
  const garments = pieces.filter(p => p.labels.some(l => CLOTHING.includes(l)));
  if (garments.length > 1) add('Whole outfit', masks.has('Dress') ? 'Dress' : garments[0].category, CLOTHING);
  pieces.forEach(p => add(p.name, p.category, p.labels));
  if (!choices.length) {
    const canvas = trim(removeBackground(picture)) || canvasFrom(picture);
    choices.push({ name: 'Cut-out', category: null, canvas });
    problem ||= 'I could not recognise a piece of clothing, so I only removed the plain background.';
  }
  return { choices, problem };
}

async function addGarment(src) {
  const picture = canvasFrom(await loadImage(src));
  const view = h('canvas', { className: 'checker', style: 'max-height:42vh', width: picture.width, height: picture.height });
  const ctx = view.getContext('2d');
  const status = h('p', { className: 'soft', role: 'status' }, 'Cutting it out for you… The first time can take a minute.');
  const chips = h('div', { className: 'row', style: 'margin:10px 0' });
  const name = h('input', { placeholder: 'e.g. Cream satin blouse', maxLength: 60 });
  const category = h('select', {}, CATEGORIES.map(c => h('option', {}, c)));
  const occasion = h('select', {}, OCCASIONS.map(c => h('option', {}, c)));
  const owned = h('select', {}, h('option', { value: 'owned' }, 'I own it'), h('option', { value: 'wish' }, 'Thinking of buying it'));
  const price = h('input', { type: 'number', min: 0, step: 'any', placeholder: 'Optional' });
  let work = null, current = null, last = null;

  const show = canvas => {
    view.width = canvas.width;
    view.height = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(canvas, 0, 0);
  };
  // Erasing edits a copy, so choosing a piece again undoes it.
  const choose = (choice, chip) => {
    current = choice;
    work = canvasFrom(choice.canvas);
    if (choice.category) category.value = choice.category;
    show(work);
    chips.querySelectorAll('button').forEach(b => { b.className = b === chip ? 'small' : 'ghost small'; });
  };

  const point = e => {
    const r = view.getBoundingClientRect();
    return { x: (e.clientX - r.left) * view.width / r.width, y: (e.clientY - r.top) * view.height / r.height };
  };
  const rub = (from, to) => {
    const x = work.getContext('2d');
    x.globalCompositeOperation = 'destination-out';
    x.lineWidth = Math.max(10, work.width / 12);
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(from.x, from.y);
    x.lineTo(to.x + .1, to.y);
    x.stroke();
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.drawImage(work, 0, 0);
  };
  view.onpointerdown = e => {
    if (!work) return;
    view.setPointerCapture(e.pointerId);
    last = point(e);
    rub(last, last);
  };
  view.onpointermove = e => {
    if (!last) return;
    const p = point(e);
    rub(last, p);
    last = p;
  };
  view.onpointerup = view.onpointercancel = () => { last = null; };

  const save = h('button', { disabled: true, onclick: async () => {
    const image = trim(work);
    if (!image) return toast('Everything was erased. Tap Undo erasing.');
    save.disabled = true;
    const id = uid();
    await DB.put({ id, kind: 'garment', created: Date.now(), image: image.toDataURL('image/png'),
      name: name.value.trim() || category.value, category: category.value, occasion: occasion.value, status: owned.value, price: +price.value || 0 });
    closeModal();
    // Added from the try-on screen: put it straight on her.
    if (location.hash === '#tryon') App.tryOnId = id;
    toast('Saved to your closet');
    App.render();
  } }, 'Save');
  const undo = h('button', { className: 'ghost small', disabled: true, onclick: () => choose(current, chips.querySelector('button:not(.ghost)')) }, 'Undo erasing');

  show(picture);
  const dialog = modal(h('h2', {}, 'Add to closet'), status, view, chips, undo,
    h('label', {}, 'Name', name),
    h('label', {}, 'Type', category),
    h('label', {}, 'Best for', occasion),
    h('label', {}, 'Status', owned),
    h('label', {}, 'Price', price),
    save);

  const { choices, problem } = await autoCutOut(picture);
  // She may have closed the window or started another picture while this one was working.
  if (!dialog.open || !dialog.contains(view)) return;
  choices.push({ name: 'Original picture', category: null, canvas: picture });
  const buttons = choices.map(choice => h('button', { className: 'ghost small', onclick: e => choose(choice, e.currentTarget) }, choice.name));
  chips.replaceChildren(...buttons);
  choose(choices[0], buttons[0]);
  status.textContent = problem || (choices.length > 2
    ? 'Done. Tap the piece you want. Rub with your finger to erase anything extra.'
    : 'Done. Rub with your finger to erase anything extra.');
  save.disabled = undo.disabled = false;
}
