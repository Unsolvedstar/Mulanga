// Faith, romance and games for two. Everything here is shared through Us (see us.js),
// so both phones see it live, however far apart they are.
// Content marked "married" only appears once the couple says they are married (Hebrews 13:4).

const ROMANCE_QUESTIONS = [
  'What was the first thing that attracted you to me?',
  'When do you feel most desired by me?',
  'What is the most romantic thing I have ever done for you?',
  'Describe our perfect date, from start to finish.',
  'Which outfit of mine do you love most?',
  'What song would you want us to slow dance to tonight?',
  'Where would you love me to take you on a surprise weekend?',
  'What do you remember about our first kiss?',
  'What compliment would you love to hear from me more often?',
  'What small touch from me makes you melt?',
  'If you wrote me a love letter today, what would the first line be?',
  'What do you love about my smile?',
  'Which memory of us still makes you blush?',
  'How do you like to be surprised?',
  'What would make you feel pursued by me again?',
  'What is your favourite way to spend an evening alone with me?',
  'What would a perfect anniversary look like to you?',
  'When did you last feel butterflies because of me?',
  'What flower, scent or colour reminds you of me?',
  'What do you want to tell me but feel shy about?',
  'What romantic tradition would you like us to start?',
  'What does feeling cherished look like for you?',
  'If we renewed our vows tomorrow, what would you promise?',
  'How could I flirt with you more?',
  'Which photo of me do you find the most attractive?',
  'What is your favourite thing to do just before we fall asleep?',
  'Where is the most romantic place we have been together?',
  'If you had one evening and no budget, how would you romance me?',
  'When do you feel most beautiful or handsome around me?',
  'What is one thing I did early on that won your heart?',
];

const FAITH_QUESTIONS = [
  'How can I pray for you this week?',
  'Which verse has carried you through a hard season?',
  'Where have you seen God at work in our relationship?',
  'What does it mean to you that God is the third strand in our cord? (Ecclesiastes 4:12)',
  'How can we make praying together a habit?',
  'Which person in the Bible do you relate to most, and why?',
  'What is God teaching you right now?',
  'How could we serve others together?',
  'What does "charity suffereth long, and is kind" look like in our home?',
  'Is there something you need to forgive, or to ask forgiveness for?',
  'What blessing are you thanking God for today?',
  'What would a Sabbath rest together look like for us?',
  'How do you want our faith to shape our money, our home and our future?',
  'Which worship song speaks to you most right now?',
  'Which promise of God are you holding onto for our future?',
  'How can I encourage your walk with God?',
  'What does a godly husband look like to you?',
  'What does a godly wife look like to you?',
  'What did you learn about faith from your parents?',
  'Which book of the Bible would you like us to read together next?',
];

const INTIMATE_QUESTIONS = [
  'What is one thing I do that makes you feel most desired?',
  'Where do you most love to be kissed?',
  'What time of day are you most in the mood?',
  'What helps you relax and feel close before we make love?',
  'Which memory of our intimacy do you treasure most?',
  'Is there something new you would like us to try together?',
  'How can I help you feel more beautiful or attractive in the bedroom?',
  'Which words from me turn you on?',
  'What does a perfect night of romance and intimacy look like to you?',
  'How often would you love us to make love?',
  'What gets in the way of intimacy for you, and how can I help?',
  'What kind of touch do you crave most?',
  'What do you find most attractive about my body?',
  'Would you like more slow evenings or more spontaneous moments?',
  'What would you love to see me wear?',
  'How can we keep our bedroom a place of rest and delight?',
  'What would you like me to do more often when we are close?',
  'What makes you feel safe enough to be fully yourself with me?',
  'What is your favourite way to be woken up by me?',
  'What does the Song of Solomon teach you about delighting in each other?',
];

const LOVE_CHALLENGES = [
  'Send a voice note telling them three things you admire about them.',
  'Pray for them out loud today, even if it is over the phone.',
  'Hold their hand for a full minute without saying anything.',
  'Write a short love note and hide it where they will find it.',
  'Tell them about a moment you were proud of them.',
  'Make or buy their favourite drink, just because.',
  'Give them a 20-second hug. It calms you both.',
  'Read today’s verse to each other.',
  'Ask "How can I make your day easier?" and then do it.',
  'Send them a photo of a memory you love.',
  'Compliment them in front of someone else.',
  'Put your phones away for the first hour you are together.',
  'Plan a surprise for this weekend, however small.',
  'Tell them one thing you love about their character.',
  'Dance together in the kitchen to one song.',
  'Thank them for something they do every day that you never mention.',
  'Kiss them like you did when you first fell in love.',
  'Write down a prayer for your future together and share it.',
  'Cook or order their favourite meal.',
  'Ask about their day and listen without trying to fix anything.',
  'Give them a back or shoulder massage.',
  'Send a message at lunchtime: "I am thinking of you."',
  'Look through your early photos together.',
  'Tell them which of your promises you kept for them today.',
  'Do one of their chores without being asked.',
  'Flirt with them by message as if you were still dating.',
  'Bless them with a verse that reminds you of them.',
  'Keep this evening free for just the two of you.',
  'Tell them what you find most attractive about them.',
  'Forgive something small, out loud, and let it go.',
];

