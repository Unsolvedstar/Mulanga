// Four games that make her think.
const WORDS = ('grace bloom charm pearl dream shine brave queen glory peace heart light style dress skirt linen ' +
  'lemon mango peach olive amber coral ivory honey sugar spice river ocean beach cloud storm flame stone ' +
  'smile laugh dance music voice story novel verse magic faith trust truth pride power focus sweet fresh ' +
  'happy lucky proud quiet vivid royal noble crown jewel satin suede denim scarf boots purse heels').split(' ');

// Score a guess, handling repeated letters correctly.
function scoreGuess(guess, answer) {
  const result = Array(5).fill('miss');
  const left = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) result[i] = 'hit';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] !== 'hit' && left[guess[i]] > 0) { result[i] = 'near'; left[guess[i]]--; }
  }
  return result;
}

async function wordGame(stage) {
  const answer = WORDS[dayNumber() % WORDS.length];
  const key = `word:${dateKey()}`;
  const guesses = await DB.get(key, []);
  let current = '';
  const board = h('div', { className: 'grid word' }), keys = h('div', { className: 'keys' }), note = h('p', { style: 'text-align:center' });
  const done = () => guesses.includes(answer) || guesses.length >= 6;
  const draw = () => {
    const marks = {};
    const rank = { miss: 0, near: 1, hit: 2 };
    guesses.forEach(g => scoreGuess(g, answer).forEach((m, i) => { if (!(rank[marks[g[i]]] >= rank[m])) marks[g[i]] = m; }));
    board.replaceChildren(...Array.from({ length: 30 }, (_, n) => {
      const row = Math.floor(n / 5), col = n % 5, g = guesses[row];
      return h('div', { className: g ? scoreGuess(g, answer)[col] : '' }, g ? g[col] : row === guesses.length ? current[col] || '' : '');
    }));
    keys.replaceChildren(...['qwertyuiop', 'asdfghjkl', '↵zxcvbnm⌫'].map(r => h('div', {}, [...r].map(c =>
      h('button', { className: `ghost ${marks[c] || ''}`, 'aria-label': c === '↵' ? 'Enter' : c === '⌫' ? 'Delete' : c, onclick: () => press(c) }, c.toUpperCase())))));
    note.textContent = guesses.includes(answer) ? 'Brilliant! Come back tomorrow for a new word.'
      : done() ? `The word was ${answer.toUpperCase()}. A new one arrives tomorrow.` : 'Guess the five-letter word. Six tries.';
  };
  const press = async c => {
    if (done()) return;
    if (c === '⌫') current = current.slice(0, -1);
    else if (c === '↵') {
      if (current.length < 5) return toast('Five letters needed');
      guesses.push(current);
      current = '';
      await DB.set(key, [...guesses]);
    } else if (current.length < 5) current += c;
    draw();
  };
  App.keyHandler = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase());
    else if (e.key === 'Backspace') press('⌫');
    else if (e.key === 'Enter') { e.preventDefault(); press('↵'); }
  };
  draw();
  stage.replaceChildren(h('h2', {}, 'Word of the day'), note, board, keys);
}

function memoryGame(stage) {
  const faces = ['👗', '👠', '👜', '💄', '🌸', '💍', '🕶️', '👒'];
  const cards = shuffle([...faces, ...faces]);
  const grid = h('div', { className: 'grid', style: 'grid-template-columns:repeat(4,1fr)' });
  const note = h('p', {}, 'Find all eight pairs.');
  let open = [], moves = 0, found = 0, locked = false;
  cards.forEach(face => {
    const b = h('button', { className: 'ghost', 'aria-label': 'Hidden card', onclick: () => {
      if (locked || b.textContent) return;
      b.textContent = face;
      b.setAttribute('aria-label', face);
      open.push(b);
      if (open.length < 2) return;
      moves++;
      if (open[0].textContent === open[1].textContent) {
        found++;
        open = [];
        note.textContent = found === faces.length ? `All pairs found in ${moves} moves.` : `Pairs: ${found} · Moves: ${moves}`;
      } else {
        locked = true;
        setTimeout(() => {
          open.forEach(x => { x.textContent = ''; x.setAttribute('aria-label', 'Hidden card'); });
          open = []; locked = false;
          note.textContent = `Pairs: ${found} · Moves: ${moves}`;
        }, 750);
      }
    } });
    grid.append(b);
  });
  stage.replaceChildren(h('h2', {}, 'Memory match'), note, grid, h('button', { onclick: () => memoryGame(stage) }, 'New game'));
}

