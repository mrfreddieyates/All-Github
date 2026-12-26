{
const $ = id => document.getElementById(id), web = $('web'), strings = $('strings');
const KEY = 'my-day', FIRST = 'se-reveiller', FIRST_FOUR = ['conduire', 'marcher', 'lire', 'partir'];
const TAPS = 4, SPEAK_SECONDS = 4, HOLD = 420, REVIEW_AFTER = 8;
const TOPICS = { move: 'Getting around', food: 'Food', work: 'Work and study', home: 'Home', body: 'Body and care', people: 'People', feel: 'Thoughts and feelings', play: 'Fun', money: 'Money and things' };
// Nobody orders these, so they stay out of the web while the tense is Command
const NO_COMMAND = ['pouvoir', 'devoir', 'vouloir', 'savoir', 'avoir', 'etre', 'tomber', 'perdre', 'recevoir', 'entendre', 'casser', 'se-casser', 'se-barrer', 'se-tirer', 'paumer', 'bousiller', 'cramer', 'galerer', 'flipper', 'se-planter', 'detester'];
const still = matchMedia('(prefers-reduced-motion: reduce)');
let verbs, byId, nodes = [], B = 160, size = {}, busy = false, last = null, turn = 0;
// What this browser remembers. seen: the web in which a verb was last tapped. learned: verbs tapped four times.
let me = { now: FIRST, trail: [], four: [], story: [], seen: {}, learned: [], webs: 0, mode: 'tap', slang: false, tense: 'past', who: 'je', bar: true, random: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) {} };

// A sentence to show or play, in the tense and form chosen in the menu
const now = (v, i) => ({ v, i, tense: me.tense, who: me.who });
const words = l => Grammar.say(l.v, l.i, l.tense, l.who);
const shuffle = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
const pause = ms => new Promise(r => setTimeout(r, ms));

// ---- Which four verbs come next: two that follow naturally from this one, and two at random ----
function pickFour(id) {
  const used = new Set([id, ...me.trail.slice(-8).map(t => t.id)]), four = [];
  const fits = v => v && !!v.usual === me.slang && !used.has(v.id) && !(me.tense === 'command' && NO_COMMAND.includes(v.id));
  const take = v => { used.add(v.id); four.push(v.id) };
  const near = id => { // the verbs that follow this one, or the slang words for them
    const ids = byId[id].next;
    return me.slang ? verbs.filter(v => v.usual && (v.usual === id || ids.includes(v.usual))) : ids.map(i => byId[i]);
  };
  const further = near(id).flatMap(v => near(v.id));
  for (const list of [near(id), further, byId[id].next.flatMap(near)]) for (const v of shuffle(list)) if (four.length < 2 && fits(v)) take(v);
  // Half the time, one of the random two is the verb that was tapped longest ago
  const old = verbs.filter(v => fits(v) && me.webs - me.seen[v.id] >= REVIEW_AFTER).sort((a, b) => me.seen[a.id] - me.seen[b.id])[0];
  if (old && four.length < 3 && Math.random() < .5) take(old);
  const rest = shuffle(verbs.filter(fits));
  for (const v of [...rest.filter(v => !(v.id in me.seen)), ...rest]) if (four.length < 4 && fits(v)) take(v);
  return shuffle(four);
}

