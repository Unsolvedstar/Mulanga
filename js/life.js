// Daily motivation and the dream board.
const MOTIVATIONS = [
  'You do not have to be fearless. You only have to begin.',
  'Small steps taken daily will carry you further than one giant leap you keep postponing.',
  'Rest is part of the work. You are allowed to pause.',
  'The woman you are becoming is built by what you choose today.',
  'Your pace is still progress.',
  'Speak to yourself the way you would speak to someone you love.',
  'You have survived every hard day so far. That counts for something.',
  'Wear what makes you stand taller.',
  'Comparison borrows your joy. Take it back.',
  'You are not behind. You are on your own road.',
  'Ask for what you want. The answer might be yes.',
  'Do one thing today that your future self will thank you for.',
  'Confidence grows every time you keep a promise to yourself.',
  'You can be soft and strong in the same breath.',
  'No is a complete and honourable sentence.',
  'Dream in detail, then work in small pieces.',
  'A slow morning does not mean a lost day.',
  'You belong in rooms you worked to enter.',
  'Mistakes are proof that you are trying something that matters.',
  'Protect your peace like it is precious, because it is.',
  'What you water grows. Choose carefully.',
  'You are allowed to outgrow old versions of yourself.',
  'Show up, even quietly.',
  'Your worth was never something you had to earn.',
  'Celebrate the little wins. They are how big ones are made.',
  'Breathe. Then take the next right step.',
  'Courage often sounds like "I will try again tomorrow."',
  'Be the friend to yourself that you are to everyone else.',
  'Elegance is knowing who you are and not rushing to prove it.',
  'The best time to believe in yourself is before the evidence arrives.',
  'Today is a fresh page. Write something kind on it.',
];
const motivationFor = day => MOTIVATIONS[day % MOTIVATIONS.length];

// A streak counts consecutive days on which she opened the app.
async function checkIn() {
  const s = await DB.get('streak', { last: '', count: 0 });
  const today = dateKey();
  if (s.last === today) return s.count;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const count = s.last === dateKey(y) ? s.count + 1 : 1;
  await DB.set('streak', { last: today, count });
  return count;
}

function editDream(dream) {
  let image = dream.image;
  const preview = h('img', { className: 'preview', alt: '', src: image || '', hidden: !image });
  const title = h('input', { value: dream.title || '', placeholder: 'e.g. My Range Rover', maxLength: 60 });
  const why = h('textarea', { value: dream.why || '', placeholder: 'Why does it matter to you?', rows: 3, maxLength: 400 });
  const target = h('input', { type: 'number', min: 0, step: 'any', value: dream.target || '', placeholder: 'Optional' });
  modal(h('h2', {}, dream.id ? 'Edit dream' : 'New dream'),
    preview,
    filePicker('Choose a picture', src => { image = src; preview.src = src; preview.hidden = false; }),
    h('label', {}, 'My dream', title),
    h('label', {}, 'My why', why),
    h('label', {}, 'Savings goal', target),
    h('div', { className: 'row' },
      h('button', { onclick: async () => {
        if (!title.value.trim()) return toast('Give your dream a name');
        await DB.put({ saved: 0, ...dream, id: dream.id || uid(), kind: 'dream', created: dream.created || Date.now(),
          image, title: title.value.trim(), why: why.value.trim(), target: +target.value || 0 });
        closeModal(); App.render();
      } }, 'Save'),
      dream.id && h('button', { className: 'ghost', onclick: async () => {
        if (!confirm('Delete this dream?')) return;
        await DB.remove(dream.id); closeModal(); App.render();
      } }, 'Delete')));
}

function dreamPin(d) {
  const percent = d.target ? Math.min(100, Math.round(d.saved / d.target * 100)) : null;
  const amount = h('input', { type: 'number', step: 'any', placeholder: 'Amount', style: 'width:100px', 'aria-label': 'Amount saved' });
  return h('article', { className: 'pin' },
    d.image && h('img', { src: d.image, alt: d.title }),
    h('div', { className: 'body' },
      h('span', { className: 'tag' }, 'Dream'), h('h3', {}, d.title),
      d.why && h('p', { className: 'soft' }, d.why),
      d.target > 0 && [
        h('div', { className: 'bar' }, h('i', { style: `width:${percent}%` })),
        h('p', {}, `${d.saved.toLocaleString()} of ${d.target.toLocaleString()} (${percent}%)`),
        h('div', { className: 'row' }, amount, h('button', { className: 'small', onclick: async () => {
          const n = +amount.value;
          if (!n) return toast('Type an amount first');
          await DB.put({ ...d, saved: Math.max(0, Math.round((d.saved + n) * 100) / 100) });
          App.render();
        } }, 'Add savings'))],
      h('button', { className: 'ghost small', style: 'margin-top:8px', onclick: () => editDream(d) }, 'Edit')));
}

App.views.dream = async () => {
  const dreams = (await DB.items()).filter(i => i.kind === 'dream');
  return [h('h1', {}, 'My dream board'),
    h('div', { className: 'row', style: 'margin-bottom:14px' }, h('button', { onclick: () => editDream({}) }, 'Add a dream')),
    dreams.length ? h('div', { className: 'masonry' }, dreams.map(dreamPin))
      : h('p', { className: 'empty' }, 'A car, a home, a trip, a degree. Put it where you can see it.')];
};