const MARRIED_CHALLENGES = [
  'Plan an evening of intimacy tonight: candles, music, no rush.',
  'Send a flirty message hinting at what you want later.',
  'Go to bed at the same time tonight.',
  'Take a slow shower or bath together.',
  'Tell them exactly what you find irresistible about them.',
  'Give them a long massage, with no expectations.',
  'Wear something tonight that you know they love.',
  'Kiss for a full minute before you get out of bed.',
  'Whisper something only a husband or wife should hear.',
  'Surprise them with a romantic night where you take care of every detail.',
];

// "Know Me": answer about yourself, then guess your partner's answers.
const KNOW_QS = [
  { q: 'My ideal date night is…', o: ['Dinner out', 'A cosy night in', 'An adventure outdoors', 'Dancing or live music'] },
  { q: 'When I am stressed, I most need…', o: ['A hug', 'Some space', 'To talk it through', 'Help with my tasks'] },
  { q: 'My love language is mostly…', o: ['Words of affirmation', 'Quality time', 'Physical touch', 'Acts of service', 'Gifts'] },
  { q: 'My favourite time of day is…', o: ['Early morning', 'Midday', 'Evening', 'Late night'] },
  { q: 'If I could travel anywhere tomorrow, I would pick…', o: ['A beach', 'The mountains', 'A big city', 'A safari'] },
  { q: 'My comfort food is…', o: ['Something sweet', 'Pap and meat', 'Pizza or burgers', 'A home-cooked stew'] },
  { q: 'The gift I would love most is…', o: ['Something handmade', 'Jewellery or a watch', 'An experience', 'Clothes or shoes'] },
  { q: 'On a free Saturday I would rather…', o: ['Sleep in', 'See friends', 'Work on a project', 'Spend it with family'] },
  { q: 'What makes me feel most loved is…', o: ['Hearing "I love you"', 'Your full attention', 'Being held', 'You helping me'] },
  { q: 'My dream home has…', o: ['A big garden', 'A beautiful view', 'A cosy kitchen', 'Room for lots of guests'] },
  { q: 'In an argument, I tend to…', o: ['Go quiet', 'Want to fix it right away', 'Need time first', 'Get emotional'] },
  { q: 'My favourite season is…', o: ['Summer', 'Autumn', 'Winter', 'Spring'] },
  { q: 'I feel closest to God when…', o: ['Praying alone', 'Worshipping at church', 'Out in nature', 'Serving others'] },
  { q: 'When I am sad, comfort me with…', o: ['Kind words', 'A hug', 'Quiet company', 'A distraction'] },
  { q: 'My biggest dream for us is…', o: ['A family', 'Travelling the world', 'Building a business', 'A peaceful home'] },
  { q: 'My favourite kind of movie is…', o: ['Romance', 'Action', 'Comedy', 'Drama or thriller'] },
  { q: 'I would rather receive…', o: ['A love letter', 'Flowers', 'A surprise date', 'Breakfast in bed'] },
  { q: 'What I am most proud of is…', o: ['My work', 'My faith', 'My family', 'How I have grown'] },
  { q: 'My favourite way to relax is…', o: ['Music', 'A series or movie', 'A walk', 'A nap'] },
  { q: 'If I won a lot of money, first I would…', o: ['Buy a house', 'Give to others', 'Travel', 'Save and invest'] },
  { q: 'I feel most attractive when…', o: ['I am dressed up', 'You compliment me', 'I am well rested', 'I have worked out'] },
  { q: 'My favourite drink is…', o: ['Coffee', 'Tea', 'Juice or a smoothie', 'Something fizzy'] },
  { q: 'I am happiest when we…', o: ['Laugh together', 'Pray together', 'Go out together', 'Just sit close'] },
  { q: 'I am more of a…', o: ['Morning person', 'Night owl', 'Bit of both', 'Depends on the day'] },
];
const KNOW_MARRIED = [
  { q: 'Where do I most love to be kissed?', o: ['Lips', 'Neck', 'Forehead', 'Hands'] },
  { q: 'My favourite time for intimacy is…', o: ['Morning', 'Afternoon', 'Night', 'Whenever you start it'] },
  { q: 'What puts me in the mood most is…', o: ['Romantic words', 'Being cared for', 'Touch and cuddles', 'A date first'] },
  { q: 'I would love more…', o: ['Slow evenings', 'Spontaneous moments', 'Kissing', 'Massages'] },
  { q: 'What I find most attractive about you is…', o: ['Your eyes', 'Your smile', 'Your body', 'Your voice'] },
  { q: 'The best setting for romance is…', o: ['Candles and music', 'A hotel getaway', 'Our own bed', 'Somewhere new'] },
  { q: 'After a long day, I would rather…', o: ['Be held', 'Be massaged', 'Talk', 'Be seduced'] },
  { q: 'What I love you wearing most is…', o: ['Something elegant', 'Something casual', 'Your sleepwear', 'Nothing at all'] },
];