// ---- Bubbles. Each one is pulled to its place by a spring, and its string follows it ----
function bubble(id, role, slot = 0) {
  const v = byId[id], el = document.createElement('button'), n = { v, el, role, slot, taps: 0, heard: false, x: 0, y: 0, s: 0, vx: 0, vy: 0, vs: 0, pluck: 0, at: 0, wait: 0, drift: Math.random() * 6 };
  el.className = 'b';
  el.type = 'button';
  el.dataset.t = v.topic;
  el.innerHTML = '<span class="pics"></span><span class="words"></span><span class="pips"></span>';
  for (const p of v.pic) { const i = new Image(); i.src = `img/${p}.svg`; i.alt = ''; i.draggable = false; el.firstChild.append(i) }
  n.line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  strings.append(n.line);
  web.append(el);
  listen(n);
  nodes.push(n);
  return n;
}
function remove(n) { n.el.remove(); n.line.remove(); nodes = nodes.filter(m => m !== n) }
function draw(n, english = false) {
  const { el, v } = n, i = n.role === 'kid' ? n.taps : 0, w = el.children[1], hush = n.role === 'kid' && me.mode !== 'tap' && !n.heard;
  el.classList.toggle('mid', n.role === 'mid');
  el.classList.toggle('old', n.role === 'old');
  const s = words(now(v, i)), text = english ? s.en : hush ? '•••' : s.text;
  w.className = 'words' + (english ? ' eng' : hush ? ' hush' : '');
  w.lang = english ? 'en' : 'fr';
  if (english || hush) w.textContent = text;
  else { const b = document.createElement('b'); b.textContent = s.start; w.replaceChildren(b, s.rest && ' ' + s.rest) }
  el.style.setProperty('--f', (text.length < 15 ? 1.3 : text.length < 27 ? 1.15 : text.length < 38 ? 1 : .92) + 'em');
  el.setAttribute('aria-label', hush && !english ? 'Hidden sentence, tap to hear it' : text);
  el.children[2].innerHTML = n.role === 'kid' ? Array.from({ length: TAPS }, (_, k) => `<i class="${k < n.taps ? 'on' : ''}"></i>`).join('') : '';
}
function measure() {
  const W = web.clientWidth, H = web.clientHeight, top = 50;
  let d = Math.min(W * .4, (H - top) * .44, 210), dx, dy, mid;
  for (;; d *= .97) {
    mid = d * 1.06;
    dx = Math.min(W / 2 - d / 2 - 8, 320);
    dy = Math.min((H - top) / 2 - d / 2 - 6, 230);
    if (Math.hypot(dx, dy) > (d + mid) / 2 + 14 || d < 70) break;
  }
  size = { W, H, d, mid, dx, dy, cx: W / 2, cy: top + (H - top) / 2 };
  B = mid;
  for (const n of nodes) { n.el.style.width = n.el.style.height = B + 'px'; n.el.style.fontSize = B / 10 + 'px' }
}
function goal(n) {
  const { cx, cy, dx, dy, d } = size;
  if (n.role === 'mid') return [cx, cy, 1];
  if (n.role === 'old') return [cx - n.slot * 52, 25, n.slot * 52 > cx - 20 ? 0 : 42 / B];
  if (n.role === 'gone') return [n.x, n.y, 1.25];
  return [cx + (n.slot % 2 ? dx : -dx), cy + (n.slot > 1 ? dy : -dy), d / B];
}
let before = 0;
function frame(now) {
  const dt = Math.min(.032, (now - before) / 1000 || .016), mid = nodes.find(n => n.role === 'mid');
  before = now;
  for (const n of nodes) {
    const [x, y, s] = goal(n);
    if (now < n.wait) { n.x = mid.x; n.y = mid.y; n.s = 0 }
    else if (still.matches) { n.x = x; n.y = y; n.s = s }
    else for (const [p, v, to] of [['x', 'vx', x], ['y', 'vy', y], ['s', 'vs', s]]) {
      n[v] += ((to - n[p]) * 130 - n[v] * 13) * dt;
      n[p] += n[v] * dt;
    }
    const bob = still.matches || n.role === 'old' ? 0 : Math.sin(now / 900 + n.drift) * 3;
    n.py = n.y + bob;
    n.el.style.transform = `translate(${n.x - B / 2}px,${n.py - B / 2}px) scale(${Math.max(0, n.s)})`;
    n.el.style.zIndex = n.role === 'mid' ? 2 : 1;
    if (n.role === 'gone') n.el.style.opacity = Math.max(0, 1 - (now - n.at) / 220);
  }
  // Strings: a plucked string swings from side to side and settles
  const old = nodes.filter(n => n.role === 'old').sort((a, b) => a.slot - b.slot);
  for (const n of nodes) {
    const to = n.role === 'kid' ? mid : n.role === 'old' ? old[n.slot - 1] || mid : null;
    if (!to || n.s <= 0.02) { n.line.setAttribute('d', ''); continue }
    const t = (now - n.at) / 1000, L = Math.hypot(n.x - to.x, n.py - to.py) || 1;
    const a = still.matches ? 0 : n.pluck * Math.exp(-t * 3.2) * Math.sin(t * 34);
    const mx = (n.x + to.x) / 2 - (n.py - to.py) / L * a, my = (n.py + to.py) / 2 + (n.x - to.x) / L * a;
    n.line.setAttribute('d', `M${to.x} ${to.py}Q${mx} ${my} ${n.x} ${n.py}`);
    n.line.setAttribute('stroke-width', n.role === 'old' ? 2.5 : 3 + n.taps * 1.3);
  }
  requestAnimationFrame(frame);
}
function pluck(n, how) { n.pluck = how; n.at = performance.now() }

