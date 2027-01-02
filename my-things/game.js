{
const $ = id => document.getElementById(id), field = $('field');
const KEY = 'my-things';
const SECONDS = [11, 14];    // how long a bubble takes to come down at first
const FASTER = .1, TOP = 10; // each right answer in a row makes the bubbles this much faster, up to 10 of them
const EVERY = 4, MOST = 5;   // a new bubble every 4 seconds, and never more than 5 at a time
const SLOTS = 4;             // verbs on the screen
const TURN = [25, 45];       // seconds until 1 or 2 of the verbs make room for others from the list
const ENOUGH = 3;            // a verb with this many matches leaves, and rests until all the others have been on the screen
const FIRST = 15, NEXT = 5;  // nouns to begin with, and how many open each time
const TO_OPEN = 20;          // right answers that open the next nouns
const LINGER = 2.1;          // seconds that the pop-up stays after the voice
const SLOW = .8;             // speed of the voice while the pop-up shows
const ROOM = 6;              // nouns the four verbs on the screen should have between them
const POINTS = [[10, 20], [5, 15], [0, 10]]; // this many right in a row: points for a verb that fits
const BEST = 10;             // more points when it is a best fit
const THAT = [7, .25];        // "ça" comes after at least this many other bubbles, and then with this chance each time
const SHORT = .5;            // how often the pop-up also has the short version, "I ate it"
const NOTE = 50;              // characters in a "sounds like" note
const STORY_LINES = 10, STORY_PRIZE = [5, 20], PICK = 4000;
const COLORS = ['#ff8474', '#ffab4a', '#ffdf4d', '#6fd986', '#3fd0ca', '#6aaeff', '#b38cff', '#ff8fcb']; // bubbles of the sound mode
const still = matchMedia('(prefers-reduced-motion: reduce)');
const between = (a, b) => a + (Math.random() * (b - a + 1) | 0);
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const pause = ms => new Promise(r => setTimeout(r, ms));

const TOPICS = {
  cleaning: { files: '', demo: ['fork-and-knife-with-plate', 'bubbles', 'J’ai lavé'], how: 'you can wash a plate, but you can’t sweep it' },
  family: { files: '-family', demo: ['beer-mug', 'cup-with-straw', 'J’ai bu'], how: 'you can drink a beer, but you can’t call it' },
  activities: { files: '-activities', demo: ['guitar', 'PLAYED', 'J’ai joué'], how: 'you can play the guitar, but you can’t swim it' },
  business: { files: '-business', demo: ['CONTRACT', 'writing-hand', 'J’ai signé'], how: 'you can sign a contract, but you can’t call it' },
  // set phrases, so there is no tense to pick
  exchange: { files: '-exchange', demo: ['WORD', 'writing-hand', 'Comment s’écrit'], how: 'you can spell a word, but you can’t spell a comma', about: 'set phrases', hub: 'FR' },
};
const tenseOf = (t, tense) => TOPICS[t].about ? 'past' : tense;
// The tenses. hub: what stands in the circle between the verbs
const TENSES = { past: { name: 'past tense', hub: 'J’ai' }, present: { name: 'present tense', hub: 'Je' }, future: { name: 'near future', hub: 'Je vais' },
  imparfait: { name: 'imparfait', hub: 'Je' }, would: { name: 'conditionnel', hub: 'Je' }, command: { name: 'commands', hub: '!' } };
// What this browser remembers. mode: pictures or sound. high: best score for each length (for the sound mode: s1, s2...). seen: how often each noun came by. due: the verbs that wait for their turn on the screen.
// open: how many nouns are in the game. right: right answers since the last ones opened. story: [noun, verb] pairs of the last day.
// from: how many nouns the game began with. notes: what each noun or verb sounds like, typed in by the player, and noted: when.
// topic: cleaning, family, activities or business. rounds: how many were played. learn: for each noun, right and wrong count its matches and its misses (a wrong verb, or it fell off the screen),
// row the matches since the last miss, and last and due the rounds in which its pop-up showed and may show again
// Each topic has its own progress: everything here but mode, min, topic, tense, notes and noted is in topics, and my is the part for the topic that is on now
const NEW = { high: {}, seen: {}, open: FIRST, right: 0, story: [], rounds: 0, learn: {}, from: FIRST };
const FRESH = { mode: 'pictures', min: 2, topic: 'cleaning', tense: 'past', topics: {}, notes: {}, noted: {} };
function shaped(d = {}) { // what was remembered before there were topics is all about cleaning
  if (!d.topics) {
    const { mode, min, notes, noted, pairs, shown, ...old } = d;
    if (!old.from) { // the game used to begin with 20 nouns
      if (old.open === 20 && !pairs?.length) { old.open = FIRST; old.right = 0 }
      old.from = FIRST;
    }
    d = { ...Object.fromEntries(Object.entries({ mode, min, notes, noted }).filter(([, v]) => v !== undefined)), topics: { cleaning: old } };
  }
  const topics = Object.fromEntries(Object.keys(TOPICS).map(t => [t, { ...structuredClone(NEW), ...d.topics[t] }]));
  return { ...structuredClone(FRESH), ...d, topics };
}
let me = shaped();
try { me = shaped(JSON.parse(localStorage.getItem(KEY)) || {}) } catch (e) {}
let my = me.topics[me.topic];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) {} Login.changed() };

let verbs = [], nouns = [], links = [], that = null, short = () => null, art = {}, topic = '', tense = ''; // the topic and the tense that are loaded
let bubbles = [], board = [], waiting = [], round = null, on = false, before = 0;