const THIS_OR_THAT = [
  ['Sunrise', 'Sunset'], ['Beach', 'Mountains'], ['Breakfast in bed', 'Dinner out'], ['Love letter', 'Surprise gift'],
  ['Movie night', 'Game night'], ['Dancing', 'Stargazing'], ['Coffee', 'Tea'], ['Road trip', 'Flight'],
  ['Big wedding', 'Small wedding'], ['Cuddling', 'Long talks'], ['City break', 'Bush getaway'], ['Cook together', 'Order in'],
  ['Morning prayer', 'Evening prayer'], ['Hymns', 'Worship songs'], ['Holding hands', 'Arm around the shoulders'],
  ['Rainy day in', 'Sunny day out'], ['Picnic', 'Restaurant'], ['Plan everything', 'Be spontaneous'], ['Messages', 'Phone calls'],
  ['Sweet', 'Savoury'], ['Summer', 'Winter'], ['Early night', 'Late night'], ['Flowers', 'Chocolate'], ['Photos', 'Videos'],
  ['Save the money', 'Spend it on memories'], ['Quiet anniversary', 'Big celebration'], ['Kiss on the forehead', 'Kiss on the hand'],
  ['Slow dance', 'Fast dance'], ['Bible study together', 'Serve together'], ['Surprise party', 'Quiet dinner'],
];
const THIS_OR_THAT_MARRIED = [
  ['Lights on', 'Lights off'], ['Morning', 'Night'], ['Slow', 'Spontaneous'], ['Our bedroom', 'Somewhere new'],
  ['Massage', 'Bath together'], ['Lingerie', 'Pyjamas'], ['Whispered words', 'Love notes'], ['Weekend away', 'Night at home'],
];

// [question, right answer, wrong, wrong, wrong]. Wording follows the King James Version.
const BIBLE_QUIZ = [
  ['Who said "Whither thou goest, I will go"?', 'Ruth', 'Naomi', 'Esther', 'Rebekah'],
  ['How many years in all did Jacob serve Laban for Rachel?', '14', '7', '10', '21'],
  ['What did Jesus turn water into at the wedding?', 'Wine', 'Milk', 'Oil', 'Honey'],
  ['In which town was that wedding?', 'Cana', 'Nazareth', 'Bethany', 'Capernaum'],
  ['Who was Isaac’s wife?', 'Rebekah', 'Rachel', 'Leah', 'Sarah'],
  ['Who was Jacob’s first wife?', 'Leah', 'Rachel', 'Dinah', 'Zipporah'],
  ['Who was the wife of Moses?', 'Zipporah', 'Miriam', 'Deborah', 'Hannah'],
  ['Whom did Boaz marry?', 'Ruth', 'Naomi', 'Orpah', 'Tamar'],
  ['Who was the wife of the prophet Hosea?', 'Gomer', 'Jezebel', 'Abigail', 'Huldah'],
  ['Who was Priscilla’s husband?', 'Aquila', 'Silas', 'Timothy', 'Apollos'],
  ['Who was the husband of Elisabeth, mother of John the Baptist?', 'Zacharias', 'Simeon', 'Joseph', 'Nicodemus'],
  ['Which queen risked her life to save her people?', 'Esther', 'Vashti', 'Jezebel', 'The queen of Sheba'],
  ['Who raised Esther?', 'Mordecai', 'Haman', 'Ahasuerus', 'Nehemiah'],
  ['How old was Abraham when Isaac was born?', '100', '75', '90', '120'],
  ['How old was Isaac when he married Rebekah?', '40', '20', '30', '60'],
  ['Where did Abraham’s servant meet Rebekah?', 'At a well', 'In the temple', 'At a market', 'In a field'],
  ['Who was Ruth’s mother-in-law?', 'Naomi', 'Orpah', 'Leah', 'Elisabeth'],
  ['Which wife of David was King Saul’s daughter?', 'Michal', 'Abigail', 'Bathsheba', 'Ahinoam'],
  ['Who betrayed Samson to the Philistines?', 'Delilah', 'Jezebel', 'Herodias', 'Sapphira'],
  ['Which chapter is known as the love chapter?', '1 Corinthians 13', 'John 3', 'Psalm 23', 'Romans 8'],
  ['Of faith, hope and charity, which is the greatest?', 'Charity', 'Faith', 'Hope', 'They are equal'],
  ['What is the first fruit of the Spirit in Galatians 5:22?', 'Love', 'Joy', 'Peace', 'Faith'],
  ['"Many waters cannot quench …"', 'love', 'fire', 'thirst', 'hope'],
  ['"A threefold cord is not quickly …"', 'broken', 'tied', 'made', 'undone'],
  ['"Let not the sun go down upon your …"', 'wrath', 'pride', 'sorrow', 'tears'],
  ['"A soft answer turneth away …"', 'wrath', 'pride', 'sorrow', 'foolishness'],
  ['"Whoso findeth a wife findeth a …"', 'good thing', 'crown', 'treasure', 'blessing'],
  ['"Two are better than …"', 'one', 'three', 'none', 'many'],
  ['"What therefore God hath joined together, let not man put …"', 'asunder', 'away', 'apart', 'aside'],
  ['"Husbands, love your wives, even as Christ also loved the …"', 'church', 'world', 'disciples', 'people'],
  ['How many wives did King Solomon have?', '700', '300', '100', '1,000'],
  ['Whom did David see bathing from his roof?', 'Bathsheba', 'Abigail', 'Michal', 'Tamar'],
  ['"Charity suffereth long, and is …"', 'kind', 'patient', 'gentle', 'meek'],
  ['A virtuous woman’s price is far above …', 'rubies', 'gold', 'silver', 'pearls'],
  ['Which husband and wife lied about the price of their land?', 'Ananias and Sapphira', 'Aquila and Priscilla', 'Zacharias and Elisabeth', 'Abraham and Sarah'],
  ['Who was the first woman?', 'Eve', 'Sarah', 'Adah', 'Hannah'],
  ['From what did God make the woman?', 'A rib from the man', 'Dust', 'Clay', 'Water'],
  ['Which book says "Set me as a seal upon thine heart"?', 'Song of Solomon', 'Psalms', 'Proverbs', 'Ruth'],
  ['"Charity shall cover the multitude of …"', 'sins', 'wrongs', 'faults', 'tears'],
  ['Who wrote the letters to the Corinthians?', 'Paul', 'Peter', 'John', 'James'],
];