// ---- The web ----
function kids(from) { // the four new bubbles shoot out of the middle, one after the other
  const quick = still.matches ? 0 : 130, t = performance.now();
  me.four.forEach((o, i) => {
    const n = bubble(o.id, 'kid', i);
    n.taps = o.taps;
    n.x = from.x; n.y = from.y;
    n.wait = t + i * quick;
    n.vx = (Math.random() - .5) * 900;
    pluck(n, 70);
    n.at += i * quick;
    draw(n);
    Sound.load(now(byId[o.id], 0)).catch(() => {});
  });
  measure();
  return quick;
}
function restart() { // draws the web as it was remembered
  nodes.slice().forEach(remove);
  me.trail.slice(-12).reverse().forEach((t, i) => draw(bubble(t.id, 'old', i)));
  const m = bubble(me.now, 'mid');
  draw(m);
  measure();
  for (const n of nodes) [n.x, n.y, n.s] = goal(n);
  kids(m);
  Sound.load(now(m.v, 0)).catch(() => {});
  look();
}
function look() {
  const got = id => me.learned.filter(i => !!byId[i].usual === id).length, all = s => verbs.filter(v => !!v.usual === s).length;
  $('count').textContent = `${got(false)} of ${all(false)} learned` + (me.slang || got(true) ? `\n${got(true)} of ${all(true)} slang` : '');
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.m === me.mode);
  $('slang').setAttribute('aria-pressed', me.slang);
  $('slow').disabled = !last;
  const form = Grammar.FORMS[Grammar.form(me.tense, me.who)];
  $('tag').textContent = `${Grammar.TENSES[me.tense]} · ${form.name}`;
  for (const b of $('tense').children) b.setAttribute('aria-pressed', b.dataset.k === me.tense);
  for (const b of $('who').children) b.setAttribute('aria-pressed', b.dataset.k === me.who);
  $('note').textContent = me.tense === 'command' ? 'Commands exist for you, we and you all. The other forms show the "you" command.'
    : me.who === 'je' ? '' : 'Your device\'s own French voice reads this form.';
  $('bar').hidden = !me.bar;
  $('baron').checked = me.bar;
  $('random').checked = me.random;
}
function tip(text) { const s = document.createElement('span'); s.textContent = text; $('say').replaceChildren(s) }
function clear(kid) { nodes.filter(n => n.role === 'kid' && n !== kid).forEach(n => { n.role = 'gone'; n.at = performance.now(); setTimeout(() => remove(n), 240) }) }