function picture(name) {
  const s = document.createElement('span');
  s.className = 'pic';
  paint(s, name);
  return s;
}
const paint = (el, name) => { el.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${art[name] || ''}</svg>` }; // our own pictures.json
const curly = t => t.replaceAll("'", '’').replace(/ \?/g, '\u00a0?');
const least = (list, count) => shuffle(list).sort((a, b) => (count[a.fr] || 0) - (count[b.fr] || 0))[0];

// ---- The verbs at the bottom ----
// words.json has for each noun every verb that makes sense with it (yes): the sentence, its English, and a 1 for a best fit.
// All of them score. Any other verb makes no sense with the noun. A noun only comes down while one of its verbs is there.
const inPlay = () => nouns.slice(0, my.open);
const bestFit = (n, v) => !!n.yes[v.id]?.[2];
const fits = (n, four) => four.some(v => n.yes[v.id]);
const playable = four => inPlay().filter(n => fits(n, four));
// How good four verbs are together: the nouns that came by least count most, and each verb needs nouns of its own
function worth(four) {
  const list = playable(four), fewest = Math.min(...inPlay().map(n => my.seen[n.fr] || 0)), own = Math.min(...four.map(v => list.filter(n => n.yes[v.id]).length));
  if (!own || list.length < 5) return own + list.length - 1000; // too few nouns: only if there is nothing better
  const easy = list.filter(n => four.filter(v => n.yes[v.id]).length > 3).length / 2; // any verb would do
  const top = list.filter(n => four.some(v => bestFit(n, v))).length / list.length; // a best fit to find
  return Math.min(ROOM, list.length) * 2 + Math.min(2, own) * 6 + list.reduce((sum, n) => sum + 9 / (1 + (my.seen[n.fr] || 0) - fewest) ** 2, 0) - easy + top * 12;
}
// Every verb gets its turn: the ones in this list have not been on the screen yet since the last time all of them were. It goes on from day to day
const turns = () => { my.due = my.due?.filter(id => verbs.some(v => v.id === id)); if (!my.due?.length) my.due = verbs.map(v => v.id).filter(id => !board.some(s => s?.v.id === id)); return my.due };
const fresh = set => set.filter(v => turns().includes(v.id)).length;
const alone = (n, four) => !four.some(v => n.yes[v.id]); // none of these verbs fits it
// New verbs for these places on the board, better if every noun in the air keeps a verb
function newVerbs(slots) {
  const now = board.map(s => s.v), stay = now.filter((v, i) => !slots.includes(i)), air = bubbles.map(b => b.n), could = verbs.filter(v => !now.includes(v) && !round.rest.get(v)?.size), due = v => [...round.rest.values()].some(others => others.has(v));
  const sets = slots.length === 1 ? could.map(v => [v]) : could.flatMap((v, i) => could.slice(i + 1).map(w => [v, w]));
  return sets.map(set => ({ slots, set, worth: worth([...stay, ...set]) - air.filter(n => alone(n, [...stay, ...set])).length * 25 + (fresh(set) * 60 + set.filter(due).length * 8) / set.length + slots.reduce((sum, i) => sum + board[i].from - round.left, 0) / slots.length / 2 + Math.random() * 3 }));
}
function putVerb(slot, v) {
  const old = board[slot]?.el, el = document.createElement('button'), text = document.createElement('span');
  el.className = 'card' + (v.fr.length > 16 ? ' long' : '');
  text.textContent = curly(v.fr);
  text.lang = 'fr';
  el.append(picture(v.pic), text);
  const s = board[slot] = { v, el, text, from: round.left, left: Math.max(0, ...board.map(s => s ? s.left + 1 : 0)) };
  el.addEventListener('click', () => { // hear it again, with the English
    if (!on) return;
    Sound.say(v.fr);
    el.classList.add('eng');
    text.textContent = v.en;
    text.lang = 'en';
    clearTimeout(s.back);
    s.back = setTimeout(() => { el.classList.remove('eng'); text.textContent = curly(v.fr); text.lang = 'fr' }, 1300);
  });
  my.due = turns().filter(id => id !== v.id);
  round.hits.delete(v);
  round.rest.delete(v);
  round.rest.forEach(others => others.delete(v));
  if (old) old.replaceWith(el); else $('verbs').append(el);
  s.pluck = performance.now();
  if (!still.matches) el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none' }], 320);
}
function dealVerbs() {
  $('verbs').querySelectorAll('.card').forEach(c => c.remove());
  board = [];
  let four, best = -Infinity;
  for (let k = 0; k < 400; k++) { const f = shuffle(verbs).slice(0, SLOTS), w = worth(f) + fresh(f) * 60 + Math.random() * 3; if (w > best) { best = w; four = f } }
  four.forEach((v, i) => putVerb(i, v));
}
// The boxes float a little, each at its own pace, and a string ties each one to the circle in the middle
const strings = [...$('strings').children];
function float4(now) {
  const box = $('verbs'), hub = $('hub'), cx = hub.offsetLeft + hub.offsetWidth / 2, cy = hub.offsetTop + hub.offsetHeight / 2;
  board.forEach((s, i) => {
    const t = now / 1000, calm = still.matches ? 0 : 1, dx = calm * Math.sin(t * (.9 + i * .13) + i * 2) * 2.5, dy = calm * Math.sin(t * (1.5 + i * .17) + i * 1.7) * 4;
    s.el.style.translate = `${dx}px ${dy}px`;
    const x = s.el.offsetLeft + s.el.offsetWidth / 2 + dx, y = s.el.offsetTop + s.el.offsetHeight / 2 + dy, long = Math.hypot(x - cx, y - cy) || 1;
    const age = (now - s.pluck) / 1000, swing = calm * 26 * Math.exp(-age * 3) * Math.sin(age * 30); // a match plucks the string
    strings[i].setAttribute('d', `M${cx} ${cy}Q${(x + cx) / 2 - (y - cy) / long * swing} ${(y + cy) / 2 + (x - cx) / long * swing} ${x} ${y}`);
  });
  box.classList.toggle('ready', board.length > 0);
  requestAnimationFrame(float4);
}
requestAnimationFrame(float4);
function changeVerbs(dt) { // every 25 to 45 seconds 1 or 2 new verbs, and a new one at once for a verb with enough matches
  round.turn -= dt;
  const many = s => round.hits.get(s.v) || 0, worn = board.findIndex(s => many(s) >= ENOUGH && performance.now() - s.pluck > 700); // the match shows first
  if (worn < 0 && (round.turn > 0 || round.hold > 0)) return;
  if (bubbles.some(b => b.held) && !(worn >= 0 && many(board[worn]) > ENOUGH)) return; // not while a bubble is on its way to a verb
  const one = [[0], [1], [2], [3]], two = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  const all = places => places.flatMap(newVerbs).sort((a, b) => b.worth - a.worth), best = places => all(places).find(c => c.worth > -500);
  const change = worn >= 0 ? all([[worn]])[0] : round.swap > 1 && best(two) || best(one) || all(one)[0];
  if (worn >= 0) {
    const v = board[worn].v;
    round.rest.set(v, new Set(verbs.filter(o => !board.some(s => s.v === o)))); // these have to come first
  }
  change.slots.forEach((slot, i) => putVerb(slot, change.set[i]));
  Sound.pop(1.7, .2);
  popAlone();
  if (worn >= 0) return;
  plan();
}
function popAlone() { // a bubble that fits none of the four verbs now goes by itself. It does not count
  for (const b of bubbles.filter(b => !b.held && alone(b.n, board.map(s => s.v)))) {
    my.seen[b.n.fr]--;
    leave(b, t => [{ transform: t, opacity: 1 }, { transform: t.replace(/scale\(.*/, 'scale(1.35)'), opacity: 0 }], 260);
    Sound.pop(1.3, .12);
  }
}
function plan() { // when the next verbs come, and how many: sooner and 2 at once while many still wait for their turn
  const wait = Math.ceil(my.due.length / 2), soon = round.left / (wait + 1);
  round.turn = wait > 1 ? Math.max(TURN[0], Math.min(TURN[1], soon)) : between(...TURN);
  round.swap = wait > 1 ? 2 : between(1, 2);
}

// ---- The bubbles ----
function nextNoun() { // a noun that came by least, for a verb that still waits for one
  const four = board.map(s => s.v), all = playable(four).filter(n => !bubbles.some(b => b.n === n)), fresh = all.filter(n => !round.lately.includes(n));
  const list = fresh.length ? fresh : all, s = shuffle(board.filter(s => list.some(n => n.yes[s.v.id]))).sort((a, b) => b.left - a.left)[0];
  if (!s) return null;
  s.left--;
  const some = list.filter(n => n.yes[s.v.id]), top = some.filter(n => four.some(v => bestFit(n, v)));
  return least(top.length && Math.random() < .8 ? top : some, my.seen); // mostly one with a best fit on the screen
}
function measure() {
  const W = field.clientWidth, H = field.clientHeight;
  // The bubbles fall in front of the verbs, down to the bottom of the screen
  const floor = Math.max(H, $('verbs').getBoundingClientRect().bottom - field.getBoundingClientRect().top);
  return { W, floor, d: Math.max(58, Math.min(96, W * .235, H * .3)) };
}
function drop() {
  const n = round.plain >= THAT[0] && that && !bubbles.some(b => b.n === that) && !alone(that, board.map(s => s.v)) && Math.random() < THAT[1] ? that : nextNoun();
  if (!n) return;
  round.plain = n === that ? 0 : round.plain + 1;
  const { W, d } = measure(), el = document.createElement('button');
  el.className = 'b';
  el.setAttribute('aria-label', n.fr);
  el.lang = 'fr';
  if (round.ear) { // only a speaker, on a color that no other bubble has now
    el.classList.add('ear');
    const free = COLORS.filter(c => !bubbles.some(b => b.color === c));
    el.color = free[Math.random() * free.length | 0];
    el.style.setProperty('--c', el.color);
  }
  el.append(picture(round.ear ? 'SPEAKER' : n.pic));
  // Lanes across the screen: take the emptiest one
  const lanes = Math.max(2, Math.min(7, Math.floor(W / (d + 6)))), wide = Math.min(W, lanes * (d + 40)), at = k => (W - wide) / 2 + wide * (k + .5) / lanes;
  const crowd = k => bubbles.reduce((sum, b) => sum + (Math.abs(b.x - at(k)) < d ? 2 - b.t / b.life : 0), 0);
  const lane = shuffle([...Array(lanes).keys()]).sort((a, b) => crowd(a) - crowd(b))[0];
  const b = { n, el, color: el.color, x: at(lane), y: 0, dx: 0, dy: 0, t: 0, life: SECONDS[0] + Math.random() * (SECONDS[1] - SECONDS[0]), sway: Math.random() * 6, held: null };
  bubbles.push(b);
  waiting.push(b);
  field.append(el);
  grab(b);
  Sound.pop(1 + Math.random() * .4, .14);
  my.seen[n.fr] = (my.seen[n.fr] || 0) + 1;
  round.lately = [...round.lately, n].slice(-4);
  round.since = 0;
}
function speak(b) { // the bubble that is heard shows it
  field.querySelectorAll('.talk').forEach(e => e.classList.remove('talk'));
  b.el.classList.add('talk');
  Sound.say(b.n.fr).then(() => { if (Sound.free()) b.el.classList.remove('talk') });
}
function place(b, m, now) {
  const r = m.d / 2, p = Math.min(1, b.t / b.life);
  b.x = Math.max(r, Math.min(m.W - r, b.x));
  b.y = r + 2 + p * Math.max(0, m.floor - m.d);
  const sway = still.matches || b.held ? 0 : Math.sin(now / 700 + b.sway) * 4, big = (b.held ? 1.12 : 1) * Math.min(1, .3 + b.t * 4);
  b.el.style.width = b.el.style.height = m.d + 'px';
  b.el.style.transform = `translate(${b.x + b.dx + sway - r}px,${b.y + b.dy - r}px) scale(${big})`;
}
function grab(b) {
  const { el } = b;
  el.addEventListener('pointerdown', e => {
    if (!on || b.held || b.over) return;
    e.preventDefault();
    Sound.wake();
    try { el.setPointerCapture(e.pointerId) } catch (x) {}
    b.held = { id: e.pointerId, x: e.clientX - b.dx, y: e.clientY - b.dy, by: b.y, fromX: e.clientX, fromY: e.clientY, far: 0 };
    el.classList.add('held');
  });
  el.addEventListener('pointermove', e => {
    const h = b.held;
    if (!h || h.id !== e.pointerId) return;
    b.dx = e.clientX - h.x;
    h.dy = e.clientY - h.y;
    h.px = e.clientX; h.py = e.clientY;
    h.far = Math.max(h.far, Math.hypot(e.clientX - h.fromX, e.clientY - h.fromY));
    const s = h.far > 8 ? under(h.px, h.py) : null;
    board.forEach(o => o.el.classList.toggle('over', o === s));
  });
  const release = (e, lost) => {
    const h = b.held;
    if (!h || h.id !== e.pointerId) return;
    b.held = null;
    el.classList.remove('held');
    board.forEach(o => o.el.classList.remove('over'));
    if (!on || b.over) return;
    if (alone(b.n, board.map(s => s.v))) return popAlone(); // its verb left while it was held
    const s = !lost && h.far > 8 ? under(h.px, h.py) : null;
    if (s) return b.n.yes[s.v.id] ? match(b, s) : miss(b, s);
    if (h.far <= 8 && !lost) { waiting = waiting.filter(w => w !== b); speak(b) } // a tap says it again
    b.t = Math.min(b.t, b.life - .7); // let go over nothing: a moment to catch it again
  };
  el.addEventListener('pointerup', e => release(e, false));
  el.addEventListener('pointercancel', e => release(e, true));
  el.addEventListener('lostpointercapture', e => release(e, true));
}
function under(x, y) { // the verb at this point, or just beside it
  const far = s => { const r = s.el.getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) };
  const s = [...board].sort((a, b) => far(a) - far(b))[0];
  return s && far(s) < 26 ? s : null;
}
function leave(b, frames, ms) {
  b.over = true;
  b.el.classList.add('out');
  b.el.disabled = true;
  bubbles = bubbles.filter(o => o !== b);
  waiting = waiting.filter(o => o !== b);
  const t = b.el.style.transform;
  b.el.animate(still.matches ? [{ opacity: 1 }, { opacity: 0 }] : frames(t), { duration: ms, fill: 'forwards' }).onfinish = () => b.el.remove();
}
function flash(s, name, ms = 600) { s.el.classList.add(name); setTimeout(() => s.el.classList.remove(name), ms) }
function tip(...parts) { $('say').firstElementChild.replaceChildren(...parts) }
function tell(n, v) { // the word is shown now, in its sentence, with the English
  const [fr, english] = n.yes[v.id], b = document.createElement('b'), en = document.createElement('small');
  b.textContent = curly(fr.slice(v.fr.length + 1));
  en.textContent = english;
  tip(curly(v.fr) + ' ', b, ' ', en);
}
function match(b, s) {
  round.run++;
  round.rush = Math.min(TOP, round.rush + 1);
  round.best = Math.max(round.best, round.run);
  round.got++;
  round.hits.set(s.v, (round.hits.get(s.v) || 0) + 1);
  if (b.n !== that) round.story.push([b.n.fr, s.v.id]);
  const top = bestFit(b.n, s.v), won = POINTS.find(p => round.run >= p[0])[1] + (top ? BEST : 0);
  round.points += won;
  score();
  const r = s.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top;
  if (round.ear) { // now the picture shows
    b.el.replaceChildren(picture(b.n.pic));
    b.el.classList.add('found');
    leave(b, t => [{ transform: t }, { transform: t.replace(/scale\(.*/, 'scale(1.25)'), offset: .15 }, { transform: t.replace(/scale\(.*/, 'scale(1.1)'), opacity: 1, offset: .75 }, { transform: t.replace(/scale\(.*/, 'scale(.15)'), opacity: 0 }], 1100);
  } else leave(b, t => [{ transform: t, opacity: 1 }, { transform: t.replace(/scale\(.*/, 'scale(.15)'), opacity: .2 }], 200);
  flash(s, 'yes');
  s.pluck = performance.now();
  float((top ? 'Best fit! +' : '+') + won, x, y);
  if (round.run % 5) Sound.coin(); else { Sound.jackpot(); burst(x, y) }
  tell(b.n, s.v);
  if (matched(b.n)) { round.met.add(b.n); show(b.n, s.v) }
  else Sound.say(b.n.yes[s.v.id][0]);
  learn();
}
// When a noun shows its pop-up: at its first match ever, and then again after 2 to 5 rounds. A noun with a miss
// comes back after 2. The longer it goes without one, the longer it stays away.
const learning = n => my.learn[n.fr + (tense === 'past' ? '' : ' · ' + tense)] ??= { right: 0, wrong: 0, row: 0, last: 0, due: 0 };
function matched(n) { // counts the match. True if the pop-up shows now
  const l = learning(n);
  l.right++;
  l.row++;
  if (my.rounds < l.due) return false;
  l.last = my.rounds;
  l.due = my.rounds + (l.missed ? 2 : l.row < 3 ? between(2, 4) : l.row < 6 ? between(3, 5) : between(4, 5));
  delete l.missed;
  return true;
}
function missed(n) {
  const l = learning(n);
  l.wrong++;
  l.row = 0;
  l.missed = 1;
  if (l.due) l.due = Math.min(l.due, l.last + 2);
  save();
}
// The pop-up: the verb and the noun roll in, bump together, and their words
// light up while the voice says them slowly. The bubbles wait until it is done.
function show(n, v) {
  const [french, english] = n.yes[v.id], card = $('show'), make = (tag, name, ...inside) => { const e = document.createElement(tag); e.className = name; e.append(...inside); return e };
  const verb = make('div', 'disc verb', picture(v.pic)), noun = make('div', 'disc noun', picture(n.pic)), ring = make('i', 'ring');
  const rays = [...Array(10)].map(() => make('i', 'ray'));
  const words = (text, kind) => make('span', kind, ...curly(text).split(' ').flatMap((w, i) => i ? [' ', make('b', '', w)] : [make('b', '', w)]));
  const line = make('p', 'line', words(v.fr, 'verb'), ' ', words(french.slice(v.fr.length + 1), 'noun')), en = make('p', 'en', english);
  if (bestFit(n, v)) en.append(make('b', 'best', 'Best fit'));
  line.lang = 'fr';
  card.getAnimations().forEach(a => a.cancel());
  const notes = [v, n].filter(w => me.notes[w.past || w.fr]).map(w => { const b = make('b', '', curly(w.fr)); b.lang = 'fr'; return make('p', '', b, ' sounds like ', make('q', '', me.notes[w.past || w.fr])) });
  const it = Math.random() < SHORT && short(n, v), also = it && make('p', 'it', make('b', '', curly(it[0])), make('small', '', it[1])); // "Je l'ai mangé", after the whole sentence
  if (it) also.firstChild.lang = 'fr';
  card.replaceChildren(make('div', 'meet', ring, ...rays, verb, noun), line, en, ...(it ? [also] : []), ...(notes.length ? [make('div', 'notes', ...notes)] : []));
  card.hidden = false;
  const mine = round.showing = {};
  round.hold = it ? 16 : 10; // at most: it ends with the voice
  if (!still.matches) {
    const roll = (el, side) => el.animate([
      { transform: `translateX(${side * 190}px) rotate(${side * 300}deg)`, opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translateX(${side * -9}px) rotate(0deg) scale(.86,1.12)`, opacity: 1, offset: .5, easing: 'ease-out' },
      { transform: `translateX(${side * 15}px) rotate(${side * 14}deg) scale(1.06,.96)`, offset: .72, easing: 'ease-in-out' },
      { transform: 'none' }], { duration: 760, fill: 'backwards' });
    roll(verb, -1);
    roll(noun, 1);
    ring.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(2.1)', opacity: 0 }], { duration: 620, delay: 370, fill: 'forwards', easing: 'ease-out' });
    rays.forEach((r, i) => { const turn = `rotate(${i * 36 + 18}deg)`; r.animate([{ transform: `${turn} translateY(-24px) scaleY(.2)`, opacity: 1 }, { transform: `${turn} translateY(-74px) scaleY(1)`, opacity: 1, offset: .5 }, { transform: `${turn} translateY(-100px) scaleY(.1)`, opacity: 0 }], { duration: 560, delay: 370, fill: 'forwards', easing: 'ease-out' }) });
    card.animate([{ transform: 'scale(.1,.3)', opacity: 0 }, { transform: 'scale(1.06,.94)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: 360, fill: 'backwards', easing: 'ease-out', pseudoElement: '::before' });
    let at = 480;
    for (const w of line.querySelectorAll('b')) {
      w.animate([{ transform: 'translateY(16px) rotate(-7deg)', opacity: 0 }, { transform: 'translateY(-5px) rotate(2deg) scale(1.12)', opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: at, fill: 'backwards', easing: 'ease-out' });
      at += 90 + w.textContent.length * 55 / SLOW;
    }
    // The verb keeps moving: its picture and its words swell and shake a little, again and again
    const alive = (el, size, tilt, delay) => el.animate([
      { transform: 'none' }, { transform: `scale(${size}) rotate(${-tilt}deg)`, offset: .12 }, { transform: `scale(${size}) rotate(${tilt}deg)`, offset: .24 },
      { transform: `scale(${size}) rotate(${-tilt * .8}deg)`, offset: .36 }, { transform: `scale(${size}) rotate(${tilt * .6}deg)`, offset: .48 }, { transform: 'none', offset: .64 }, { transform: 'none' }], { duration: 1000, delay, iterations: Infinity, easing: 'ease-in-out' });
    alive(verb, 1.12, 6, 800);
    line.querySelectorAll('.verb b').forEach(w => alive(w, 1.05, 2, at));
    en.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: at, fill: 'backwards' });
  }
  setTimeout(async () => {
    if (!on || round.showing !== mine) return;
    await Sound.say(french, SLOW);
    if (it && on && round.showing === mine) {
      also.classList.add('on');
      if (!still.matches) also.animate([{ transform: 'translateY(14px) scale(.8)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.06)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'ease-out' });
      await Sound.say(it[0], SLOW);
    }
    if (round.showing === mine) round.hold = Math.min(round.hold, LINGER);
  }, still.matches ? 0 : 420);
}
function shown() { // the bubbles fall again
  const card = $('show');
  round.hold = 0;
  if (round.showing) {
    round.showing = null;
    const gone = () => { if (!round.showing) { card.hidden = true; card.replaceChildren() } };
    if (still.matches || !on) gone();
    else card.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.06)', opacity: 1, offset: .3 }, { transform: 'translateY(40px) scale(.2)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = gone;
  }
  if (round.news) news();
}
function news() {
  round.news = false;
  $('new').textContent = `${NEXT} new things!`;
  $('new').animate([{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'scale(1)', offset: .12 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0, transform: 'scale(1)' }], 2200);
  Sound.jackpot();
}
function learn() { // enough right answers open the next nouns
  my.right++;
  if (my.right >= TO_OPEN && my.open < nouns.length) {
    my.right = 0;
    openMore();
    round.news = true;
    if (!round.hold) news();
  }
  save();
  count();
}
function openMore() { // the new nouns come a few times more than the others at first, but do not take over
  const usual = inPlay().reduce((sum, n) => sum + (my.seen[n.fr] || 0), 0) / my.open;
  my.open = Math.min(nouns.length, my.open + NEXT);
  for (const n of inPlay().slice(-NEXT)) my.seen[n.fr] = Math.max(0, Math.round(usual) - 3);
}
function count() {
  $('count').textContent = `${my.open} of ${nouns.length} things` + (my.open < nouns.length ? ` · ${TO_OPEN - my.right} right to open more` : '');
}
function miss(b, s) { // it makes no sense: no points, and the bubble goes back up and keeps falling
  b.el.classList.add('no');
  setTimeout(() => b.el.classList.remove('no'), 500);
  round.run = round.rush = 0;
  again(b.n);
  missed(b.n);
  Sound.wrong();
  flash(s, 'no');
}
const again = n => { my.seen[n.fr] = Math.max(0, (my.seen[n.fr] || 0) - 1) }; // it comes back sooner
function landed(b) { // nobody caught it: it fades away and comes back later
  again(b.n);
  missed(b.n);
  round.rush = Math.max(0, round.rush - 2); // too fast: a little slower again
  Sound.land();
  leave(b, t => [{ transform: t, opacity: .7 }, { transform: t.replace(/scale\(.*/, 'scale(1.15)'), opacity: .3, offset: .3 }, { transform: t.replace(/scale\(.*/, 'scale(1.3)'), opacity: 0 }], 600);
}
function float(text, x, y) {
  const p = document.createElement('b');
  p.className = 'plus';
  p.textContent = text;
  document.body.append(p);
  const at = up => `translate(${Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, x - p.offsetWidth / 2))}px,${y - (still.matches ? 20 : up)}px)`;
  p.animate([{ transform: at(10) }, { transform: at(56), opacity: 1, offset: .6 }, { transform: at(70), opacity: 0 }], 900).onfinish = () => p.remove();
}
function burst(x, y) {
  if (still.matches) return;
  for (let i = 0; i < 16; i++) {
    const c = document.createElement('i'), a = Math.random() * 6.3, r = 50 + Math.random() * 100, at = (dx, dy) => `translate(${x + dx - 10}px,${y + dy}px)`;
    c.className = 'coin';
    document.body.append(c);
    c.animate([{ transform: at(0, 0) }, { transform: at(Math.cos(a) * r, Math.sin(a) * r - 60), offset: .45 }, { transform: at(Math.cos(a) * r * 1.3, Math.sin(a) * r + 160), opacity: 0 }], 900 + Math.random() * 400).onfinish = () => c.remove();
  }
}

// ---- The day ----
function score() {
  const high = my.high[round.key] || 0;
  $('points').textContent = round.points;
  $('goal').textContent = !high ? 'Points' : round.points > high ? 'New best!' : `Best ${high}`;
}
function clock() {
  const left = Math.ceil(round.left);
  $('left').textContent = `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`;
  $('track').style.setProperty('--p', 100 * (1 - round.left / (round.min * 60)) + '%');
  document.body.classList.toggle('last', left <= 10);
}
function begin() {
  Sound.wake();
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  field.replaceChildren();
  bubbles = []; waiting = [];
  round = { topic, ear: me.mode === 'sound', key: (tense === 'past' ? '' : tense + ' ') + (me.mode === 'sound' ? 's' : '') + me.min, tense, min: me.min, left: me.min * 60, points: 0, run: 0, rush: 0, pace: 1, hits: new Map(), rest: new Map(), turn: 0, swap: 1, met: new Set(), showing: null, best: 0, got: 0, since: EVERY - .6, hold: 0, lately: [], plain: 0, story: [] };
  my.rounds++;
  save();
  tip();
  dealVerbs();
  plan();
  count();
  score();
  clock();
  countdown();
}
async function countdown() { // 3, 2, 1 on the screen, with the verbs already there to read
  const c = $('three');
  for (const n of [3, 2, 1]) {
    c.textContent = n;
    if (!still.matches) c.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 1, offset: .8 }, { transform: 'scale(.9)', opacity: .2 }], 1000);
    Sound.pop(1.5 - n * .2, .25);
    await pause(1000);
  }
  c.textContent = '';
  go(true);
  if (document.hidden) halt();
}
function go(yes) {
  on = yes;
  $('pause').disabled = $('menu').disabled = !yes;
  if (!yes) return Sound.hush();
  before = performance.now();
  requestAnimationFrame(frame);
}
function frame(now) {
  if (!on) return;
  const dt = Math.min(.05, (now - before) / 1000), m = measure();
  before = now;
  round.left = Math.max(0, round.left - dt);
  round.pace += (1 + round.rush * FASTER - round.pace) * Math.min(1, dt * 2);
  const fall = round.hold > 0 ? 0 : dt; // the day goes on while the pop-up shows, but the bubbles wait
  if (round.hold > 0 && (round.hold -= dt) <= 0) shown();
  round.since += fall;
  clock();
  for (const b of [...bubbles]) {
    b.t += fall * round.pace;
    if (b.held) { const r = m.d / 2, y = r + 2 + Math.min(1, b.t / b.life) * Math.max(0, m.floor - m.d); b.dy = b.held.dy === undefined ? b.held.by - y : b.held.by + b.held.dy - y } // it stays under the finger
    else { b.dx *= Math.exp(-dt * 12); b.dy *= Math.exp(-dt * 12) }
    place(b, m, now);
    if (b.t >= b.life && !b.held) landed(b);
  }
  changeVerbs(dt);
  if (round.since >= EVERY && bubbles.length < MOST) drop();
  if (waiting.length && !(round.hold > 0) && Sound.free()) speak(waiting.shift());
  if (round.left <= 0) return over();
  requestAnimationFrame(frame);
}
function over() {
  go(false);
  round.live = false;
  round.news = false;
  shown();
  bubbles.forEach(b => b.el.remove());
  bubbles = []; waiting = [];
  my.story = [...new Map(round.story)];
  $('won').textContent = round.points;
  $('did').textContent = round.got;
  $('row').textContent = round.best;
  round.pays = my.story.length > 0;
  $('hear').hidden = !round.pays;
  $('record').textContent = rank() ? 'New best score!' : round.points ? `Best for ${round.min} min: ${my.high[round.key]}` : 'No matches this time. Try again!';
  Sound.jackpot();
  $('done').showModal();
  Login.send();
}
function rank() { // true for a new high score
  const better = round.points > (my.high[round.key] || 0);
  if (better) my.high[round.key] = round.points;
  save();
  return better;
}
function halt(where = 'paused') { if (on) { go(false); shown(); round.live = true; $(where).showModal() } } // live: the day can go on

// ---- My day story: hear each sentence of the day again and recall its noun ----
let telling = 0;
function three(n, v) { // the noun and two others, if possible ones that make no sense with the verb
  const others = shuffle(inPlay().filter(o => o !== n)).sort((a, b) => !!a.yes[v.id] - !!b.yes[v.id]);
  return shuffle([n, ...others.slice(0, 2)]);
}
const full = t => /\?$/.test(t) ? t : t + '.';
const small = t => t[0].toLowerCase() + t.slice(1);
async function story() {
  const t = ++telling, pays = !!round?.pays, byName = Object.fromEntries(nouns.map(n => [n.fr, n]));
  if (round) round.pays = false; // it wins points once
  const all = my.story.map(([fr, id]) => ({ n: byName[fr], v: verbs.find(v => v.id === id) })).filter(l => l.n?.yes[l.v?.id]), keep = new Set(shuffle(all).slice(0, STORY_LINES)), list = all.filter(l => keep.has(l));
  let right = 0, won = 0, deck = [];
  $('tell').hidden = true;
  $('lines').replaceChildren();
  $('lines').classList.remove('review');
  $('gain').textContent = '';
  if (!$('story').open) $('story').showModal();
  for (const [k, { n, v }] of list.entries()) {
    const [french, english] = n.yes[v.id];
    if (!deck.length) deck = shuffle(links.slice(1, -1));
    const link = !k ? links[0] : k === list.length - 1 ? links.at(-1) : deck.pop();
    $('sofar').textContent = `${k + 1} of ${list.length}`;
    $('bar').firstElementChild.style.transform = `scaleX(${(k + 1) / list.length})`;
    const li = document.createElement('li'), fr = document.createElement('span'), verb = document.createElement('span'), noun = document.createElement('b'), en = document.createElement('small');
    fr.lang = 'fr';
    verb.textContent = curly(small(v.fr)) + ' ';
    noun.textContent = '•••';
    fr.append(curly(link.link) + ', ', verb, noun);
    li.append(fr, en);
    $('lines').append(li);
    li.scrollIntoView({ block: 'nearest' });
    let answered = false, settle;
    const settled = new Promise(r => { settle = r }), options = three(n, v);
    const cards = options.map(o => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', o.en);
      b.append(picture(o.pic));
      b.addEventListener('click', () => answer(o));
      return b;
    });
    const answer = o => { // one pick for each sentence. Without a pick, o is empty
      if (answered || t !== telling) return;
      answered = true;
      const yes = o === n, prize = yes && pays ? between(...STORY_PRIZE) : 0;
      cards.forEach((c, i) => {
        c.classList.add(options[i] === n ? 'yes' : options[i] === o ? 'no' : 'dim');
        if (options[i] === n && prize) c.dataset.won = '+' + prize;
      });
      noun.textContent = curly(full(french.slice(v.fr.length + 1)));
      en.textContent = full(`${link.en}, ${/^I\b/.test(english) ? english : small(english)}`);
      li.scrollIntoView({ block: 'nearest' });
      if (yes) right++;
      if (prize) { won += prize; round.points += prize; rank(); score(); $('gain').textContent = '+' + won; Sound.coin() }
      settle();
    };
    $('stage').replaceChildren(...cards);
    Sound.pop(1.25, .2);
    await pause(450);
    if (t !== telling) return;
    await Sound.say(link.link);
    if (t !== telling) return;
    await Sound.say(french);
    if (t !== telling) return;
    await Promise.race([settled, pause(PICK)]);
    if (t !== telling) return;
    answer();
    await pause(1300);
    if (t !== telling) return;
  }
  $('stage').textContent = `You recalled ${right} of ${list.length} noun${list.length === 1 ? '' : 's'}.` + (won ? ` +${won} points!` : '');
  if (right) Sound.jackpot();
  $('tell').hidden = false;
  review(list);
}
function review(list) { // after the story, each line can be heard again and its noun can get a note
  const lines = $('lines');
  lines.classList.add('review');
  [...lines.children].forEach((li, k) => {
    const { n, v } = list[k], hear = document.createElement('button'), row = document.createElement('div');
    hear.className = 'hear';
    hear.setAttribute('aria-label', 'Hear this line again');
    hear.append(picture('SPEAKER'));
    hear.addEventListener('click', () => {
      lines.querySelectorAll('.talk').forEach(l => l.classList.remove('talk'));
      li.classList.add('talk');
      Sound.say(n.yes[v.id][0]).then(() => { if (Sound.free()) li.classList.remove('talk') });
    });
    row.className = 'again';
    row.append(picture(n.pic), noteField(n));
    li.append(hear, row);
  });
  lines.scrollTop = 0;
}
function closeStory() {
  telling++;
  Sound.hush();
  if ($('done').open || !round) return;
  menu();
}

