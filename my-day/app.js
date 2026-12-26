{
const $ = id => document.getElementById(id), web = $('web'), strings = $('strings');
const KEY = 'my-day', FIRST = 'se-reveiller', FIRST_FOUR = ['conduire', 'marcher', 'lire', 'partir'];
const TAPS = 4, SPEAK_SECONDS = 4, HOLD = 420, REVIEW_AFTER = 8;
const RIMS = ['#1d8fe0', '#18a06a', '#e8562f', '#8a56d6'];
const still = matchMedia('(prefers-reduced-motion: reduce)');
let verbs, byId, nodes = [], B = 160, size = {}, busy = false, last = null, turn = 0;
// What this browser remembers. seen: the web in which a verb was last tapped. learned: verbs tapped four times.
let me = { now: FIRST, trail: [], four: [], story: [], seen: {}, learned: [], webs: 0, mode: 'tap', slang: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) {} };

window.sentence = (v, i) => `${v.start} ${v.rest[i]}`.trim();
const shuffle = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
const pause = ms => new Promise(r => setTimeout(r, ms));

// ---- Which four verbs come next: two that follow naturally from this one, and two at random ----
function pickFour(id) {
  const used = new Set([id, ...me.trail.slice(-8)]), four = [];
  const fits = v => v && !!v.usual === me.slang && !used.has(v.id);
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
  if (n.role === 'kid') el.style.setProperty('--rim', RIMS[n.slot]);
  const text = english ? v.en[i] : hush ? '•••' : sentence(v, i);
  w.className = 'words' + (english ? ' eng' : hush ? ' hush' : '');
  w.lang = english ? 'en' : 'fr';
  if (english || hush) w.textContent = text;
  else { const b = document.createElement('b'); b.textContent = v.start; w.replaceChildren(b, v.rest[i] && ' ' + v.rest[i]) }
  el.style.setProperty('--f', (text.length < 15 ? 1.3 : text.length < 27 ? 1.15 : 1) + 'em');
  el.setAttribute('aria-label', hush && !english ? 'Hidden sentence, tap to hear it' : text);
  el.children[2].innerHTML = n.role === 'kid' ? Array.from({ length: TAPS }, (_, k) => `<i class="${k < n.taps ? 'on' : ''}"></i>`).join('') : '';
}
function measure() {
  const W = web.clientWidth, H = web.clientHeight, top = 58;
  let d = Math.min(W * .4, (H - top) * .34, 210), dx, dy, mid;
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
  if (n.role === 'old') return [cx - n.slot * 52, 28, n.slot * 52 > cx - 20 ? 0 : 42 / B];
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
  const quick = still.matches ? 0 : 130, now = performance.now();
  me.four.forEach((o, i) => {
    const n = bubble(o.id, 'kid', i);
    n.taps = o.taps;
    n.x = from.x; n.y = from.y;
    n.wait = now + i * quick;
    n.vx = (Math.random() - .5) * 900;
    pluck(n, 70);
    n.at += i * quick;
    draw(n);
    Sound.load(o.id).catch(() => {});
  });
  measure();
  return quick;
}
function restart() { // draws the web as it was remembered
  nodes.slice().forEach(remove);
  me.trail.slice(-12).reverse().forEach((id, i) => draw(bubble(id, 'old', i)));
  const m = bubble(me.now, 'mid');
  draw(m);
  measure();
  for (const n of nodes) [n.x, n.y, n.s] = goal(n);
  kids(m);
  Sound.load(me.now).catch(() => {});
  look();
}
function look() {
  const got = id => me.learned.filter(i => !!byId[i].usual === id).length, all = s => verbs.filter(v => !!v.usual === s).length;
  $('count').textContent = `${got(false)} of ${all(false)} verbs learned` + (me.slang || got(true) ? `\n${got(true)} of ${all(true)} slang` : '');
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.m === me.mode);
  $('slang').setAttribute('aria-pressed', me.slang);
  $('slow').disabled = !last;
}
function tip(text) { const s = document.createElement('span'); s.textContent = text; $('say').replaceChildren(s) }
function clear(kid) { nodes.filter(n => n.role === 'kid' && n !== kid).forEach(n => { n.role = 'gone'; n.at = performance.now(); setTimeout(() => remove(n), 240) }) }