async function grow(n) {
  const m = nodes.find(k => k.role === 'mid');
  Sound.jackpot();
  coins(n);
  clear(n);
  me.trail.push({ id: me.now, four: me.four.map(o => ({ id: o.id, taps: 0 })) });
  me.trail = me.trail.slice(-12);
  me.now = n.v.id;
  me.webs++;
  if (!me.learned.includes(me.now)) me.learned.push(me.now);
  me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  save();
  nodes.filter(k => k.role === 'old').forEach(k => k.slot++);
  m.role = 'old'; m.slot = 0;
  nodes.filter(k => k.role === 'old' && k.slot > 11).forEach(remove);
  n.role = 'mid'; n.taps = 0;
  draw(m); draw(n);
  look();
  await pause(still.matches ? 0 : 430);
  const gap = kids(n);
  for (let i = 0; i < 4; i++) { Sound.pop(1 + i * .16, .22); await pause(gap) }
}
function coins(n) {
  if (still.matches) return;
  for (let i = 0; i < 22; i++) {
    const c = document.createElement('i'), a = Math.random() * 6.3, r = 60 + Math.random() * 130, x = n.x - 11, y = n.y - 11;
    c.className = 'coin';
    web.append(c);
    const at = (dx, dy, spin) => `translate(${x + dx}px,${y + dy}px) rotateY(${spin}deg)`;
    c.animate([{ transform: at(0, 0, 0) }, { transform: at(Math.cos(a) * r, Math.sin(a) * r - 70, 400), offset: .45, easing: 'ease-in' }, { transform: at(Math.cos(a) * r * 1.3, Math.sin(a) * r + 260, 900), opacity: 0 }], { duration: 1000 + Math.random() * 500, easing: 'ease-out', fill: 'forwards' }).onfinish = () => c.remove();
  }
}