// ---- Login: login.js keeps this progress in a Google Sheet, so that it comes along to other browsers ----
// Two copies of the progress become one, and nothing learned is lost: the most of each count, and the newest of each note
const most = (x = {}, y = {}) => Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map(k => [k, Math.max(x[k] || 0, y[k] || 0)]));
function both(a, b) {
  const notes = {}, noted = most(a.noted, b.noted);
  for (const k of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) {
    const t = ((b.noted[k] || 0) > (a.noted[k] || 0) || !(a.noted[k] || a.notes[k]) ? b : a).notes[k];
    if (t) notes[k] = t;
  }
  return { ...b, ...a, notes, noted, topics: Object.fromEntries(Object.keys(a.topics).map(t => [t, bothTopics(a.topics[t], b.topics[t])])) };
}
function bothTopics(a, b) {
  const learn = { ...a.learn }, open = Math.max(a.open, b.open), ahead = b.rounds > a.rounds ? b : a;
  for (const [k, l] of Object.entries(b.learn)) if (!learn[k] || l.right + l.wrong > learn[k].right + learn[k].wrong) learn[k] = l;
  return { ...b, ...a, high: most(a.high, b.high), seen: most(a.seen, b.seen), learn, open,
    right: Math.max(...[a, b].filter(m => m.open === open).map(m => m.right)), rounds: Math.max(a.rounds, b.rounds), story: ahead.story.length ? ahead.story : a.story };
}
Login.start({
  read: () => me,
  // from: the progress in the sheet. mine: whether what this browser has belongs to the same person
  take(from, mine) {
    me = mine ? both(me, shaped(from)) : { ...shaped(from), topic: me.topic, tense: me.tense };
    my = me.topics[me.topic];
    try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) {}
    lengths();
    if (tab !== 'notes') tab = me.mode;
    modes();
    count();
    $('again').hidden = !my.story.length;
  },
});