const DARES = [
  'Sing them a line of a love song.',
  'Write them a three-line love poem.',
  'Send a selfie with your most loving face.',
  'Tell them five things you love about them without stopping.',
  'Plan your next date and tell them the details.',
  'Record a voice note praying a blessing over them.',
  'Make them tea or coffee the next time you are together.',
  'Tell them the moment you knew you loved them.',
  'Make a photo of them your phone wallpaper for a week.',
  'Give a 30-second speech about how wonderful they are.',
  'Do the dishes the next time you are together.',
  'Send them a song that reminds you of them, and say why.',
  'Describe your favourite memory together in detail.',
  'Give them a foot rub the next time you are together.',
  'Let them choose the next movie, with no complaints.',
];
const MARRIED_DARES = [
  'Give them a slow massage tonight, wherever they choose.',
  'Kiss their neck for thirty seconds.',
  'Whisper what you would like to do with them later.',
  'Let them plan tonight, and say yes.',
  'Undress them slowly tonight.',
  'Send a flirty message that will make them blush.',
  'Take a bath or shower together.',
  'Wear what they choose to bed tonight.',
  'Kiss them in five different places.',
  'Tell them your favourite memory of making love.',
];

const DICE = {
  sweet: { actions: ['Kiss', 'Hold', 'Stroke', 'Massage', 'Gently touch', 'Slowly kiss'], places: ['hands', 'forehead', 'cheek', 'shoulders', 'hair', 'lips'] },
  married: { actions: ['Kiss', 'Caress', 'Massage', 'Nibble', 'Blow softly on', 'Tease'], places: ['neck', 'ear', 'lips', 'back', 'thighs', 'anywhere you like'] },
  times: ['for 10 seconds', 'for 30 seconds', 'for a whole minute', 'until they say stop'],
};

const GAME_NAMES = { know: 'Know Me', match: 'This or That', bible: 'Bible Duel', four: 'Four in a Row' };
const GAME_ABOUT = {
  know: 'Answer six questions about yourself, then guess their answers. Whoever knows the other better wins.',
  match: 'Choose one of two, ten times, and see how often you agree.',
  bible: 'Seven Bible questions about love and marriage. Most right answers wins; if you tie, the faster one wins.',
  four: 'Take turns dropping hearts. Four in a row wins. Play live from your own phones.',
};

const isMarried = () => Boolean(Us.get('married')?.on);
const knowBank = married => married ? [...KNOW_QS, ...KNOW_MARRIED] : KNOW_QS;
const matchBank = married => married ? [...THIS_OR_THAT, ...THIS_OR_THAT_MARRIED] : THIS_OR_THAT;
const sample = (n, k) => shuffle([...Array(n).keys()]).slice(0, k);
const seeded = (text, n) => { let x = 7; for (const c of text) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % n; };
const dareFor = (gid, married) => { const list = married ? [...DARES, ...MARRIED_DARES] : DARES; return list[seeded(gid, list.length)]; };