// ---- A tap ----
function heard(l) {
  const { v, i, tense, who } = last = l;
  me.seen[v.id] = me.webs;
  const s = me.story, end = s[s.length - 1];
  if (!end || end.join() !== [v.id, i, tense, who].join()) s.push([v.id, i, tense, who]);
  if (s.length > 300) s.shift();
  Sound.readySlow(l);
  save();
  look();
}
let speaking = null; // "Say it yourself": the bubble that is waiting for the person to speak
async function tap(n) {
  Sound.wake();
  if (speaking) { const s = speaking; s.go(); if (s.n === n) return } // tapped again: play it now
  if (busy || n.role === 'gone') return;
  const mine = ++turn;
  const l = now(n.v, n.role === 'kid' ? n.taps + 1 : 0);
  if (n.role !== 'kid') { // the middle, or a verb from earlier today
    Sound.pop();
    pluck(n, 14);
    n.vs += 2;
    heard(l);
    tip('');
    if (n.role === 'old') goBack(n);
    return Sound.say(l);
  }
  n.taps++;
  n.heard = false;
  const i = n.taps, o = me.four[n.slot];
  o.taps = i % TAPS;
  busy = i === TAPS;
  Sound.pop(1 + i * .08);
  pluck(n, 34);
  n.vs += 3;
  draw(n);
  tip('');
  if (me.mode === 'speak') {
    Sound.hush();
    tip(`Say in French: “${words(l).en}”` + (/^You/.test(words(l).en) ? ` (${Grammar.FORMS[me.who].fr})` : ''));
    await new Promise(done => {
      const timer = setTimeout(() => speaking?.go(), SPEAK_SECONDS * 1000);
      n.el.insertAdjacentHTML('beforeend', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100"/></svg>');
      const ring = n.el.lastChild;
      ring.firstChild.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: SPEAK_SECONDS * 1000, fill: 'forwards' });
      speaking = { n, go() { clearTimeout(timer); ring.remove(); speaking = null; done() } };
    });
  }
  heard(l);
  // If another bubble was tapped meanwhile, that one speaks
  if (mine === turn) await Sound.say(l);
  n.heard = true;
  if (n.role === 'kid') draw(n);
  if (i === TAPS) { tip(''); await grow(n); busy = false }
}
// A short press is a tap. A long press shows the English until the finger lifts.
function listen(n) {
  let timer, held = false;
  const lift = () => { clearTimeout(timer); if (n.el.dataset.eng) { delete n.el.dataset.eng; draw(n) } };
  n.el.addEventListener('pointerdown', e => {
    held = false;
    if (e.button || n.role === 'gone') return;
    timer = setTimeout(() => { held = true; if (n.role === 'old') return tip(words(now(n.v, 0)).en); n.el.dataset.eng = 1; draw(n, true) }, HOLD);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) n.el.addEventListener(e, lift);
  n.el.addEventListener('contextmenu', e => e.preventDefault());
  n.el.addEventListener('click', () => { if (!held) tap(n); held = false });
  n.el.addEventListener('keydown', e => { if (e.key === 'e') draw(n, true) });
  n.el.addEventListener('keyup', e => { if (e.key === 'e') draw(n) });
}

// Back along the path: an earlier verb takes the middle again, with the four bubbles it had
async function goBack(n) {
  busy = true;
  const k = me.trail.length - 1 - n.slot, step = me.trail[k], back = n.slot + 1;
  me.trail = me.trail.slice(0, k);
  me.now = step.id;
  me.four = step.four?.every(o => byId[o.id]) ? step.four.map(o => ({ id: o.id, taps: 0 })) : pickFour(me.now).map(id => ({ id, taps: 0 }));
  save();
  clear();
  for (const m of nodes) if (m !== n) {
    if (m.role === 'mid' || m.role === 'old' && m.slot < n.slot) { m.role = 'gone'; m.at = performance.now(); setTimeout(() => remove(m), 240) }
    else if (m.role === 'old') m.slot -= back;
  }
  n.role = 'mid';
  draw(n);
  look();
  await pause(still.matches ? 0 : 430);
  kids(n);
  busy = false;
}

// ---- Buttons ----
for (const [k, name] of Object.entries(Grammar.TENSES)) $('tense').insertAdjacentHTML('beforeend', `<button data-k="${k}">${name}</button>`);
for (const [k, f] of Object.entries(Grammar.FORMS)) $('who').insertAdjacentHTML('beforeend', `<button data-k="${k}">${f.name}<small lang="fr">${f.fr}</small></button>`);
$('colors').innerHTML = Object.entries(TOPICS).map(([k, name]) => `<li data-t="${k}"><i></i>${name}</li>`).join('');
const quiet = () => { speaking?.go(); turn++; Sound.hush() };
for (const id of ['open', 'tag']) $(id).addEventListener('click', () => { if (!busy) { quiet(); tip(''); $('menu').showModal() } });
function change(key, value) {
  if (!value || me[key] === value) return;
  me[key] = value;
  if (me.tense === 'command' && me.four.some(o => NO_COMMAND.includes(o.id))) {
    me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
    clear();
    kids(nodes.find(n => n.role === 'mid'));
  }
  nodes.forEach(n => { draw(n); if (n.role === 'kid' || n.role === 'mid') Sound.load(now(n.v, 0)).catch(() => {}) });
  look();
  save();
}
$('tense').addEventListener('click', e => change('tense', e.target.closest('button')?.dataset.k));
$('who').addEventListener('click', e => change('who', e.target.closest('button')?.dataset.k));
$('baron').addEventListener('change', e => { me.bar = e.target.checked; look(); save() });
$('random').addEventListener('change', e => { me.random = e.target.checked; save() });
// The sentence bar: shows the last sentence, or a random half of it, then slowly fades
let fade;
$('peek').addEventListener('click', () => {
  const s = words(last || now(byId[me.now], 0)), b = document.createElement('b'), half = me.random && s.rest ? Math.random() < .5 ? 'verb' : 'rest' : '';
  b.textContent = s.start;
  $('shown').replaceChildren(...(half === 'verb' ? [b, ' …'] : half ? ['… ' + s.rest] : [b, s.rest && ' ' + s.rest]));
  $('shown').classList.add('on');
  $('hint').classList.add('off');
  clearTimeout(fade);
  fade = setTimeout(() => { $('shown').classList.remove('on'); fade = setTimeout(() => $('hint').classList.remove('off'), 1600) }, 2000);
});
$('mode').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  speaking?.go();
  me.mode = b.dataset.m;
  tip({ tap: 'Tap a bubble 4 times to open a new web', listen: 'The French shows after you hear it', speak: 'Tap a bubble, then say it out loud' }[me.mode]);
  nodes.forEach(n => draw(n));
  look();
  save();
});
$('slow').addEventListener('click', () => { if (last && !busy) { speaking?.go(); turn++; Sound.slow(last) } });
$('slang').addEventListener('click', () => {
  if (busy) return;
  speaking?.go();
  turn++;
  Sound.hush();
  me.slang = !me.slang;
  me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  Sound.pop();
  clear();
  kids(nodes.find(n => n.role === 'mid'));
  tip(me.slang ? 'Slang on: how friends really say it' : 'Slang off');
  look();
  save();
});
let telling = 0;
function hushStory() { telling++; Sound.hush(); $('play').textContent = 'Play my day'; $('lines').querySelector('.now')?.classList.remove('now') }
const told = ([id, i, tense, who]) => ({ v: byId[id], i, tense, who });
async function line(k) {
  const row = $('lines').children[k].firstChild;
  $('lines').querySelector('.now')?.classList.remove('now');
  row.classList.add('now');
  row.scrollIntoView({ block: 'nearest' });
  return Sound.say(told(me.story[k]));
}
$('tell').addEventListener('click', () => {
  if (busy) return;
  speaking?.go();
  turn++;
  Sound.hush();
  $('lines').replaceChildren(...me.story.map((s, k) => {
    const li = document.createElement('li'), b = document.createElement('button'), p = new Image();
    p.src = `img/${byId[s[0]].pic[0]}.svg`; p.alt = '';
    b.append(p, words(told(s)).text + '.');
    b.addEventListener('click', () => { hushStory(); line(k) });
    li.append(b);
    return li;
  }));
  $('story').showModal();
});
$('play').addEventListener('click', async () => {
  const on = $('play').textContent !== 'Play my day';
  hushStory();
  if (on) return;
  const t = telling;
  $('play').textContent = 'Stop';
  for (let k = 0; k < me.story.length; k++) { await line(k); if (t !== telling) return; await pause(350); if (t !== telling) return }
  hushStory();
});
for (const d of [$('story'), $('menu')]) {
  d.querySelector('.x').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close() });
}
$('story').addEventListener('close', hushStory);
$('fresh').addEventListener('click', () => { // the verbs learned stay
  $('story').close();
  Object.assign(me, { now: FIRST, trail: [], story: [[FIRST, 0, me.tense, me.who]] });
  me.four = pickFour(FIRST).map(id => ({ id, taps: 0 }));
  last = null;
  save();
  restart();
});

fetch('verbs.json?v=3').then(r => r.json()).then(list => {
  verbs = list;
  byId = Object.fromEntries(list.map(v => [v.id, v]));
  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && byId[old.now] && old.four.every(o => byId[o.id])) Object.assign(me, old) } catch (e) {}
  // The first version kept only the verb of each step, and everything was in the past with "je"
  me.trail = me.trail.map(t => t.id ? t : { id: t }).filter(t => byId[t.id]);
  me.story = me.story.filter(([i]) => byId[i]).map(([id, i, tense = 'past', who = 'je']) => [id, i, tense, who]);
  me.learned = me.learned.filter(i => byId[i]);
  if (!me.four.length) { me.four = FIRST_FOUR.map(id => ({ id, taps: 0 })); me.story = [[FIRST, 0, me.tense, me.who]] }
  restart();
  const ro = new ResizeObserver(measure);
  ro.observe(web);
  tip(me.webs ? 'Hold a bubble to see the English' : 'Tap a bubble 4 times, hold for English');
  requestAnimationFrame(frame);
}).catch(() => tip('The verbs did not load. Check your connection and refresh.'));
}