// ---- Buttons ----
function lengths() { for (const b of $('long').children) b.setAttribute('aria-pressed', +b.dataset.min === me.min) }
let tab = me.mode;
function modes() {
  const ear = me.mode === 'sound', notes = tab === 'notes', ball = $('demo').querySelector('.ball');
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === tab);
  $('st').textContent = notes ? 'What does it sound like?' : ear ? 'Drag each sound to its verb' : 'Drag each picture to its verb';
  const about = TOPICS[me.topic];
  for (const b of $('topics').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.topic === me.topic);
  $('how').textContent = ear ? 'Listen: the bubbles only have a sound, and each has its own color. The picture shows when you match it. Tap a bubble or a verb to hear it again.'
    : 'You hear each thing as it floats down. Pick a verb that makes sense: ' + about.how + '. Tap a bubble or a verb to hear it again.';
  $('game').hidden = notes;
  $('notes').hidden = !notes;
  $('start').classList.toggle('tall', notes);
  if (notes) listNotes();
  ball.classList.toggle('ear', ear);
  const [thing, act, words] = about.demo, card = $('demo').querySelector('.card');
  paint(ball.firstElementChild, ear ? 'SPEAKER' : thing);
  paint(card.firstElementChild, act);
  card.lastChild.data = curly(table?.verbs[words.replace('’', "'")]?.[tenseOf(me.topic, me.tense)] || words);
  for (const s of document.querySelectorAll('.tense')) s.value = me.tense;
  for (const w of document.querySelectorAll('.when')) w.hidden = !!about.about;
  $('tense').textContent = 'French, ' + (about.about || TENSES[me.tense].name);
}
function noteField(w) { // what this word sounds like, in up to 50 characters. It is saved while it is typed
  const note = document.createElement('input');
  note.className = 'note';
  note.name = w.past || w.fr;
  note.maxLength = NOTE;
  note.value = me.notes[note.name] || '';
  note.placeholder = 'Sounds like…';
  note.setAttribute('aria-label', `${w.fr} sounds like`);
  note.autocomplete = 'off';
  note.enterKeyHint = 'done';
  note.addEventListener('keydown', e => { if (e.key === 'Enter') note.blur() });
  note.addEventListener('input', () => { const t = note.value.trim(); if (t) me.notes[note.name] = t; else delete me.notes[note.name]; me.noted[note.name] = Date.now(); save() });
  return note;
}
function tally(fr) { // all tenses together
  const all = Object.entries(my.learn).filter(([k]) => k.split(' · ')[0] === fr).map(([, l]) => l), sum = f => all.reduce((s, l) => s + l[f], 0);
  return all.length ? `${sum('right')} right · ${sum('wrong')} missed` : '';
}
function listNotes() { // every verb and noun with its note
  for (const f of $('list').querySelectorAll('.note')) f.value = me.notes[f.name] || ''; // the day review can change them too
  for (const t of $('list').querySelectorAll('.tally')) { t.textContent = tally(t.dataset.of) }
  if ($('list').children.length || !nouns.length) return;
  const title = t => { const h = document.createElement('h3'); h.textContent = t; return h };
  const row = w => {
    const d = document.createElement('div'), hear = document.createElement('button'), words = document.createElement('span'), fr = document.createElement('b'), en = document.createElement('small');
    d.className = 'word';
    d.dataset.find = plain(w.fr + ' ' + w.en);
    fr.textContent = curly(w.fr);
    fr.lang = 'fr';
    en.textContent = w.en;
    words.append(fr, en);
    if (!w.verb) { const t = document.createElement('small'); t.className = 'tally'; t.dataset.of = w.fr; t.textContent = tally(w.fr); words.append(t) }
    hear.append(picture(w.pic), words, picture('SPEAKER'));
    hear.addEventListener('click', () => Sound.say(w.fr));
    d.append(hear, noteField(w));
    return d;
  };
  $('list').append(title('Verbs'), ...verbs.map(row), title('Nouns'), ...nouns.map(row));
}
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('’', "'").toLowerCase();
function find() {
  const t = plain($('find').value.trim());
  for (const d of $('list').children) d.hidden = !!t && !d.dataset.find?.includes(t);
}
function menu(first = me.mode) {
  tab = first;
  $('back').hidden = !round?.live;
  lengths();
  modes();
  $('again').hidden = !my.story.length;
  if (!$('start').open) $('start').showModal();
}
$('long').addEventListener('click', e => { const m = +e.target.dataset.min; if (m) { me.min = m; save(); lengths() } });
$('modes').addEventListener('click', e => { const m = e.target.closest('button')?.dataset.mode; if (!m) return; tab = m; if (m !== 'notes') { me.mode = m; save() } modes() });
$('find').addEventListener('input', find);
$('play').addEventListener('click', begin);
$('again').addEventListener('click', () => { Sound.wake(); if (round) round.pays = false; story() });
$('hear').addEventListener('click', () => { Sound.wake(); $('done').close(); story() });
$('tell').addEventListener('click', story);
$('replay').addEventListener('click', () => { $('done').close(); menu() });
for (const e of ['pointerup', 'click']) $('pause').addEventListener(e, () => halt()); // right after a fast swipe, some browsers leave out the click
$('show').addEventListener('click', () => { if (on) shown() }); // a tap goes on sooner
// The menu in the corner: the day waits behind it, and goes on when it closes without a choice
for (const e of ['pointerup', 'click']) $('menu').addEventListener(e, () => {
  for (const b of $('corner').querySelectorAll('[data-go]')) b.setAttribute('aria-pressed', b.dataset.go === (round?.ear ? 'sound' : 'pictures') || b.dataset.go === round?.topic);
  halt('corner');
});
$('corner').addEventListener('click', e => {
  if (e.target.closest('.login')) return; // it opens over this menu, and the day keeps waiting
  const to = e.target.closest('button')?.dataset.go;
  if (to && e.target.closest('button').getAttribute('aria-pressed') !== 'true') {
    if (TOPICS[to]) use(to); else if (to !== 'notes') { me.mode = to; save() }
    $('corner').close('left');
    menu(to === 'notes' ? to : me.mode);
  } else if (e.target === $('corner') || e.target.closest('button')) $('corner').close(''); // a tap beside it, too
});
$('corner').addEventListener('close', () => { if ($('corner').returnValue !== 'left') carryOn(); $('corner').returnValue = '' });
$('back').addEventListener('click', () => { $('start').close(); carryOn() });
async function carryOn() { // a day goes on in its own topic
  if (!round?.live || on) return;
  Sound.wake();
  if (round.topic !== topic || round.tense !== tense || topic !== me.topic || tense !== tenseOf(topic, me.tense)) await use(round.topic, TOPICS[round.topic].about ? me.tense : round.tense);
  count();
  if (!on) go(true);
}
$('resume').addEventListener('click', () => $('paused').close());
$('finish').addEventListener('click', () => { round.ended = true; $('paused').close() });
$('paused').addEventListener('close', () => { if (!round || on || !round.left) return; Sound.wake(); if (round.ended) over(); else go(true) });
$('story').querySelector('.x').addEventListener('click', () => $('story').close());
$('story').addEventListener('close', closeStory);
$('start').addEventListener('cancel', e => e.preventDefault());
$('corner').addEventListener('cancel', () => { $('corner').returnValue = '' });
$('done').addEventListener('cancel', e => { e.preventDefault(); $('done').close(); menu() });
document.addEventListener('visibilitychange', () => { if (document.hidden) { halt(); if ($('story').open) $('story').close() } });
addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault() });