// The question both answer today. Same on both phones.
function dailyQuestion() {
  const pools = [QUESTIONS, ROMANCE_QUESTIONS, FAITH_QUESTIONS, ROMANCE_QUESTIONS, QUESTIONS, isMarried() ? INTIMATE_QUESTIONS : ROMANCE_QUESTIONS];
  const n = dayNumber(), pool = pools[n % pools.length];
  return pool[Math.floor(n / pools.length) % pool.length];
}
function todaysChallenge() {
  const n = dayNumber();
  if (isMarried() && n % 3 === 0) return MARRIED_CHALLENGES[Math.floor(n / 3) % MARRIED_CHALLENGES.length];
  return LOVE_CHALLENGES[n % LOVE_CHALLENGES.length];
}

// ---------- Cards for the Us page and home ----------

function verseCard() {
  const v = verseFor();
  const read = () => {
    const say = new SpeechSynthesisUtterance(`${v.text} ${v.ref}.`);
    speechSynthesis.cancel();
    speechSynthesis.speak(say);
  };
  return h('section', { className: 'panel verse' },
    h('span', { className: 'tag' }, 'Today’s verse'),
    h('p', { className: 'scripture' }, v.text),
    h('p', { className: 'ref' }, `${v.ref} · KJV`),
    'speechSynthesis' in window && h('button', { className: 'ghost small', onclick: read }, 'Read it aloud'));
}

function challengeCard() {
  const key = `challenge:${dateKey()}`, mine = Us.get(Us.mine(key)), theirs = Us.get(Us.theirs(key));
  const partner = Us.nameOf(Us.partner);
  return card('Today’s love challenge', null,
    h('p', { className: 'quote' }, todaysChallenge()),
    h('div', { className: 'row' },
      mine ? h('span', { className: 'done-mark' }, '✓ You did it')
        : h('button', { className: 'small', onclick: async () => { if (await Us.write(Us.mine(key), { at: Date.now() })) App.render(); } }, 'I did it'),
      h('span', { className: 'soft' }, theirs ? `✓ ${partner} did it` : `${partner} has not yet`)));
}

function prayerCard() {
  const prayers = Us.list('prayer:').sort((a, b) => b.data.at - a.data.at);
  const open = prayers.filter(r => !r.data.answered), answered = prayers.filter(r => r.data.answered);
  const text = h('input', { placeholder: 'Something to pray about together', maxLength: 200, style: 'flex:1;min-width:0' });
  const add = async () => {
    if (!text.value.trim()) return toast('Type a prayer request first');
    if (await Us.write(`prayer:${uid()}`, { text: text.value.trim(), by: Us.me, at: Date.now(), answered: false })) App.render();
  };
  return card('Praying together', '“Where two or three are gathered…”',
    h('p', { className: 'soft' }, 'Keep a shared prayer list, and mark what God has answered.'),
    open.map(r => h('div', { className: 'plan' },
      h('span', {}, r.data.text, h('small', { className: 'soft' }, ` · ${r.data.by === Us.me ? 'you' : Us.nameOf(r.data.by)}`)),
      h('button', { className: 'ghost small', onclick: async () => {
        if (await Us.write(r.id, { ...r.data, answered: true, answeredAt: Date.now() })) { App.render(); toast('Praise God!'); }
      } }, 'Answered'),
      h('button', { className: 'ghost small', 'aria-label': `Remove ${r.data.text}`, onclick: async () => {
        if (confirm('Remove this prayer request?') && await Us.erase(r.id)) App.render();
      } }, '×'))),
    !open.length && h('p', {}, 'No requests yet.'),
    h('div', { className: 'row', style: 'margin-top:8px' }, text, h('button', { className: 'small', onclick: add }, 'Add')),
    answered.length > 0 && h('details', { style: 'margin-top:10px' },
      h('summary', {}, `${plural(answered.length, 'answered prayer')} 🙏`),
      answered.map(r => h('p', {}, `✓ ${r.data.text}`, h('small', { className: 'soft' }, ` · ${fmtDate(r.data.answeredAt)}`)))));
}

function aboutUsCard() {
  const married = isMarried();
  const box = h('input', { type: 'checkbox', checked: married, onchange: async e => {
    if (await Us.write('married', { on: e.target.checked, by: Us.me, at: Date.now() })) App.render();
    else e.target.checked = married;
  } });
  return card('About us', 'Are you married?',
    h('label', { className: 'plan' }, box, h('span', {}, 'We are married')),
    h('p', { className: 'soft' }, '“Marriage is honourable in all, and the bed undefiled” (Hebrews 13:4). Married couples also get intimate questions, challenges and games. Either of you can change this.'));
}

function playCard() {
  const waiting = Us.list('game:').filter(r => gameStatus(r).yourTurn).length;
  return card('Play together', waiting ? `${plural(waiting, 'game')} waiting for you` : 'Games for two',
    h('p', {}, 'Know Me, This or That, Bible Duel, Four in a Row and Love Dice. Play from your own phones, wherever you are.'),
    h('a', { className: 'btn', href: '#games' }, 'Play'));
}

// ---------- Games ----------