function makePattern() {
  const r = n => 1 + Math.floor(Math.random() * n);
  const a = r(9), d = r(8) + 1, kind = r(4);
  let seq;
  if (kind === 1) seq = [0, 1, 2, 3, 4].map(i => a + d * i);
  else if (kind === 2) seq = [0, 1, 2, 3, 4].map(i => a * 2 ** i);
  else if (kind === 3) seq = [0, 1, 2, 3, 4].map(i => (a + i) ** 2);
  else { seq = [a, d]; while (seq.length < 5) seq.push(seq.at(-1) + seq.at(-2)); }
  const answer = seq.pop();
  const options = new Set([answer]);
  while (options.size < 4) options.add(Math.max(0, answer + pick([-1, 1]) * r(10)));
  return { seq, answer, options: shuffle([...options]) };
}

async function patternGame(stage) {
  let best = await DB.get('patternBest', 0), score = 0;
  const next = () => {
    const p = makePattern();
    stage.replaceChildren(h('h2', {}, 'What comes next?'),
      h('p', { className: 'soft' }, `Score ${score} · Best ${best}`),
      h('p', { className: 'quote' }, `${p.seq.join(',  ')},  ?`),
      h('div', { className: 'row' }, p.options.map(o => h('button', { onclick: async () => {
        if (o === p.answer) {
          score++;
          if (score > best) { best = score; await DB.set('patternBest', best); }
          toast('Correct!');
        } else {
          toast(`Not quite. It was ${p.answer}.`);
          score = 0;
        }
        next();
      } }, String(o)))));
  };
  next();
}

// Shuffle by making real moves so the puzzle is always solvable.
function shuffledTiles(moves = 120) {
  const t = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  let last = -1;
  const step = () => {
    const gap = t.indexOf(0);
    const to = pick([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => i !== last && adjacent(i, gap)));
    [t[gap], t[to]] = [t[to], t[gap]];
    last = gap;
  };
  for (let i = 0; i < moves; i++) step();
  while (solved(t)) step();
  return t;
}
const adjacent = (a, b) => Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1;
const solved = t => t.every((v, i) => v === (i + 1) % 9);

function slideGame(stage) {
  const tiles = shuffledTiles();
  let moves = 0;
  const grid = h('div', { className: 'grid', style: 'grid-template-columns:repeat(3,1fr);max-width:300px' });
  const note = h('p', {});
  const draw = () => {
    note.textContent = solved(tiles) ? `Solved in ${moves} moves!` : `Put 1 to 8 in order. Moves: ${moves}`;
    grid.replaceChildren(...tiles.map((v, i) => h('button', { className: v ? '' : 'ghost', 'aria-label': v ? `Tile ${v}` : 'Empty', onclick: () => {
      const gap = tiles.indexOf(0);
      if (solved(tiles) || !adjacent(i, gap)) return;
      [tiles[gap], tiles[i]] = [tiles[i], tiles[gap]];
      moves++;
      draw();
    } }, v ? String(v) : '')));
  };
  draw();
  stage.replaceChildren(h('h2', {}, 'Slide puzzle'), note, grid, h('button', { onclick: () => slideGame(stage) }, 'New puzzle'));
}

App.views.play = async () => {
  const stage = h('div', { className: 'panel' });
  const games = [['Word of the day', wordGame], ['Memory match', memoryGame], ['What comes next?', patternGame], ['Slide puzzle', slideGame]];
  const start = fn => { App.keyHandler = null; fn(stage); };
  start(wordGame);
  return [
    Cloud.enabled && h('section', { className: 'panel hero', style: 'margin-bottom:16px' },
      h('span', { className: 'tag' }, 'For two'), h('h2', { style: 'margin-top:4px' }, 'Play together'),
      h('p', {}, 'Know Me, This or That, Bible Duel, Four in a Row and Love Dice, against your partner from your own phones.'),
      h('a', { className: 'btn ghost', href: '#games' }, 'Play together')),
    h('h1', {}, 'Make me think'),
    h('div', { className: 'row', style: 'margin-bottom:14px' }, games.map(([name, fn]) => h('button', { className: 'ghost', onclick: () => start(fn) }, name))),
    stage];
};