// ---- Topics and loading ----
const version = document.currentScript.src.split('?')[1] || '';
const get = name => fetch(`${name}.json?${version}`).then(r => { if (!r.ok) throw Error(r.status); return r.json() });
let table; // tenses.json: the verbs in the other tenses, and the start of the English sentences
const once = {}; // everything loads once, when it is first needed
const first = (key, make) => once[key] ??= make().catch(e => { delete once[key]; throw e });
const load = t => first(t, () => { // the words of a topic
  const f = TOPICS[t].files;
  return Promise.all([get('words' + f), get('pictures' + f), get('audio' + f).catch(() => []), get('tenses'), TOPICS[t].about ? null : get('it' + f), get('audio-that').catch(() => [])]).then(([words, pictures, audio, tenses, it, ca]) => { // without the recordings the device's voice reads
    Object.assign(art, Object.fromEntries(pictures));
    Sound.addClips(audio);
    Sound.addClips(ca);
    table = tenses;
    for (const [fr, same] of Object.entries(it?.same || {})) Sound.join(fr, [same]); // mangé and mangée sound the same
    return { it, verbs: words.filter(w => w.verb), nouns: words.filter(w => w.yes), links: words.filter(w => w.link) };
  });
});
// The words of a topic in one tense. Only the past has a recording of each sentence. In the others the verb and the rest have one each
const conjugate = (t, tense) => first(t + tense, async () => {
  const words = await load(t), f = TOPICS[t].files, sounds = name => get(name).then(Sound.addClips);
  const { it } = words, ca = yes => it && { fr: 'ça', en: 'that', pic: 'backhand-index-pointing-down', yes };
  const brief = english => (n, v) => { const [code, en] = it?.nouns[n.fr]?.[v.id] || [], fr = it?.forms[v.id]?.[code]?.[tense]; return fr && [fr, english(en)] };
  if (it) sounds(`it${f}-${tense}`).catch(() => {});
  if (tense === 'past') { sounds('sentences' + f).catch(() => {}); return { ...words, that: ca(it?.that), short: brief(en => en) } } // they load while the first bubbles fall
  sounds('parts' + f).catch(() => {});
  await sounds('audio-' + tense).catch(() => {});
  const english = text => { const [all, past] = text.match(/^I (had to|\S+)/), t = (table.english[past][tense] + text.slice(all.length)).trim(); return t[0].toUpperCase() + t.slice(1) };
  const verbs = words.verbs.filter(v => table.verbs[v.fr][tense]).map(v => ({ ...v, past: v.fr, fr: table.verbs[v.fr][tense], en: english(v.en) }));
  const inTense = yes => Object.fromEntries(verbs.filter(v => yes[v.id]).map(v => {
    const [fr, en, ...best] = yes[v.id], rest = fr.slice(v.past.length + 1);
    Sound.join(`${v.fr} ${rest}`, [v.fr, rest]);
    return [v.id, [`${v.fr} ${rest}`, english(en), ...best]];
  }));
  return { verbs, nouns: words.nouns.map(n => ({ ...n, yes: inTense(n.yes) })), links: words.links, that: it && ca(inTense(it.that)), short: brief(english) };
});
function use(t, pick = me.tense) { // makes this the topic and the tense of the game
  const when = tenseOf(t, pick), other = () => me.topic !== t || tenseOf(t, me.tense) !== when;
  if (me.topic !== t || me.tense !== pick) { me.topic = t; me.tense = pick; my = me.topics[t]; save() }
  $('play').disabled = true;
  $('play').textContent = 'Loading…';
  modes();
  return conjugate(t, when).then(words => {
    if (other()) return; // another one was picked in the meantime
    ({ verbs, nouns, links, that, short } = words);
    if (topic !== t || tense !== when) { $('list').replaceChildren(); $('find').value = '' }
    topic = t;
    tense = when;
    $('hub').textContent = TOPICS[t].hub || TENSES[when].hub;
    $('hub').classList.toggle('long', TENSES[when].hub.length > 5);
    document.querySelectorAll('[data-pic]').forEach(e => paint(e, e.dataset.pic));
    modes();
    count();
    $('again').hidden = !my.story.length;
    $('play').disabled = false;
    $('play').textContent = 'Play';
  }).catch(() => { if (me.topic === t) $('play').textContent = 'It did not load. Reload the page to try again.' });
}
for (const s of document.querySelectorAll('.tense')) s.addEventListener('change', () => {
  use(me.topic, s.value);
  if ($('corner').open) { $('corner').close('left'); menu() }
});
$('topics').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.topic; if (t && (t !== me.topic || t !== topic)) use(t) });
use(me.topic);
menu();
}