function gameResult(row) {
  const g = row.data, gid = row.id.slice(5);
  if (g.type === 'four') return { done: Boolean(g.winner), winner: g.winner && g.winner !== 'draw' ? g.winner : null };
  const mine = Us.get(Us.mine(`play:${gid}`)), theirs = Us.get(Us.theirs(`play:${gid}`));
  if (!mine?.done || !theirs?.done) return { done: false, mine, theirs };
  if (g.type === 'match') return { done: true, winner: null, mine, theirs, agree: mine.answers.filter((a, i) => a === theirs.answers[i]).length };
  let my, their;
  if (g.type === 'know') {
    my = mine.guesses.filter((x, i) => x === theirs.answers[i]).length;
    their = theirs.guesses.filter((x, i) => x === mine.answers[i]).length;
  } else { my = mine.score; their = theirs.score; }
  let winner = my > their ? Us.me : their > my ? Us.partner : null;
  if (!winner && g.type === 'bible' && mine.ms !== theirs.ms) winner = mine.ms < theirs.ms ? Us.me : Us.partner;
  return { done: true, mine, theirs, my, their, winner };
}

function gameStatus(row) {
  const g = row.data, r = gameResult(row), partner = Us.nameOf(Us.partner);
  if (r.done) return { text: r.winner === Us.me ? 'You won' : r.winner ? `${partner} won` : g.type === 'match' ? `You agreed ${r.agree} of ${g.items.length}` : 'A tie', done: true };
  if (g.type === 'four') return g.turn === Us.me ? { text: 'Your move', yourTurn: true } : { text: `${partner}’s move` };
  return r.mine?.done ? { text: `Waiting for ${partner}` } : { text: 'Your turn', yourTurn: true };
}

async function newGame(type) {
  if (['match', 'bible'].includes(type) && !Plus.allows(GAME_NAMES[type])) return;
  const married = isMarried(), id = `game:${uid()}`;
  const data = { type, at: Date.now(), by: Us.me, married };
  if (type === 'know') data.items = sample(knowBank(married).length, 6);
  if (type === 'match') data.items = sample(matchBank(married).length, 10);
  if (type === 'bible') data.items = sample(BIBLE_QUIZ.length, 7);
  if (type === 'four') Object.assign(data, { board: '.'.repeat(42), turn: Us.me, winner: null, last: -1 });
  if (await Us.write(id, data)) { Push.send(id); openGame(id); }
}

function openGame(id) {
  const state = { step: 0, answers: [], guesses: [], score: 0, order: {}, start: 0 };
  const draw = () => {
    const row = Us.rows.get(id);
    if (!row) { Us.watch = null; closeModal(); return; }
    modal(...(row.data.type === 'four' ? fourView(row) : quizView(row, state, draw)));
  };
  Us.watch = draw;
  document.getElementById('modal').addEventListener('close', () => {
    if (Us.watch === draw) Us.watch = null;
    App.render();
  }, { once: true });
  draw();
}

function quizView(row, s, redraw) {
  const g = row.data, gid = row.id.slice(5), partner = Us.nameOf(Us.partner);
  const myId = Us.mine(`play:${gid}`);
  const head = [h('span', { className: 'tag' }, GAME_NAMES[g.type]), h('h2', { style: 'margin-top:4px' }, GAME_NAMES[g.type])];
  if (Us.get(myId)?.done) return [...head, ...resultsView(row)];

  const steps = g.type === 'know' ? g.items.flatMap(i => [{ i, who: 'me' }, { i, who: 'guess' }]) : g.items.map(i => ({ i }));
  if (!s.start) s.start = Date.now();
  const step = steps[s.step];
  const finish = async () => {
    const data = { done: true, at: Date.now(), answers: s.answers };
    if (g.type === 'know') data.guesses = s.guesses;
    if (g.type === 'bible') Object.assign(data, { score: s.score, ms: Date.now() - s.start });
    if (await Us.write(myId, data)) { Push.send(myId); redraw(); }
    else { s.step--; redraw(); }
  };
  const choose = value => {
    if (g.type === 'know') (step.who === 'me' ? s.answers : s.guesses).push(value);
    else s.answers.push(value);
    if (g.type === 'bible') {
      if (value === 0) { s.score++; toast('Correct!'); }
      else toast(`The answer: ${BIBLE_QUIZ[step.i][1]}`);
    }
    s.step++;
    if (s.step >= steps.length) finish(); else redraw();
  };

  let prompt, options;
  if (g.type === 'know') {
    const q = knowBank(g.married)[step.i];
    prompt = [h('p', { className: 'tag' }, step.who === 'me' ? 'About you' : `Guess ${partner}’s answer`), h('h3', {}, q.q)];
    options = q.o.map((o, n) => [o, n]);
  } else if (g.type === 'match') {
    const pair = matchBank(g.married)[step.i];
    prompt = [h('h3', {}, 'Which do you prefer?')];
    options = pair.map((o, n) => [o, n]);
  } else {
    const item = BIBLE_QUIZ[step.i];
    s.order[step.i] ||= shuffle([0, 1, 2, 3]);
    prompt = [h('h3', {}, item[0])];
    options = s.order[step.i].map(n => [item[n + 1], n]);
  }
  return [...head,
    h('div', { className: 'bar' }, h('i', { style: `width:${Math.round(s.step / steps.length * 100)}%` })),
    h('p', { className: 'soft' }, `${s.step + 1} of ${steps.length}`),
    ...prompt,
    h('div', { className: 'choices' }, options.map(([label, value]) => h('button', { className: 'choice', onclick: () => choose(value) }, label)))];
}