async function grow(n) {
  const m = nodes.find(k => k.role === 'mid');
  Sound.jackpot();
  coins(n);
  clear(n);
  me.trail.push(me.now);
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
function heard(v, i) {
  last = { v, i };
  me.seen[v.id] = me.webs;
  const s = me.story, end = s[s.length - 1];
  if (!end || end[0] !== v.id || end[1] !== i) s.push([v.id, i]);
  if (s.length > 300) s.shift();
  Sound.readySlow(v);
  save();
  look();
}
let speaking = null; // "Say it yourself": the bubble that is waiting for the person to speak
async function tap(n) {
  Sound.wake();
  if (speaking) { const s = speaking; s.go(); if (s.n === n) return } // tapped again: play it now
  if (busy || n.role === 'gone') return;
  const mine = ++turn;
  if (n.role !== 'kid') { // the middle, or a verb from earlier today
    Sound.pop();
    pluck(n, 14);
    n.vs += 2;
    heard(n.v, 0);
    tip(sentence(n.v, 0));
    return Sound.say(n.v, 0);
  }
  n.taps++;
  n.heard = false;
  const i = n.taps, o = me.four[n.slot], v = n.v;
  o.taps = i % TAPS;
  busy = i === TAPS;
  Sound.pop(1 + i * .08);
  pluck(n, 34);
  n.vs += 3;
  draw(n);
  tip('');
  if (me.mode === 'speak') {
    Sound.hush();
    tip(`Say in French: “${v.en[i]}”`);
    await new Promise(done => {
      const timer = setTimeout(() => speaking?.go(), SPEAK_SECONDS * 1000);
      n.el.insertAdjacentHTML('beforeend', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100"/></svg>');
      const ring = n.el.lastChild;
      ring.firstChild.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: SPEAK_SECONDS * 1000, fill: 'forwards' });
      speaking = { n, go() { clearTimeout(timer); ring.remove(); speaking = null; done() } };
    });
  }
  heard(v, i);
  // If another bubble was tapped meanwhile, that one speaks
  if (mine === turn) await Sound.say(v, i);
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
    timer = setTimeout(() => { held = true; if (n.role === 'old') return tip(n.v.en[0]); n.el.dataset.eng = 1; draw(n, true) }, HOLD);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) n.el.addEventListener(e, lift);
  n.el.addEventListener('contextmenu', e => e.preventDefault());
  n.el.addEventListener('click', () => { if (!held) tap(n); held = false });
  n.el.addEventListener('keydown', e => { if (e.key === 'e') draw(n, true) });
  n.el.addEventListener('keyup', e => { if (e.key === 'e') draw(n) });
}

// ---- Buttons ----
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
$('slow').addEventListener('click', () => { if (last && !busy) { speaking?.go(); turn++; Sound.slow(last.v, last.i) } });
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
async function line(k) {
  const row = $('lines').children[k].firstChild, [id, i] = me.story[k];
  $('lines').querySelector('.now')?.classList.remove('now');
  row.classList.add('now');
  row.scrollIntoView({ block: 'nearest' });
  return Sound.say(byId[id], i);
}
$('tell').addEventListener('click', () => {
  if (busy) return;
  speaking?.go();
  turn++;
  Sound.hush();
  $('lines').replaceChildren(...me.story.map(([id, i], k) => {
    const li = document.createElement('li'), b = document.createElement('button'), p = new Image();
    p.src = `img/${byId[id].pic[0]}.svg`; p.alt = '';
    b.append(p, sentence(byId[id], i) + '.');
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
$('shut').addEventListener('click', () => $('story').close());
$('story').addEventListener('click', e => { if (e.target === $('story')) $('story').close() });
$('story').addEventListener('close', hushStory);
$('fresh').addEventListener('click', () => { // the verbs learned stay
  $('story').close();
  Object.assign(me, { now: FIRST, trail: [], story: [[FIRST, 0]] });
  me.four = pickFour(FIRST).map(id => ({ id, taps: 0 }));
  last = null;
  save();
  restart();
});

fetch('verbs.json').then(r => r.json()).then(list => {
  verbs = list;
  byId = Object.fromEntries(list.map(v => [v.id, v]));
  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && byId[old.now] && old.four.every(o => byId[o.id])) Object.assign(me, old) } catch (e) {}
  me.trail = me.trail.filter(i => byId[i]); me.story = me.story.filter(([i]) => byId[i]); me.learned = me.learned.filter(i => byId[i]);
  if (!me.four.length) { me.four = FIRST_FOUR.map(id => ({ id, taps: 0 })); me.story = [[FIRST, 0]] }
  restart();
  const ro = new ResizeObserver(measure);
  ro.observe(web);
  tip(me.webs ? 'Hold a bubble to see the English' : 'Tap a bubble 4 times, hold for English');
  requestAnimationFrame(frame);
}).catch(() => tip('The verbs did not load. Check your connection and refresh.'));
}