function resultsView(row) {
  const g = row.data, gid = row.id.slice(5), r = gameResult(row), partner = Us.nameOf(Us.partner);
  if (!r.done) return [h('p', { className: 'partner' }, `Your answers are in. Now it is ${partner}’s turn. The results appear here when they finish.`)];
  const out = [];
  if (g.type === 'know') {
    const bank = knowBank(g.married);
    out.push(h('p', { className: 'big' }, `${r.my} – ${r.their}`),
      h('p', {}, `You guessed ${r.my} of ${g.items.length} right. ${partner} guessed ${r.their}.`));
    g.items.forEach((qi, n) => {
      const q = bank[qi], hit = r.mine.guesses[n] === r.theirs.answers[n], theyHit = r.theirs.guesses[n] === r.mine.answers[n];
      out.push(h('div', { className: 'note' }, h('strong', {}, q.q),
        h('p', {}, `${partner}: ${q.o[r.theirs.answers[n]]}. Your guess: ${q.o[r.mine.guesses[n]]} ${hit ? '✓' : '✗'}`),
        h('p', { className: 'soft' }, `You: ${q.o[r.mine.answers[n]]}. ${partner} guessed: ${q.o[r.theirs.guesses[n]]} ${theyHit ? '✓' : '✗'}`)));
    });
  } else if (g.type === 'match') {
    const bank = matchBank(g.married);
    out.push(h('p', { className: 'big' }, `${r.agree} of ${g.items.length}`), h('p', {}, 'times you chose the same. Talk about the ones you did not!'));
    g.items.forEach((pi, n) => {
      const pair = bank[pi], same = r.mine.answers[n] === r.theirs.answers[n];
      out.push(h('p', { className: 'note' }, `${same ? '💞' : '↔'} ${pair[0]} or ${pair[1]}: you ${pair[r.mine.answers[n]]}, ${partner} ${pair[r.theirs.answers[n]]}`));
    });
  } else {
    const secs = ms => `${Math.round(ms / 1000)}s`;
    out.push(h('p', { className: 'big' }, `${r.my} – ${r.their}`),
      h('p', {}, `You: ${r.my} right in ${secs(r.mine.ms)}. ${partner}: ${r.their} right in ${secs(r.theirs.ms)}.`));
    g.items.forEach(i => out.push(h('p', { className: 'note' }, `${BIBLE_QUIZ[i][0]} `, h('strong', {}, BIBLE_QUIZ[i][1]))));
  }
  return [h('p', { className: 'quote' }, r.winner === Us.me ? 'You won! 🏆' : r.winner ? `${partner} won! 🏆` : g.type === 'match' ? 'Love is a choice ♥' : 'A tie!'),
    dareBox(gid, g.married, r.winner), ...out];
}

function dareBox(gid, married, winner) {
  const who = winner === Us.me ? `${Us.nameOf(Us.partner)}’s love dare` : winner ? 'Your love dare' : 'A love dare for you both';
  return h('div', { className: 'partner' }, h('strong', {}, who), h('p', { style: 'margin:4px 0 0' }, dareFor(gid, married)));
}

function fourWins(b, idx) {
  const r0 = Math.floor(idx / 7), c0 = idx % 7, piece = b[idx];
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let n = 1;
    for (const dir of [1, -1]) {
      let r = r0 + dr * dir, c = c0 + dc * dir;
      while (r >= 0 && r < 6 && c >= 0 && c < 7 && b[r * 7 + c] === piece) { n++; r += dr * dir; c += dc * dir; }
    }
    if (n >= 4) return true;
  }
  return false;
}

function fourView(row) {
  const g = row.data, me = Us.me, partner = Us.nameOf(Us.partner);
  const mine = g.by === me ? 'a' : 'b';
  const board = [...g.board];
  const status = g.winner ? (g.winner === 'draw' ? 'A draw!' : g.winner === me ? 'You won! 🏆' : `${partner} won!`)
    : g.turn === me ? 'Your move: tap a column' : `Waiting for ${partner}…`;
  const drop = async col => {
    if (g.winner || g.turn !== me) return;
    let idx = -1;
    for (let r = 5; r >= 0; r--) if (board[r * 7 + col] === '.') { idx = r * 7 + col; break; }
    if (idx < 0) return toast('That column is full');
    board[idx] = mine;
    const won = fourWins(board, idx), full = !board.includes('.');
    const next = { ...g, board: board.join(''), turn: Us.partner, last: idx, winner: won ? me : full ? 'draw' : null };
    if (await Us.write(row.id, next)) { Push.send(row.id); Us.watch?.(); }
  };
  const grid = h('div', { className: 'four', role: 'grid', 'aria-label': 'Four in a Row board' },
    board.map((cell, i) => h('button', {
      className: `cell ${cell === '.' ? '' : cell === mine ? 'mine' : 'theirs'} ${i === g.last ? 'last' : ''}`,
      'aria-label': `Column ${i % 7 + 1}${cell === '.' ? '' : cell === mine ? ', yours' : `, ${partner}’s`}`,
      disabled: Boolean(g.winner) || g.turn !== me,
      onclick: () => drop(i % 7) }, cell === '.' ? '' : '♥')));
  return [h('span', { className: 'tag' }, 'Four in a Row'), h('h2', { style: 'margin-top:4px' }, status), grid,
    h('p', { className: 'soft' }, h('span', { className: 'dot mine' }), ' You  ', h('span', { className: 'dot theirs' }, ''), ` ${partner}`),
    g.winner && g.winner !== 'draw' && dareBox(row.id.slice(5), g.married, g.winner)];
}

function gameItem(row) {
  const st = gameStatus(row);
  const remove = async () => {
    if (!confirm('Remove this game for both of you?')) return;
    if (await Us.erase(row.id)) { await Us.erase(Us.mine(`play:${row.id.slice(5)}`)).catch(() => {}); App.render(); }
  };
  return h('div', { className: 'plan' },
    h('span', {}, h('strong', {}, GAME_NAMES[row.data.type]), h('small', { className: 'soft' }, ` · ${when(row.data.at)} · `), st.yourTurn ? h('strong', { className: 'accent' }, st.text) : st.text),
    h('button', { className: st.yourTurn ? 'small' : 'ghost small', onclick: () => openGame(row.id) }, st.done ? 'See' : st.yourTurn ? 'Play' : 'Open'),
    st.done && h('button', { className: 'ghost small', 'aria-label': 'Remove game', onclick: remove }, '×'));
}

function diceCard() {
  const roll = Us.get('dice'), partner = Us.nameOf(Us.partner);
  const face = h('p', { className: 'quote dice-face' });
  const show = (r, married) => {
    const set = married ? DICE.married : DICE.sweet;
    face.textContent = `${set.actions[r.a]} their ${set.places[r.p]}${married ? ` ${DICE.times[r.t]}` : ''}`;
  };
  if (roll) show(roll, roll.married); else face.textContent = 'Roll the dice and do what they say.';
  const rollIt = async () => {
    if (!Plus.allows('Love Dice')) return;
    const married = isMarried(), r = () => Math.floor(Math.random() * 6);
    for (let i = 0; i < 10; i++) { show({ a: r(), p: r(), t: Math.floor(Math.random() * 4) }, married); await new Promise(ok => setTimeout(ok, 70)); }
    const result = { a: r(), p: r(), t: Math.floor(Math.random() * 4), by: Us.me, at: Date.now(), married };
    show(result, married);
    if (await Us.write('dice', result)) Push.send('dice');
  };
  return card('Love Dice', 'Roll for a little romance',
    face,
    roll && h('p', { className: 'soft' }, `${roll.by === Us.me ? 'You' : partner} rolled ${when(roll.at)}`),
    h('button', { onclick: rollIt }, '🎲 Roll'));
}

App.views.games = async () => {
  if (!Cloud.user) return App.views.us();
  await Us.ready();
  if (!Us.paired) return [h('h1', {}, 'Play together'),
    h('p', { className: 'empty' }, 'Invite your partner on the Us page first. Then you can play against each other from your own phones.')];
  const partner = Us.nameOf(Us.partner);
  const games = Us.list('game:').sort((a, b) => b.data.at - a.data.at);
  const wins = { me: 0, them: 0 };
  games.forEach(r => { const w = gameResult(r).winner; if (w === Us.me) wins.me++; else if (w) wins.them++; });
  return [h('h1', {}, 'Play together'),
    h('p', { className: 'soft' }, `Play against ${partner} from your own phones, wherever you are. Losers do a love dare.`),
    h('div', { className: 'cards' },
      h('section', { className: 'panel hero' }, h('span', { className: 'tag' }, 'Score'),
        h('p', { className: 'big' }, `${wins.me} – ${wins.them}`), h('p', {}, `You and ${partner}`)),
      card('Your games', null, games.length ? games.slice(0, 15).map(gameItem) : h('p', { className: 'soft' }, 'No games yet. Start one below.')),
      card('New game', `Challenge ${partner}`, Object.keys(GAME_NAMES).map(type => h('div', { className: 'note' },
        h('h3', {}, GAME_NAMES[type]), h('p', { className: 'soft' }, GAME_ABOUT[type]),
        h('button', { className: 'small', onclick: () => newGame(type) }, ['match', 'bible'].includes(type) && !Plus.active ? '✦ Plus' : 'Start')))),
      diceCard())];
};
