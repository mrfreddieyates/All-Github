{
const $ = id => document.getElementById(id), web = $('web'), strings = $('strings');
const KEY = 'my-day', FIRST = 'se-reveiller', FIRST_FOUR = ['conduire', 'marcher', 'lire', 'partir'];
// What to learn, and what stands in the middle at first. Verbs and Slang: the bubble tapped four times moves to the middle.
// Mix: a helping verb stands there. Expressions: one of the verbs, with its expressions around it.
const LEARN = { verbs: 'Verbs', mix: 'Mix', expressions: 'Expressions', slang: 'Slang' };
const START = { verbs: FIRST, mix: 'mix-want', expressions: 'avoir', slang: FIRST };
const LEVELS = [['Everyday', 0], ['Colorful', 10], ['Small word, new meaning', 25]]; // and how many expressions to learn before it opens
const TAPS = 4, SPEAK_SECONDS = 2.5, HOLD = 420, MEANING = 1200, FADE = 260, SMALL = .36, SIDE = .35, GLANCE = 1500, EPIC_HIT = 4.85, EDIT_HOLD = 3000, REVIEW_AFTER = 8, STARS = 50, DOUBLE = 220, AGAIN = 1200, LOSS = 10, TOP = 5, STORY_PRIZE = [5, 20], RESULTS_SECONDS = 8, LONGEST = 5;
const TOPICS = { move: 'Getting around', food: 'Food', work: 'Work and study', home: 'Home', body: 'Body and care', people: 'People', feel: 'Thoughts and feelings', play: 'Fun', money: 'Money and things' };
// Nobody orders these, so they stay out of the web while the tense is Command
const NO_COMMAND = ['pouvoir', 'devoir', 'vouloir', 'savoir', 'avoir', 'etre', 'tomber', 'perdre', 'recevoir', 'entendre', 'casser', 'se-casser', 'se-barrer', 'se-tirer', 'paumer', 'bousiller', 'cramer', 'galerer', 'flipper', 'se-planter', 'detester'];
const still = matchMedia('(prefers-reduced-motion: reduce)');
let verbs, exprs, byId, nodes = [], B = 160, size = {}, busy = false, last = null, turn = 0;
// What this browser remembers. seen: the web in which a verb was last tapped. learned: verbs tapped four times.
let me = { now: FIRST, trail: [], four: [], story: [], seen: {}, learned: [], webs: 0, mode: 'tap', learn: 'verbs', mixed: 0, tense: 'past', who: 'je', kids: false,
  // coins: the running total. midPaid: the middle bubble of this web has paid its coins. run: quizzes right in a row. extra: bonus coins for each tap. quizIn: taps until the next quiz. pics: emojis chosen by hand.
  // day: the timed day, in milliseconds, with what it earned. ready: it is set but starts with the next tap. length: minutes of the last one finished.
  coins: 0, run: 0, extra: 0, quizIn: 0, pics: {}, day: null, midPaid: false,
  // missed: verbs to ask again. row: timed days finished in a row. best: the top timed days. days: coins of each real day.
  length: 0, missed: [], row: 0, bestRow: 0, best: [], days: {},
  // For each length in minutes: the high score, the score of the last time and how many timed days were finished
  high: {}, lastTime: {}, played: {},
  text: 0, // the size of the words on the bubbles: 0, 1 or 2
  stars: [], off: [], // chosen in the list of verbs: starred ones come up more often, and those turned off never
  picked: [], // verbs of this story whose picture was already asked: they pay once
  // voices: who says each verb now, for "I". saySelf: the story waits for the person to speak
  voices: {}, saySelf: false,
  // ask: questions on the bubbles. reply: the answer in the middle, { id, i }. asked: how many questions of each verb are done
  ask: false, reply: null, asked: {},
  ended: 0, round: null }; // when the last timed day ended, until the next tap: its story can still win coins,
// and they join its score. round: that day's { at, min, on, coins, high (the best before it), beaten }
const running = () => me.day?.left > 0 && !me.day.ready;
const inMinutes = n => `${n} minute${n === 1 ? '' : 's'}`;
const dayOf = minutes => ({ left: minutes * 60000, all: minutes * 60000, coins: 0, verbs: [] });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) {} };

// A sentence to show or play, in the tense and form chosen in the menu
// (-1 is the pronoun and verb alone: all of Kids mode)
// While the Questions button is on: 100 and up are the questions of a verb, 200 and up their answers
const asking = () => me.ask && me.learn !== 'slang';
const askable = v => !!(v.ask || v.expr || me.learn === 'mix' && !v.help);
// Questions have some of the tenses; with the others they are in the present
const asked = () => me.learn === 'mix' ? me.now : ASKED().includes(me.tense) ? me.tense : 'present';
const ASKED = () => me.learn === 'verbs' ? Grammar.ASKED : ['present'];
const now = (v, i) => i >= 100 ? spoken({ v, i: i % 100, tense: (i < 200 ? 'ask' : 'answer') + (asked() === 'present' ? '' : '-' + asked()), who: Grammar.form('present', me.who) }) : spoken({ v, i: me.kids || me.learn === 'expressions' && !v.expr ? -1 : i, tense: v.help ? v.id : asking() ? asked() : me.learn === 'mix' ? me.now : me.tense, who: me.who, voice: me.voices[v.id] });
// To keep the site small, expressions have no recordings in these tenses
const VERBS_ONLY = ['subjunctive', 'pluperfect', 'unreal'], without = (learn, tense) => learn === 'expressions' && VERBS_ONLY.includes(tense);
const spoken = l => ({ ...l, voice: Grammar.speaker(l.v, l.tense, l.who, l.voice) });
const words = l => Grammar.say(l.v, l.i, l.tense, l.who, Grammar.VOICES[l.voice]);
// What to say in French, for "Say it yourself"
const prompt = l => { const { en } = words(l); return `“${en}”` + (/^You/.test(en) ? ` (${Grammar.FORMS[l.who].fr})` : '') };
const shuffle = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
const between = (a, b) => a + (Math.random() * (b - a + 1) | 0);
const pictures = v => me.pics[v.id] ? [me.pics[v.id]] : v.pic;
const image = p => { const i = new Image(); i.src = `img/${p}.svg`; i.alt = ''; i.draggable = false; return i };
const pause = ms => new Promise(r => setTimeout(r, ms));

// ---- Which four verbs come next: two that follow naturally from this one, and two at random ----
// In each web, the man says two of the verbs and the woman the other two
const VOICES = Object.keys(Grammar.VOICES);
function mixVoices(four) {
  const say = shuffle([...VOICES, ...VOICES]), k = four.findIndex(id => byId[id].man);
  if (k >= 0 && Grammar.VOICES[say[k]]) { const m = say.findIndex(n => !Grammar.VOICES[n]); [say[k], say[m]] = [say[m], say[k]] } // only a man says this one
  four.forEach((id, i) => { me.voices[id] = say[i] });
  return four;
}
const kindOf = v => v.expr ? 'expressions' : v.usual ? 'slang' : 'verbs';
const allOf = kind => kind === 'expressions' ? exprs : verbs.filter(v => kindOf(v) === (kind === 'slang' ? 'slang' : 'verbs'));
const learnedOf = kind => { const all = allOf(kind); return all.filter(v => me.learned.includes(v.id)).length };
const level = () => LEVELS.filter(l => learnedOf('expressions') >= l[1]).length;
const isOn = v => !me.off.includes(v.id) && !me.off.includes(v.expr), starred = v => me.stars.includes(v.id);
// A list in a random order, where a verb with a star is in the first half
const favored = list => shuffle(list).map(v => [v, Math.random() - (starred(v) ? .5 : 0)]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
// The verbs that can go around a helping verb
const around = id => Grammar.mixVerbs(id).filter(v => isOn(byId[v]));
// What stands in the middle at first, or the next best if that verb is turned off
function startOf(kind) {
  if (kind === 'mix') return START.mix;
  if (kind === 'expressions') return sayings(START[kind]).length >= 4 ? START[kind] : nextVerb();
  return isOn(byId[START[kind]]) ? START[kind] : favored(allOf(kind).filter(isOn))[0].id;
}
// The expressions of a verb: those of the open levels first, the ones tapped longest ago in front
function sayings(id) {
  const open = level(), locked = v => Math.max(0, v.level - open);
  return shuffle(exprs.filter(v => v.expr === id && isOn(v) && !(me.tense === 'command' && v.calm)))
    .sort((a, b) => locked(a) - locked(b) || starred(b) - starred(a) || (me.seen[a.id] ?? -1) - (me.seen[b.id] ?? -1)).map(v => v.id);
}
function nextVerb() { // the next of the verbs with four expressions to show: some have none for a command
  const ten = [...new Set(exprs.map(v => v.expr))], at = ten.indexOf(me.now);
  return [...ten.slice(at + 1), ...ten].find(id => sayings(id).length >= 4);
}
function pickFour(id) {
  if (me.learn === 'expressions') return mixVoices(shuffle(sayings(id).slice(0, 4)));
  if (me.learn === 'mix') { // four verbs that haven't been around for a while
    const recent = me.trail.slice(-4).flatMap(t => t.four.map(o => o.id));
    const all = favored(around(id).map(v => byId[v])).map(v => v.id);
    return mixVoices([...all.filter(v => !recent.includes(v)), ...all].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4));
  }
  const used = new Set([id, ...me.trail.slice(-8).map(t => t.id)]), four = [];
  const fits = v => v && kindOf(v) === me.learn && isOn(v) && (!me.ask || v.ask) && !used.has(v.id) && !(me.tense === 'command' && NO_COMMAND.includes(v.id));
  const take = v => { used.add(v.id); four.push(v.id) };
  const near = id => { // the verbs that follow this one, or the slang words for them
    const ids = byId[id].next;
    return me.learn === 'slang' ? verbs.filter(v => v.usual && (v.usual === id || ids.includes(v.usual))) : ids.map(i => byId[i]);
  };
  const further = near(id).flatMap(v => near(v.id));
  for (const list of [near(id), further, byId[id].next.flatMap(near)]) for (const v of favored(list)) if (four.length < 2 && fits(v)) take(v);
  // A verb with a star takes one of the other two places most of the time, but not in three webs running
  const lately = me.trail.slice(-2).flatMap(t => t.four.map(o => o.id));
  const star = shuffle(verbs.filter(v => starred(v) && fits(v) && !lately.includes(v.id)))[0];
  if (star && Math.random() < .8) take(star);
  // Half the time, one of the random two is the verb that was tapped longest ago
  const old = verbs.filter(v => fits(v) && me.webs - me.seen[v.id] >= REVIEW_AFTER).sort((a, b) => me.seen[a.id] - me.seen[b.id])[0];
  if (old && four.length < 3 && Math.random() < .5) take(old);
  const rest = shuffle(verbs.filter(fits));
  for (const v of [...rest.filter(v => !(v.id in me.seen)), ...rest]) if (four.length < 4 && fits(v)) take(v);
  if (four.length < 4) { // most verbs are turned off, so the last ones come back sooner
    used.clear();
    for (const v of [id, ...four]) used.add(v);
    for (const v of shuffle(verbs.filter(fits))) if (four.length < 4) take(v);
  }
  return mixVoices(shuffle(four));
}

// ---- Bubbles. Each one is pulled to its place by a spring, and its string follows it ----
function bubble(id, role, slot = 0) {
  const v = byId[id], el = document.createElement('button'), n = { v, el, role, slot, taps: 0, show: 0, skip: between(1, 4), saying: null, say: null, next: true, small: [], heard: false, x: 0, y: 0, s: 0, vx: 0, vy: 0, vs: 0, pluck: 0, at: 0, wait: 0, drift: Math.random() * 6 };
  el.className = 'b';
  el.type = 'button';
  el.dataset.t = v.topic;
  el.innerHTML = '<span class="pics"></span><span class="words"></span><span class="pips"></span>';
  el.firstChild.append(...pictures(v).map(image));
  n.line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  strings.append(n.line);
  web.append(el);
  listen(n);
  if (v.casual) { const c = document.createElement('small'); c.className = 'casual'; c.textContent = 'casual'; el.append(c) }
  if (role === 'kid') helpers(n);
  nodes.push(n);
  return n;
}
function remove(n) { n.el.remove(); n.line.remove(); n.small.forEach(s => s.remove()); nodes = nodes.filter(m => m !== n) }
// The sentence on a bubble now. A verb has five, the shortest first, and a bubble uses four of them.
const place = (n, k) => asking() && askable(n.v) ? 100 + question(n.v) : k < skipped(n) ? k : k + 1;
// In the present, the sentence to skip is the one that lets "I walk" and "I am walking" take turns
function skipped(n) {
  const [first] = me.tense === 'present' ? Grammar.progressive(n.v) : [];
  return first === undefined ? n.skip : first % 2 ? 4 : 1;
}
// One question at a time: the same for three taps. The next one comes when the verb is back in a later web.
function question(v) { const list = Grammar.asks(v, Grammar.form('present', me.who), asked()); return list[((me.asked[v.id] || 0) + v.id.length) % list.length] } // verbs don't all start with "what"
// The fourth tap answers the question that was just asked, and that answer moves to the middle
const answers = n => asking() && askable(n.v) && n.taps === TAPS - 1;
const showing = n => n.role !== 'kid' ? n.role === 'mid' && me.reply?.id === n.v.id && asking() ? me.reply.i : 0 : n.say ?? place(n, n.show) + (answers(n) ? 100 : 0);
const previous = n => n.say ?? (n.show ? place(n, n.show - 1) : null); // the last sentence it said
function draw(n, english = false) {
  const { el, v } = n, w = el.children[1], silent = n.role === 'kid' && me.mode === 'sound', hush = silent || n.role === 'kid' && ['listen', 'speak'].includes(me.mode) && !n.heard;
  const i = english && hush ? previous(n) ?? showing(n) : showing(n); // with the words hidden, the English is for the sentence just heard
  if (n.role === 'mid') n.small.splice(0).forEach(s => s.remove());
  el.classList.toggle('mid', n.role === 'mid');
  el.classList.toggle('old', n.role === 'old');
  el.classList.toggle('silent', silent && !english);
  const s = words(now(v, i)), text = english ? s.en : silent ? '' : hush ? '•••' : s.text;
  w.className = 'words' + (english ? ' eng' : hush ? ' hush' : '');
  w.lang = english ? 'en' : 'fr';
  if (english || hush) w.textContent = text;
  else { const b = document.createElement('b'); b.textContent = s.start; w.replaceChildren(...s.start ? [b, s.rest && ' ' + s.rest] : [s.rest.replace(' ?', '\u00a0?').replace(/est-ce/g, 'est-\u2060ce')]) }
  n.f = (text.length < 15 ? 1.3 : text.length < 27 ? 1.15 : text.length < 38 ? i >= 100 && text.length > 30 ? .88 : 1 : text.length < 50 ? i >= 100 && !english ? .82 : .9 : i >= 100 ? .74 : .82);
  el.setAttribute('aria-label', hush && !english ? 'Hidden sentence, tap to hear it' : text);
  el.children[2].innerHTML = n.role === 'kid' ? Array.from({ length: TAPS }, (_, k) => `<i class="${k < n.taps ? 'on' : ''}"></i>`).join('') : '';
  fit(n);
}
// Words in a larger size: as large as the bubble has room for
function fit(n) {
  const { el } = n, [pics, w, pips] = el.children, base = n.f || 1;
  if (!me.text || n.role === 'old' || n.role === 'gone' || !B) return el.style.setProperty('--f', base + 'em');
  const mid = n.role === 'mid', room = B * (mid ? .8 : .84);
  let f = base * [1, 1.3, 1.65][me.text] * (mid ? 1.25 : 1);
  for (; f > base * .85; f *= .96) {
    el.style.setProperty('--f', f + 'em');
    const low = Math.max(w.offsetTop + w.offsetHeight - B / 2, B / 2 - w.offsetTop); // the corners of the words stay inside the circle
    if (pics.offsetHeight + w.offsetHeight + pips.offsetHeight <= room && w.scrollWidth <= w.clientWidth + 1 && Math.hypot(w.offsetWidth * .46, low) <= B * .475) break;
  }
}
function measure() {
  const W = web.clientWidth, H = web.clientHeight, top = 50;
  const large = me.text, wide = [1.06, .8, .62][large]; // larger words: bigger outer bubbles around a smaller middle
  let d = Math.min(W * [.4, .465, .48][large], (H - top) * [.44, .47, .48][large], [210, 250, 290][large]), dx, dy, mid, small;
  for (;; d *= .97) {
    mid = d * wide;
    dx = Math.min(W / 2 - d / 2 - (large ? 3 : 8), 320);
    small = large ? 40 : Math.max(40, d * SMALL);
    dy = Math.min((H - top - small / 2) / 2 - d / 2 - 6, 230);
    // Room for the big bubbles, and for the small one of an upper bubble that sits nearest the middle
    if (Math.hypot(dx, dy) > (d + mid) / 2 + 12 && Math.hypot(dx - SIDE * d, dy - d / 2) > (small + mid) / 2 + 2 && Math.hypot(SIDE * d, 2 * dy - d / 2) > (d + small) / 2 + 2 || d < 70) break;
  }
  const row = d < 80 && W > H * 1.8; // a phone on its side: all five in one row
  if (row) {
    d = Math.min(W / 5.9, (H - top) / (1 + SMALL / 2) - 8);
    mid = d * 1.06;
    small = d * SMALL;
    dx = Math.min((W - d) / 4 - 4, d * 1.4);
    dy = 0;
  }
  size = { W, H, d, mid, small, row, dx, dy, cx: W / 2, cy: top + (H - top - small / 2) / 2 };
  B = Math.max(mid, d);
  for (const n of nodes) {
    n.el.style.width = n.el.style.height = B + 'px';
    n.el.style.fontSize = B / 10 + 'px';
    for (const s of n.small) { s.style.width = s.style.height = small + 'px'; s.style.fontSize = small / 3 + 'px' }
    fit(n);
  }
}
function goal(n) {
  const { cx, cy, dx, dy, d, row } = size;
  if (n.role === 'mid') return [cx, cy, size.mid / B];
  if (n.role === 'old') return [cx - n.slot * 52, 25, n.slot * 52 > cx - 20 ? 0 : 42 / B];
  if (n.role === 'gone') return [n.x, n.y, 1.25];
  if (row) return [cx + (n.slot % 2 ? dx : -dx) * (n.slot > 1 ? 2 : 1), cy, d / B];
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
    n.small.forEach((s, k) => { // they hang from the lower edge and move with their bubble
      const part = Math.max(0, n.s) * B, half = size.small / 2;
      s.style.transform = `translate(${n.x + (k ? SIDE : -SIDE) * part - half}px,${n.py + part / 2 - half}px) scale(${part / size.d})`;
      if (n.role === 'gone') s.style.opacity = Math.max(0, 1 - (now - n.at) / 220);
    });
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
    n.show = o.show ?? o.taps;
    n.skip = o.skip ??= n.skip;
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
const tag = () => me.learn === 'mix' ? 'Mix · I' : asking() ? `${Grammar.TENSES[asked()]} · ` + Grammar.FORMS[me.who].name : `${Grammar.TENSES[me.tense]} · ${Grammar.FORMS[Grammar.form(me.tense, me.who)].name}`;
function about(kind) {
  if (kind === 'mix') return 'Two verbs together, like “I want to walk”. Mix has its own tenses, and only “I” for now.';
  if (kind === 'slang') return 'How friends really say it.';
  if (kind === 'verbs') return '200 everyday verbs.';
  const n = level(), next = LEVELS[n], got = learnedOf(kind);
  return `Level ${n} of 3: ${LEVELS[n - 1][0]}. ` + (next ? `Learn ${next[1] - got} more to open “${next[0]}”.` : 'All levels are open.');
}
function look() {
  $('count').textContent = `${learnedOf(me.learn)} of ${allOf(me.learn).length} learned`;
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.m === me.mode);
  $('learning').textContent = LEARN[me.learn] + ' ▾';
  $('learning').setAttribute('aria-label', `What to learn: ${LEARN[me.learn]}`);
  for (const b of $('learn').children) b.setAttribute('aria-pressed', b.dataset.k === me.learn);
  $('about').textContent = about(me.learn);
  $('slow').disabled = !last;
  $('tag').textContent = tag();
  const mix = me.learn === 'mix';
  $('questions').setAttribute('aria-pressed', asking());
  for (const b of $('tense').children) { b.setAttribute('aria-pressed', !mix && b.dataset.k === (asking() ? asked() : me.tense)); b.disabled = mix || without(me.learn, b.dataset.k) || asking() && !ASKED().includes(b.dataset.k) }
  for (const b of $('who').children) { b.setAttribute('aria-pressed', b.dataset.k === (mix ? 'je' : me.who)); b.disabled = mix && b.dataset.k !== 'je' }
  $('note').textContent = !mix && !asking() && me.tense === 'command' ? 'Commands exist for you, we and you all. The other forms show the "you" command.'
    : me.learn === 'expressions' && !asking() && VERBS_ONLY.length ? 'The gray tenses are for Verbs and Slang only.' : '';
  $('kids').checked = me.kids;
  web.dataset.text = me.text;
  for (const b of $('text').children) b.setAttribute('aria-pressed', +b.dataset.k === me.text);
  showScore();
}
function tip(text) { const s = document.createElement('span'); s.textContent = text; $('say').replaceChildren(s) }
function clear(kid) { nodes.filter(n => n.role === 'kid' && n !== kid).forEach(n => { n.role = 'gone'; n.at = performance.now(); setTimeout(() => remove(n), 240) }) }

// The first 8 helping verbs in order, then mostly those, sometimes one of the next 12 and now and then one of the last 20
function nextHelper() { // one that still has four verbs to go with it
  const some = Grammar.helpers.filter(h => around(h.id).length >= 4);
  while (++me.mixed < 8) if (some.includes(Grammar.helpers[me.mixed])) return Grammar.helpers[me.mixed].id;
  const lucky = Math.random(), group = lucky < .55 ? 0 : lucky < .83 ? 1 : 2, recent = [me.now, ...me.trail.slice(-5).map(t => t.id)];
  const fresh = some.filter(h => !recent.includes(h.id));
  return shuffle(fresh.some(h => h.group === group) ? fresh.filter(h => h.group === group) : fresh)[0].id;
}
async function grow(n) {
  const m = nodes.find(k => k.role === 'mid');
  Sound.jackpot();
  coins(n);
  clear(n);
  me.trail.push({ id: me.now, four: me.four.map(o => ({ id: o.id, taps: 0 })) });
  me.trail = me.trail.slice(-12);
  const was = level(), stays = me.learn === 'mix' || me.learn === 'expressions';
  me.now = me.learn === 'mix' ? nextHelper() : me.learn === 'expressions' ? nextVerb() : n.v.id;
  me.reply = asking() && !stays && n.say >= 200 ? { id: n.v.id, i: n.say } : null;
  if (asking() && n.say >= 200) me.asked[n.v.id] = (me.asked[n.v.id] || 0) + 1;
  me.midPaid = false;
  me.webs++;
  if (!me.learned.includes(n.v.id)) me.learned.push(n.v.id);
  me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  save();
  nodes.filter(k => k.role === 'old').forEach(k => k.slot++);
  m.role = 'old'; m.slot = 0;
  nodes.filter(k => k.role === 'old' && k.slot > 11).forEach(remove);
  if (stays) { clear(); n = bubble(me.now, 'mid'); [n.x, n.y] = [size.cx, size.cy]; measure() }
  n.role = 'mid'; n.taps = n.show = 0; n.say = null;
  draw(m); draw(n);
  look();
  await pause(still.matches ? 0 : 430);
  const gap = kids(n);
  for (let i = 0; i < 4; i++) { Sound.pop(1 + i * .16, .22); await pause(gap) }
  if (level() > was) { tip(`New level: ${LEVELS[level() - 1][0]}!`); Sound.jackpot() }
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

// ---- Coins ----
// 1 or 2 a tap. After a right quiz 1 more, and a failed quiz brings any higher bonus back to that 1; after more than 5 right quizzes in a row, 5 a tap and 10 for the fourth.
// The middle bubble pays once in each web, and going back to an earlier web pays nothing.
function pay(n) {
  if (n.role === 'old' || n.role === 'mid' && me.midPaid) return;
  if (n.role === 'mid') me.midPaid = true;
  const fourth = n.role === 'kid' && n.taps === TAPS - 1;
  earn(me.run > 5 ? fourth ? 10 : 5 : between(1, 2) + me.extra, n.x, n.y - size.d / 2);
  me.quizIn--;
  if (running() && !me.day.verbs.includes(n.v.id)) me.day.verbs.push(n.v.id);
  Sound.coin();
}
// A real day runs from 5:00 AM to 4:59 AM, on this device's clock
function today() {
  const d = new Date();
  if (d.getHours() < 5) d.setDate(d.getDate() - 1);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}
const bestDays = () => Object.entries(me.days).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1)).slice(0, TOP);
// A timed day counts from 0, with the high score for its length above it. Without a timer the total shows.
const score = () => me.day ? me.day.coins : me.coins;
function showScore() {
  const high = me.day && me.high[me.day.all / 60000];
  $('goal').textContent = !me.day ? 'Total' : !high ? 'No best yet' : me.day.coins > high ? 'New best!' : `Best ${high.toLocaleString('en')}`;
  $('coins').textContent = score().toLocaleString('en');
}
// The crowd cheers for a new high score, but waits until the French has been heard
let cheerDue = false;
function celebrate() {
  if (!cheerDue) return;
  cheerDue = false;
  Sound.cheer();
  if (!still.matches) $('purse').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22) rotate(-4deg)' }, { transform: 'scale(1.22) rotate(4deg)' }, { transform: 'scale(1)' }], { duration: 420, iterations: 4 });
}
function bank(coins) { // the total and the real day
  const day = today();
  if (!(day in me.days)) me.days = { ...Object.fromEntries(bestDays()), [day]: 0 };
  me.days[day] = Math.max(0, me.days[day] + coins);
  me.coins = Math.max(0, me.coins + coins);
}
function earn(coins, x, y) { // a wrong answer earns less than zero, but no total goes below zero
  bank(coins);
  if (running()) {
    me.day.coins = Math.max(0, me.day.coins + coins);
    const high = me.high[me.day.all / 60000];
    if (high && me.day.coins > high && !me.day.beaten) me.day.beaten = cheerDue = true; // once a day
  }
  showScore();
  save();
  if (x === undefined) return;
  const p = document.createElement('b');
  p.className = 'plus';
  p.textContent = '+' + coins;
  web.append(p);
  p.animate([{ transform: `translate(${x - 24}px,${y}px)` }, { transform: `translate(${x - 24}px,${y - (still.matches ? 0 : 46)}px)`, opacity: 1, offset: .6 }, { transform: `translate(${x - 24}px,${y - (still.matches ? 0 : 60)}px)`, opacity: 0 }], 900).onfinish = () => p.remove();
}

// ---- The surprise quiz: which of two recordings says the English? ----
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
const COLORS = ['red', 'blue'];
const PRIZES = [10, 10, 15, 20, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const QUIZ_AFTER = [10, 18]; // coin taps
const nextQuiz = () => between(...QUIZ_AFTER);
const anyOpen = () => !!document.querySelector('dialog[open]');
function questions(count) { // pronoun and verb only, from bubbles tapped before
  const known = [...new Map(me.story.map(([id, , tense, who]) => [id, { v: byId[id], i: -1, tense: tense.replace(/^answer-?/, '') || 'present', who }])).values()].filter(k => isOn(k.v));
  const older = (me.learn === 'mix' ? [] : allOf(me.learn)).filter(v => v.id in me.seen && isOn(v) && !(me.tense === 'command' && v.calm) && !known.some(k => k.v === v)).map(v => ({ v, i: -1, tense: me.tense, who: me.who }));
  // A verb that was missed in an earlier quiz is asked first
  const again = me.missed.filter(([id]) => isOn(byId[id])).slice(0, 1).map(([id, tense, who]) => ({ v: byId[id], i: -1, tense, who, again: true }));
  return [...again, ...shuffle((known.length < 4 ? [...known, ...older] : known).filter(k => k.v !== again[0]?.v)).sort((a, b) => Math.random() < .7 ? starred(b.v) - starred(a.v) : 0)].slice(0, count).map(right => {
    right.voice = VOICES[0];
    const a = words(right), differs = l => { const b = words(l); return b.text !== a.text && b.en !== a.en && (l.v.expr || l.v.onlybase !== right.v.onlybase) && (l.v.usual || l.v.id) !== (right.v.usual || right.v.id) };
    const same = l => ({ ...l, tense: right.tense, who: right.who, voice: VOICES[0] });
    // One voice says both sounds if it can, so that the voice gives nothing away
    // The wrong answer is of the same kind: an expression, a verb that goes with this helping verb, or any verb
    const mix = right.tense.startsWith('mix-') && Grammar.mixVerbs(right.tense), kin = v => isOn(v) && !!v.expr === !!right.v.expr && !(right.tense === 'command' && v.calm) && (!mix || mix.includes(v.id));
    const others = [...shuffle([...known, ...older]), ...shuffle((right.v.expr ? exprs : verbs).map(v => ({ v, i: -1 })))].filter(l => kin(l.v)).map(same).filter(differs), all = Grammar.byAll(right.tense, right.who, right.v);
    const voice = all ? shuffle(Grammar.allowed(right.v))[0] : spoken(right).voice, fits = l => all ? Grammar.allowed(l.v).includes(voice) : spoken(l).voice === voice;
    const wrong = others.find(fits) || others[0];
    right.voice = wrong.voice = voice;
    return { right, both: shuffle([right, wrong]) };
  });
}
$('quiz').addEventListener('cancel', e => e.preventDefault()); // answer first
async function quiz() {
  const list = questions(between(2, 3));
  me.quizIn = nextQuiz();
  save();
  if (!list.length) return;
  let good = 0;
  Sound.jackpot();
  $('quiz').showModal();
  for (const [k, q] of list.entries()) {
    let pick = null, first = null, tooFar = false, finish;
    const s = words(q.right);
    $('qn').textContent = [list.length > 1 && `${k + 1} of ${list.length}`, q.right.again && 'One you missed'].filter(Boolean).join(' · ');
    $('qpic').replaceChildren(...pictures(q.right.v).map(image));
    $('qen').textContent = s.en + (/^You/.test(s.en) ? ` (${Grammar.FORMS[q.right.who].fr})` : '');
    $('verdict').textContent = '';
    $('choose').hidden = $('rule').hidden = false; $('choose').disabled = true; $('choose').textContent = 'Tap a sound first'; $('onward').hidden = true;
    const cards = q.both.map((l, i) => {
      const b = document.createElement('button');
      b.className = COLORS[i];
      b.innerHTML = SPEAKER + '<span></span>';
      b.setAttribute('aria-label', `Play the ${COLORS[i]} sound`);
      b.setAttribute('aria-pressed', false);
      let plays = 0;
      b.addEventListener('click', async () => {
        if (!$('choose').hidden) {
          first ||= l;
          pick = l;
          // The right sound came first, so it has to be chosen without hearing the other one
          if (first === q.right && l !== first) { tooFar = true; return finish() }
          cards.forEach(c => c.setAttribute('aria-pressed', c === b));
          $('choose').disabled = false;
          $('choose').textContent = `Choose ${COLORS[i]}`;
        }
        const mine = ++plays, sound = Sound.say(l); // starting one sound stops the other
        b.classList.add('lit');
        await sound;
        if (mine === plays) b.classList.remove('lit');
      });
      Sound.load(l).catch(() => {});
      return b;
    });
    $('two-sounds').replaceChildren(...cards);
    await new Promise(done => { finish = $('choose').onclick = done });
    Sound.hush();
    $('choose').hidden = $('rule').hidden = true;
    cards.forEach((c, i) => { // now the French can be read
      const l = q.both[i];
      c.setAttribute('aria-pressed', false);
      c.classList.add(l === q.right ? 'yes' : 'no');
      c.removeAttribute('aria-label');
      c.lastChild.textContent = words(l).text; c.lastChild.lang = 'fr';
    });
    const prize = PRIZES[between(0, PRIZES.length - 1)];
    const { v, tense, who } = q.right, lost = Math.min(LOSS, score());
    me.missed = me.missed.filter(([id]) => id !== v.id);
    if (pick === q.right) { good++; earn(prize); Sound.jackpot() } else { me.missed.push([v.id, tense, who]); earn(-lost); Sound.wrong() }
    let line = pick === q.right ? `Right! +${prize} coins.` : (tooFar ? `The first one was right: “${s.text}”.` : `It was “${s.text}”.`) + (lost ? ` You lost ${lost} coin${lost === 1 ? '' : 's'}.` : '');
    if (k === list.length - 1) {
      const passed = good === list.length;
      me.run = passed ? me.run + 1 : 0;
      if (passed) me.extra = 1;
      line += me.run > 5 ? ` ${me.run} quizzes in a row: 5 coins a tap, 10 for the fourth!` : passed ? ' Bonus: 1 extra coin for every tap.' : me.extra ? ' Your bonus is back to 1 extra coin a tap.' : '';
    }
    $('verdict').textContent = line;
    setTimeout(celebrate, 900); // after the jackpot
    save();
    $('onward').textContent = k < list.length - 1 ? 'Next question' : 'Continue';
    $('onward').hidden = false;
    $('onward').focus();
    await new Promise(done => { $('onward').onclick = done });
    Sound.hush();
  }
  $('quiz').close();
}

// On the final score: customize the game, let the app pick at random, or go on as it is
const label = () => [...me.learn === 'expressions' || me.learn === 'slang' ? [LEARN[me.learn]] : [], tag(), $('mode').querySelector(`[data-m=${me.mode}]`).textContent].join(' · ');
function play({ learn = me.learn, tense, who, mode }) {
  setLearn(learn);
  change('who', who);
  change('tense', tense);
  setMode(mode);
}
function randomGame() { // always different from the game now
  const any = list => list[between(0, list.length - 1)], before = label();
  do {
    const tense = any(Object.keys(Grammar.TENSES).filter(t => !without(me.learn, t))), who = any(Object.keys(Grammar.FORMS).filter(f => Grammar.form(tense, f) === f));
    play({ tense, who, mode: any([...$('mode').children]).dataset.m });
  } while (label() === before);
}
function whatNext(box) { // resolves with what to tell the person once they have picked
  return new Promise(done => {
    box.onclick = async e => {
      const what = e.target.closest('button')?.dataset.do;
      if (what === 'continue') done('');
      if (what === 'randomize') { randomGame(); done(`Random pick: ${label()}`) }
      if (what === 'customize' && await customize()) done(`Your pick: ${label()}`);
    };
  });
}
function customize() { // resolves with false if the box is closed without playing
  const want = { learn: me.learn, tense: me.tense, who: Grammar.form(me.tense, me.who), mode: me.mode }, picks = [...$('custom').querySelectorAll('.pick')];
  const show = () => {
    if (without(want.learn, want.tense)) want.tense = 'past';
    want.who = Grammar.form(want.tense, want.who);
    for (const p of picks) for (const b of p.children) {
      const v = b.dataset.k || b.dataset.m;
      const key = p.dataset.key, mix = want.learn === 'mix';
      b.setAttribute('aria-pressed', mix && key === 'who' ? v === 'je' : !(mix && key === 'tense') && v === want[key]);
      b.disabled = mix ? key === 'tense' || key === 'who' && v !== 'je' : key === 'tense' ? without(want.learn, v) : key === 'who' && Grammar.form(want.tense, v) !== v;
    }
    $('cabout').textContent = about(want.learn);
    $('cnote').textContent = want.learn !== 'mix' && want.tense === 'command' ? 'Commands exist only for you, we and you all.' : '';
  };
  for (const p of picks) {
    p.replaceChildren(...[...$(p.dataset.key).children].map(b => b.cloneNode(true)));
    p.onclick = e => { const b = e.target.closest('button'); if (b) { want[p.dataset.key] = b.dataset.k || b.dataset.m; show() } };
  }
  show();
  $('custom').showModal();
  $('custom').scrollTop = 0;
  return new Promise(done => {
    let use = false;
    $('use').onclick = () => { use = true; play(want); $('custom').close() };
    $('custom').onclose = () => done(use);
  });
}

// ---- A tap ----
function heard(l) {
  const { v, i, tense, who, voice } = last = l;
  const aside = tense.startsWith('ask') || tense.startsWith('answer') && /^(Oui|Non|Moi)/.test(words(l).text); // not a sentence for the story
  me.seen[v.id] = me.webs;
  const s = me.story, end = s[s.length - 1];
  if (!v.help && !aside && !(me.learn === 'expressions' && !v.expr) && (!end || end.join() !== [v.id, i, tense, who, voice].join())) s.push([v.id, i, tense, who, voice]);
  if (s.length > 300) s.shift();
  Sound.readySlow(l);
  save();
  look();
}
let speaking = null; // "Say it yourself": the bubble that is waiting for the person to speak
async function tap(n, repeat = false) { // repeat: the small bubble that says the last sentence again
  Sound.wake();
  if (speaking) { const s = speaking; s.go(); if (s.n === n) return } // tapped again: play it now
  if (busy || n.role === 'gone') return;
  if (n.saying && !repeat && n.role === 'kid') { // tapped again before the words changed: on to the next sentence at once
    if (performance.now() - n.tapped < DOUBLE) return; // one finger that bounced
    n.saying = n.say = null;
    n.heard = false;
    n.show += n.next;
    n.el.children[1].classList.remove('fade');
  }
  n.tapped = performance.now();
  const mine = ++turn;
  if (me.day?.ready || me.ended) { // the first tap starts the next timed day, in the same web
    if (me.day) me.day.ready = false;
    Object.assign(me, { story: [], picked: [], ended: 0 });
  }
  const old = repeat && !(n.role === 'kid' && !n.saying && answers(n)) ? previous(n) : null, i0 = old ?? showing(n), l = now(n.v, i0); // what the bubble says is what it shows
  pay(n);
  if (n.role !== 'kid') { // the middle, or a verb from earlier today
    Sound.pop();
    pluck(n, 14);
    n.vs += 2;
    heard(l);
    tip('');
    if (n.role === 'old') goBack(n);
    else if (me.mode === 'read') { // the English while the French is spoken
      draw(n, true);
      return Sound.say(l).then(() => { if (mine === turn && n.role === 'mid') draw(n) });
    }
    return Sound.say(l);
  }
  if (!n.saying) n.next = old === null; // a repeat doesn't move on to the next sentence
  const saying = n.saying = {};
  n.say = i0;
  n.taps++;
  n.heard = old !== null;
  Object.assign(me.four[n.slot], n.taps === TAPS ? { taps: 0, show: 0 } : { taps: n.taps, show: n.show + n.next });
  Sound.pop(1 + n.taps * .08);
  pluck(n, 34);
  n.vs += 3;
  draw(n);
  const i = n.taps;
  busy = i === TAPS;
  tip('');
  if (me.mode === 'speak' && old === null) {
    Sound.hush();
    tip('Say in French: ' + prompt(l));
    await new Promise(done => {
      const timer = setTimeout(() => speaking?.go(), SPEAK_SECONDS * 1000);
      n.el.insertAdjacentHTML('beforeend', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100"/></svg>');
      const ring = n.el.lastChild;
      ring.firstChild.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: SPEAK_SECONDS * 1000, fill: 'forwards' });
      speaking = { n, go() { clearTimeout(timer); ring.remove(); speaking = null; done() } };
    });
  }
  heard(l);
  const meaning = me.mode === 'sound' && i === TAPS; // "Sound only": the fourth tap shows the English
  const reading = me.mode === 'read'; // "Read mode": the English while the French is spoken
  if (meaning || reading) draw(n, true);
  // If another bubble was tapped meanwhile, that one speaks
  if (mine === turn) await Sound.say(l);
  if (n.saying !== saying) return; // tapped again meanwhile: that tap goes on from here
  n.heard = true;
  if (meaning) await pause(MEANING);
  else if (n.role === 'kid' && !reading) draw(n);
  if (i === TAPS) { tip(''); n.saying = null; await grow(n); busy = false }
  else {
    // The words stay a moment, fade, and the next sentence takes their place
    if (mine === turn) await pause(me.mode !== 'listen' && me.mode !== 'speak' ? 450 : 1500);
    if (n.saying !== saying) return;
    const words = n.el.children[1].classList, same = me.mode !== 'read' && (asking() ? i < TAPS - 1 : me.kids) || me.mode === 'sound'; // nothing to fade
    if (!same) { words.add('fade'); await pause(still.matches ? 0 : FADE) }
    if (n.saying !== saying) return;
    words.remove('fade');
    n.saying = null;
    n.heard = false;
    n.say = null;
    n.show += n.next;
    if (n.role === 'kid') draw(n, !!n.el.dataset.eng);
    if (n.el.isConnected) Sound.load(now(n.v, showing(n)))?.catch(() => {});
  }
  if (mine === turn && cheerDue) { celebrate(); if (me.quizIn <= 0) await pause(1800) } // the quiz waits for the cheer
  if (mine === turn && me.quizIn <= 0 && !anyOpen()) quiz();
}
// A short press is a tap. A long press shows the English until the finger lifts.
function listen(n) {
  let timer, edit, held = false;
  const lift = () => { clearTimeout(timer); clearTimeout(edit); if (n.el.dataset.eng) { delete n.el.dataset.eng; draw(n) } };
  n.el.addEventListener('pointerdown', e => {
    held = false;
    if (e.button || n.role === 'gone') return;
    edit = setTimeout(() => { held = true; lift(); askEdit(n) }, EDIT_HOLD);
    if (n.role !== 'kid') timer = setTimeout(() => { held = true; if (n.role === 'old') return tip(words(now(n.v, 0)).en); n.el.dataset.eng = 1; draw(n, true) }, HOLD);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) n.el.addEventListener(e, lift);
  n.el.addEventListener('contextmenu', e => e.preventDefault());
  n.el.addEventListener('click', () => { if (!held) tap(n); held = false });
  n.el.addEventListener('keydown', e => { if (e.key === 'e') draw(n, true); if (e.key === 'm') askEdit(n) });
  n.el.addEventListener('keyup', e => { if (e.key === 'e') draw(n) });
}

// Two small bubbles on each outer bubble: hold the left one for the English, tap the right one to hear the last sentence again
function helpers(n) {
  const make = (kind, label, inside) => {
    const s = document.createElement('button');
    s.className = 'small ' + kind;
    s.type = 'button';
    s.dataset.t = n.v.topic;
    s.setAttribute('aria-label', label);
    s.innerHTML = inside;
    s.addEventListener('contextmenu', e => e.preventDefault());
    web.append(s);
    n.small.push(s);
    return s;
  };
  const eng = make('eng', 'Hold for English', 'EN');
  const rep = make('rep', 'Say it again', '<svg viewBox="0 0 24 24"><path d="M4.5 11a7.6 7.6 0 0 1 13-4.4L20 9M20 4v5h-5M19.5 13a7.6 7.6 0 0 1-13 4.4L4 15M4 20v-5h5"/></svg>');
  let since = 0, timer;
  const show = () => { clearTimeout(timer); since = performance.now(); n.el.dataset.eng = 1; draw(n, true) };
  const hide = () => { clearTimeout(timer); if (n.el.dataset.eng) { delete n.el.dataset.eng; if (n.role === 'kid') draw(n) } };
  const lift = () => { if (since) timer = setTimeout(hide, performance.now() - since < HOLD ? GLANCE : 0); since = 0 }; // a quick tap shows it for a moment too
  eng.addEventListener('pointerdown', e => { if (e.button || n.role !== 'kid') return; eng.setPointerCapture(e.pointerId); show() });
  for (const e of ['pointerup', 'pointercancel']) eng.addEventListener(e, lift);
  eng.addEventListener('click', e => { if (!e.detail) { show(); lift() } }); // from a keyboard
  rep.addEventListener('click', () => { if (n.role === 'kid') tap(n, true) });
}

// Back along the path: an earlier verb takes the middle again, with the four bubbles it had
async function goBack(n) {
  busy = true;
  const k = me.trail.length - 1 - n.slot, step = me.trail[k], back = n.slot + 1;
  me.trail = me.trail.slice(0, k);
  me.now = step.id;
  me.midPaid = true;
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
for (const [k, name] of Object.entries(LEARN)) $('learn').insertAdjacentHTML('beforeend', `<button data-k="${k}">${name}</button>`);
for (const [k, f] of Object.entries(Grammar.FORMS)) $('who').insertAdjacentHTML('beforeend', `<button data-k="${k}">${f.name}<small lang="fr">${f.fr}</small></button>`);
$('colors').innerHTML = Object.entries(TOPICS).map(([k, name]) => `<li data-t="${k}"><i></i>${name}</li>`).join('');
const quiet = () => { speaking?.go(); turn++; Sound.hush() };
for (const id of ['open', 'tag']) $(id).addEventListener('click', () => { if (!busy) { quiet(); tip(''); $('rest').open = false; $('menu').showModal(); $('menu').scrollTop = 0 } });
function change(key, value) {
  if (value === undefined || me[key] === value) return;
  me[key] = value;
  if (asking() && (key === 'who' || key === 'tense')) { // every form and tense has its own questions
    me.reply = null;
    me.four = me.four.map(o => ({ id: o.id, taps: 0 }));
    restart();
  } else if (me.learn === 'expressions' && me.four.some(o => me.tense === 'command' && byId[o.id].calm)) {
    if (sayings(me.now).length < 4) me.now = nextVerb();
    me.trail = [];
    me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
    restart();
  } else if (me.tense === 'command' && me.four.some(o => NO_COMMAND.includes(o.id))) {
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
$('kids').addEventListener('change', e => { change('kids', e.target.checked) });
$('text').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  me.text = +b.dataset.k;
  look();
  measure();
  save();
});
$('mode').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) setMode(b.dataset.m);
});
function setMode(mode) {
  speaking?.go();
  me.mode = mode;
  tip({ tap: 'Tap a bubble 4 times to open a new web', listen: 'The French shows after you hear it', speak: 'Tap a bubble, then say it out loud', sound: 'Tap to listen. The 4th tap shows the English', read: 'Read the French, then tap to hear it and see the English' }[me.mode]);
  nodes.forEach(n => draw(n));
  look();
  save();
}
$('slow').addEventListener('click', () => { if (last && !busy) { speaking?.go(); turn++; Sound.slow(last) } });
$('learning').addEventListener('click', () => $('open').click());
$('learn').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (k && !busy) setLearn(k) });
$('questions').addEventListener('click', () => {
  if (busy) return;
  quiet();
  const on = !asking();
  if (me.learn === 'slang') setLearn('verbs');
  Object.assign(me, { ask: on, reply: null, trail: [], midPaid: false });
  me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  last = null;
  restart();
  save();
  tip(on ? 'Questions on: hear one question 3 times, then its answer' : 'Questions off');
});
function setLearn(kind) { // a new web: what was tapped stays in the story of the day
  if (me.learn === kind) return;
  quiet();
  const stay = byId[me.now] && kindOf(byId[me.now]) !== 'expressions' && !byId[me.now].help && ['verbs', 'slang'].includes(kind);
  me.learn = kind;
  if (without(kind, me.tense)) me.tense = 'past';
  if (kind === 'slang') me.ask = false;
  me.reply = null;
  if (!stay || !['verbs', 'slang'].includes(kind)) me.now = startOf(kind);
  Object.assign(me, { trail: [], midPaid: false, four: pickFour(me.now).map(id => ({ id, taps: 0 })) });
  last = null;
  restart();
  save();
  tip(kind === 'expressions' ? 'The verb stays in the middle. Tap its expressions' : kind === 'mix' ? 'The helper verb stays in the middle' : kind === 'slang' ? 'Slang: how friends really say it' : 'Tap a bubble 4 times to open a new web');
}
let telling = 0;
const HOW = {
  speak: `Tap Play. You have ${SPEAK_SECONDS} seconds to say each sentence in French.`,
  pays: 'Tap Play, then pick the right picture to add coins to your score',
  practice: 'Practice now. Your story adds coins to your score when your timed day ends.',
  replay: 'Tap Play to hear this day again. Replays win no coins.' };
let kind = 'practice';
let wonNow = 0; // coins won since Play was tapped
function hushStory() {
  telling++;
  Sound.hush();
  playing = null;
  $('play').textContent = 'Play my day';
  $('lines').querySelector('.now')?.classList.remove('now');
  $('stage').replaceChildren();
  $('stage').dataset.say = HOW[me.saySelf ? 'speak' : kind];
  progress(0);
}
// The story's status bar, in seconds. Each line is three pictures popping up, a linking word, a sentence,
// time to pick the right picture, a look at the answer and a short rest.
const POP_IN = .35, PICK = 2, REVEAL = .9, REST = .3;
const AFTER = PICK + REVEAL - SPEAK_SECONDS; // so that a story lasts as long with "Say it yourself" as with the pictures
let playing = null; // { k, at }: the line that plays now, and when it began
const lengthOf = ({ l, link }) => POP_IN + (me.saySelf ? SPEAK_SECONDS + AFTER : PICK + REVEAL) + REST + (link && Sound.recorded(l) ? Sound.seconds({ link, voice: l.voice }) : 0) + Sound.seconds({ ...l, before: link?.fr });
const lengthTo = k => tale.slice(0, k).reduce((sum, t) => sum + lengthOf(t), 0);
function progress(seconds) {
  const all = lengthTo(tale.length), clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  $('bar').firstChild.style.transform = `scaleX(${all ? Math.min(1, seconds / all) : 0})`;
  $('bar').setAttribute('aria-valuenow', all ? Math.round(seconds / all * 100) : 0);
  $('sofar').textContent = clock(all && seconds >= all ? Math.ceil(all) : seconds);
  $('whole').textContent = clock(Math.ceil(all));
}
function follow() { // moves the bar while a line plays
  if (!playing) return;
  progress(lengthTo(playing.k) + Math.min((performance.now() - playing.at) / 1000, lengthOf(tale[playing.k])));
  requestAnimationFrame(follow);
}
// The story: each verb once, where it first came up, in one random sentence of those heard, with a linking word in front.
// It lasts a minute at most. The first three and the last three verbs are always in it, with as many of the others as fit.
const LIMIT = 58, ENDS = 3; // seconds, with a little room for loading
let tale = [], links = [];
function tell() {
  const byVerb = new Map();
  for (const s of me.story) byVerb.set(s[0], [...byVerb.get(s[0]) || [], s]);
  const middle = links.filter(l => l.place === 'middle'), last = links.find(l => l.place === 'last');
  const longest = [...middle].sort((a, b) => Sound.seconds({ link: b, voice: VOICES[0] }) - Sound.seconds({ link: a, voice: VOICES[0] }))[0];
  const seconds = l => lengthOf({ l, link: longest }), sum = list => list.reduce((all, l) => all + seconds(l), 0);
  const all = [...byVerb.values()].map(g => g.map(told)), pick = g => g[between(0, g.length - 1)];
  const chosen = all.map(pick), sure = k => k < ENDS || k >= all.length - ENDS;
  if (sum(chosen.filter((_, k) => sure(k))) > LIMIT) all.forEach((g, k) => { chosen[k] = [...g].sort((a, b) => seconds(a) - seconds(b))[0] });
  const keep = new Set([...chosen.keys()].filter(sure));
  for (const k of shuffle([...chosen.keys()].filter(k => !sure(k)))) if (sum([...keep, k].map(i => chosen[i])) <= LIMIT) keep.add(k);
  let deck = [];
  return chosen.filter((_, k) => keep.has(k)).map((l, k, list) => {
    if (!deck.length) deck = shuffle(middle);
    return { l, link: !k ? links.find(l => l.place === 'first') : k === list.length - 1 && k > 1 ? last : deck.pop() };
  });
}
// Every finished day keeps its story: { at, min, coins, lines: [[verb, sentence, tense, form, linking word, voice]] }
const STORIES = KEY + '-stories';
function stories() { try { return JSON.parse(localStorage.getItem(STORIES)) || [] } catch (e) { return [] } }
function keepStory(min, coins) {
  if (!me.story.length) return;
  const at = Date.now(), lines = tell().map(({ l, link }) => [l.v.id, l.i, l.tense, l.who, link?.fr, l.voice]);
  try { localStorage.setItem(STORIES, JSON.stringify([...stories(), { at, min, coins, lines }])); me.ended = at } catch (e) {}
}
const unpack = s => s.lines.filter(([id]) => byId[id]).map(([id, i, tense, who, fr, voice]) => ({ l: told([id, i, tense, who, voice]), link: links.find(l => l.fr === fr) }));
// Older stories were said by other voices, or only kept if it was the woman's voice
const told = ([id, i, tense, who, voice]) => spoken({ v: byId[id], i, tense, who, voice: OLD_VOICES[voice] || voice });
const OLD_VOICES = { true: 'lea', siwis: 'lea', jessica: 'lea', false: 'tom', nico: 'tom', pierre: 'tom' };
// What the story wins counts for the day that just ended: its score, the high score, the leaderboard and Previous stories
function addToRound(coins) {
  const r = me.round;
  if (!r || r.at !== me.ended) return;
  r.coins += coins;
  me.high[r.min] = Math.max(me.high[r.min] || 0, r.coins);
  me.lastTime[r.min] = r.coins;
  rank(r);
  try { localStorage.setItem(STORIES, JSON.stringify(stories().map(s => s.at === r.at ? { ...s, coins: r.coins } : s))) } catch (e) {}
}
function rank({ at, min, on, coins }) {
  me.best = [...me.best.filter(b => !b.at || b.at !== at), ...(coins ? [{ at, min, on, coins }] : [])].sort((a, b) => b.coins - a.coins).slice(0, TOP);
}
async function line(k) {
  const row = $('lines').children[k].firstChild, t = telling, idle = !playing;
  $('lines').querySelector('.now')?.classList.remove('now');
  row.classList.add('now');
  row.scrollIntoView({ block: 'nearest' });
  const { l, link, three } = tale[k], pays = kind === 'pays' && !me.picked.includes(l.v.id);
  playing = { k, at: performance.now() };
  if (idle) follow();
  if (me.saySelf) return sayLine(k);
  let answered = false, settle;
  const settled = new Promise(done => { settle = done });
  const cards = three.map(v => {
    const b = document.createElement('button');
    b.append(...pictures(v).map(image));
    b.setAttribute('aria-label', `Picture: ${pictures(v).join(' and ').replaceAll('-', ' ')}`);
    b.addEventListener('click', () => answer(v));
    return b;
  });
  function answer(v) { // one pick for each sentence. Without a pick, v is empty
    if (answered) return;
    answered = true;
    const right = v === l.v, prize = right && pays ? between(...STORY_PRIZE) : 0;
    if (pays) me.picked.push(l.v.id);
    cards.forEach((c, i) => {
      c.classList.add(three[i] === l.v ? 'yes' : three[i] === v ? 'no' : 'dim');
      if (three[i] === l.v && prize) c.dataset.won = '+' + prize;
    });
    if (prize) { bank(prize); addToRound(prize); wonNow += prize; Sound.coin() }
    showScore();
    save();
    settle();
  }
  $('stage').replaceChildren(...cards);
  Sound.appear();
  await pause(POP_IN * 1000);
  if (t !== telling) return;
  if (link && Sound.recorded(l)) await Sound.say({ link, voice: l.voice });
  if (t !== telling) return;
  await Sound.say({ ...l, before: link?.fr });
  if (t !== telling) return;
  await Promise.race([settled, pause(PICK * 1000)]);
  if (t !== telling) return;
  answer();
  await pause(REVEAL * 1000);
}
// "Say it yourself": the picture and the English, time to speak, and then the sentence. It wins no coins.
async function sayLine(k) {
  const { l, link } = tale[k], t = telling, pics = document.createElement('span'), text = document.createElement('b'), fuse = document.createElement('i');
  pics.append(...pictures(l.v).map(image));
  text.textContent = prompt(l);
  $('stage').replaceChildren(pics, text, fuse);
  Sound.appear();
  fuse.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: SPEAK_SECONDS * 1000, delay: POP_IN * 1000, fill: 'both' });
  await pause((POP_IN + SPEAK_SECONDS) * 1000);
  if (t !== telling) return;
  showLine(k, true);
  if (link && Sound.recorded(l)) await Sound.say({ link, voice: l.voice });
  if (t !== telling) return;
  await Sound.say({ ...l, before: link?.fr });
  if (t !== telling) return;
  await pause(AFTER * 1000);
}
function showLine(k, french) { // the French stays hidden until it is heard
  const { l, link } = tale[k], span = $('lines').children[k].querySelector('span'), em = document.createElement('em'), { text } = words(l);
  if (!french) return span.replaceChildren('•••');
  if (link) em.textContent = link.fr + ', ';
  span.replaceChildren(em, (link ? text[0].toLowerCase() + text.slice(1) : text) + '.');
}
const showLines = () => tale.forEach((_, k) => showLine(k, !me.saySelf));
$('aloud').addEventListener('change', e => { me.saySelf = e.target.checked; save(); hushStory(); showLines() });
// The right verb and two whose pictures cannot be mistaken for it
function threeOf(v) {
  const mine = pictures(v), used = new Set(mine), out = [v];
  for (const o of shuffle(verbs)) {
    if (out.length === 3) break;
    if (out.some(p => p.topic === o.topic || p.next.includes(o.id) || o.next.includes(p.id)) || pictures(o).some(p => used.has(p))) continue;
    out.push(o);
    pictures(o).forEach(p => used.add(p));
  }
  out.flatMap(pictures).forEach(image); // so that they are ready to pop up
  return shuffle(out);
}
const when = at => new Date(at).toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
$('tell').addEventListener('click', () => {
  if (busy) return;
  const done = me.ended && stories().find(s => s.at === me.ended);
  kind = done ? 'pays' : 'practice';
  openStory('My day story', done ? unpack(done) : tell());
});
$('before').addEventListener('click', () => {
  const list = stories().reverse();
  $('kept').replaceChildren(...list.map((s, k) => {
    const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('b'), c = document.createElement('span');
    a.textContent = when(s.at);
    c.textContent = `${inMinutes(s.min)}, ${s.coins.toLocaleString('en')} coin${s.coins === 1 ? '' : 's'}`;
    b.append(a, c);
    b.addEventListener('click', () => { $('past').close(); replay(list.length - 1 - k) });
    li.append(b);
    return li;
  }));
  $('none').hidden = list.length > 0;
  $('menu').close();
  $('past').showModal();
});
// ---- The list of all verbs: a star for the ones to practice more, an X for the ones to leave out ----
let shown = 'verbs', changed = false;
const infinitive = v => words({ v, i: v.expr ? 0 : -1, tense: 'future', who: 'je', voice: VOICES[0] }).en.replace(/^I will /, 'to ').replace(/\bmyself\b/, 'yourself').replace(/\bmy\b/, 'your').replace(/\bPaul\b/, 'someone');
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const commands = v => !(v.calm || NO_COMMAND.includes(v.id));
function enough() { // to fill every web, also with commands and with Mix
  const ten = [...new Set(exprs.map(v => v.expr))].filter(id => exprs.filter(v => v.expr === id && isOn(v) && commands(v)).length >= 4);
  return ['verbs', 'slang'].every(k => allOf(k).filter(v => isOn(v) && commands(v)).length >= 10) && (ten.length >= 2 || !exprs.length) && Grammar.helpers.filter(h => around(h.id).length >= 4).length >= 10;
}
function row(v) {
  const li = document.createElement('li'), t = document.createElement('span'), fr = document.createElement('b'), en = document.createElement('small');
  fr.textContent = v.v; fr.lang = 'fr';
  en.textContent = infinitive(v);
  t.append(fr, en);
  const button = (text, name, on, act) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', on);
    b.addEventListener('click', act);
    return b;
  };
  const again = () => { changed = true; save(); const l = row(v); li.replaceWith(l); return l };
  const mark = button(starred(v) ? '★' : '☆', `Star ${v.v}`, starred(v), () => {
    if (!star(v)) return $('vnote').textContent = `You have ${STARS} stars already. Take one off first.`;
    again().querySelector('button').focus();
    tally();
  });
  const cross = button('✕', `Turn off ${v.v}`, me.off.includes(v.id), () => {
    const was = [me.off, me.stars];
    if (me.off.includes(v.id)) me.off = me.off.filter(i => i !== v.id);
    else { me.off = [...me.off, v.id]; me.stars = me.stars.filter(i => i !== v.id) }
    if (!enough()) { [me.off, me.stars] = was; return $('vnote').textContent = 'The app needs this one to fill the web. Turn another one back on first.' }
    again().lastChild.focus();
    tally();
  });
  mark.className = 'star'; cross.className = 'cross';
  li.className = me.off.includes(v.id) ? 'off' : '';
  li.append(image(v.pic[0]), t, mark, cross);
  return li;
}
function tally() {
  $('vnote').textContent = `${me.stars.length} of ${STARS} stars · ${me.off.length} turned off`;
  $('allon').disabled = !me.off.length;
  $('nostars').disabled = !me.stars.length;
}
function listVerbs() {
  const q = plain($('find').value.trim()), everything = [...verbs, ...exprs];
  const list = (q ? everything : shown === 'stars' ? everything.filter(starred) : shown === 'off' ? everything.filter(v => me.off.includes(v.id)) : allOf(shown))
    .filter(v => !q || plain(v.v).includes(q) || infinitive(v).toLowerCase().includes(q)).sort((a, b) => plain(a.v.replace(/^(se |s')/, '')).localeCompare(plain(b.v.replace(/^(se |s')/, ''))));
  for (const b of $('kinds').children) b.setAttribute('aria-pressed', !q && b.dataset.k === shown);
  $('vrows').replaceChildren(...list.map(row));
  $('vrows').scrollTop = 0;
  $('norows').hidden = list.length > 0;
  $('norows').textContent = q ? 'No verb found.' : shown === 'stars' ? 'Tap ☆ next to a verb to see it more often.' : 'Tap ✕ next to a verb to leave it out.';
  tally();
}
for (const [k, name] of [...Object.entries(LEARN).filter(([k]) => k !== 'mix'), ['stars', '★ Starred'], ['off', '✕ Off']]) $('kinds').insertAdjacentHTML('beforeend', `<button data-k="${k}">${name}</button>`);
$('kinds').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (k) { shown = k; $('find').value = ''; listVerbs() } });
$('find').addEventListener('input', listVerbs);
$('allon').addEventListener('click', () => { me.off = []; changed = true; save(); listVerbs() });
$('nostars').addEventListener('click', () => { me.stars = []; changed = true; save(); listVerbs() });
$('mylist').addEventListener('click', () => {
  if (busy) return;
  quiet();
  shown = me.learn === 'mix' ? 'verbs' : me.learn;
  $('find').value = '';
  changed = false;
  $('menu').close();
  $('verbs').showModal();
  listVerbs();
});
$('verbs').addEventListener('close', () => { if (changed) sweep() });
function sweep() { // takes the verbs that were turned off out of this web and the ones before it
  const gone = id => !isOn(byId[id]);
  const swap = (id, four) => { const fresh = pickFour(id).filter(i => !four.some(o => o.id === i)); return four.map(o => gone(o.id) ? { id: fresh.pop() || pickFour(id)[0], taps: 0 } : o) };
  const middle = byId[me.now].help ? around(me.now).length < 4 : gone(me.now) || me.learn === 'expressions' && sayings(me.now).length < 4;
  const kept = me.trail.length;
  me.trail = me.trail.filter(t => !gone(t.id) && !t.four?.some(o => gone(o.id)));
  if (middle) {
    me.now = me.learn === 'mix' ? nextHelper() : me.learn === 'expressions' ? nextVerb() : me.four.find(o => !gone(o.id))?.id || startOf(me.learn);
    me.midPaid = false;
    me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  } else if (me.four.some(o => gone(o.id))) {
    me.four = swap(me.now, me.four);
    if (new Set(me.four.map(o => o.id)).size < 4) me.four = pickFour(me.now).map(id => ({ id, taps: 0 }));
  } else if (me.trail.length === kept) return;
  last = null;
  restart();
  save();
}
// A previous story, by its place in the list, the oldest first. It repeats by itself until "Stop", also after Older and Newer.
let shelf = 0;
function replay(k) {
  const list = stories(), s = list[k];
  if (!s) return;
  shelf = k;
  kind = 'replay';
  openStory(when(s.at), unpack(s));
  $('older').disabled = !k;
  $('newer').disabled = k === list.length - 1;
  $('which').textContent = `Story ${k + 1} of ${list.length}. It repeats by itself until you tap Stop.`;
}
for (const [id, step] of [['older', -1], ['newer', 1]]) $(id).addEventListener('click', () => {
  const on = $('play').textContent === 'Stop';
  replay(shelf + step);
  if (on) $('play').click();
});
function openStory(title, lines) {
  speaking?.go();
  turn++;
  Sound.hush();
  $('st').textContent = title;
  $('story').classList.toggle('replay', kind === 'replay');
  tale = lines.map(t => ({ ...t, three: threeOf(t.l.v) }));
  $('lines').replaceChildren(...tale.map((_, k) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.append(document.createElement('span'));
    b.addEventListener('click', async () => { hushStory(); const t = telling; await line(k); if (t === telling) hushStory() });
    li.append(b);
    return li;
  }));
  $('aloud').checked = me.saySelf;
  showLines();
  hushStory();
  if (!$('story').open) $('story').showModal();
  $('lines').scrollTop = 0;
}
$('play').addEventListener('click', async () => {
  const on = $('play').textContent !== 'Play my day';
  hushStory();
  if (on) return;
  const t = telling;
  showLines();
  wonNow = 0;
  $('play').textContent = 'Stop';
  do {
    for (let k = 0; k < tale.length; k++) { await line(k); if (t !== telling) return; for (const c of $('stage').children) c.classList.add('bye'); await pause(REST * 1000); if (t !== telling) return }
    if (kind === 'replay' && tale.length) { await pause(AGAIN); if (t !== telling) return; showLines() }
  } while (kind === 'replay' && tale.length);
  hushStory();
  if (kind === 'pays' && me.round?.at === me.ended) return finale(me.round);
  progress(lengthTo(tale.length)); // full until it is played again
});
// After the story of a finished day: its total in the middle of the screen, with music. "Continue" starts the next day at once.
let endMusic = null;
function finale(r) {
  const best = r.high && r.coins > r.high, first = !r.high && r.coins, total = $('sumup');
  $('story').close();
  $('gained').textContent = wonNow ? `${wonNow} coin${wonNow === 1 ? '' : 's'} from your story` : '';
  $('compare').textContent = best ? `New best! You beat ${r.high.toLocaleString('en')}` : first ? 'Your first score to beat' : r.high ? `Your best is ${me.high[r.min].toLocaleString('en')}` : '';
  total.classList.toggle('long', r.coins > 999);
  $('finale').showModal();
  $('onto').lastChild.focus();
  whatNext($('onto')).then(text => { $('finale').close(); newDay(me.length); if (text) tip(text) });
  endMusic = Sound.epic();
  if (best && !r.beaten) { r.beaten = true; save(); Sound.cheer(EPIC_HIT) }
  // The number climbs with the music and lands on the last chord
  const from = performance.now(), show = n => { total.textContent = n.toLocaleString('en') };
  total.setAttribute('aria-label', `${r.coins} points`);
  if (still.matches) return show(r.coins);
  show(0);
  (function climb() {
    if (!$('finale').open) return;
    const k = Math.min(1, (performance.now() - from) / EPIC_HIT / 1000);
    show(Math.round(r.coins * (1 - (1 - k) ** 2)));
    if (k < 1) return requestAnimationFrame(climb);
    total.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
  })();
}
$('finale').addEventListener('close', () => { endMusic?.(); endMusic = null });
for (const d of [$('story'), $('menu'), $('time'), $('edit'), $('done'), $('board'), $('past'), $('verbs'), $('custom')]) {
  d.querySelector('.x').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close() });
}
$('story').addEventListener('close', hushStory);
$('fresh').addEventListener('click', () => { $('story').close(); askTime() });
// Leaving a timed day before it ends starts the count of days in a row again
const leave = () => { if (running()) me.row = 0 };
function newDay(minutes) { // the verbs learned and the coins stay
  leave();
  $('time').close();
  Sound.wake();
  const now = startOf(me.learn);
  Object.assign(me, { now, midPaid: false, trail: [], picked: [], ended: 0, story: now === FIRST ? [[FIRST, 0, me.tense, me.who]] : [] });
  me.voices[now] = shuffle(VOICES)[0];
  if (me.story[0]) me.story[0][4] = me.voices[now];
  me.four = pickFour(now).map(id => ({ id, taps: 0 }));
  last = null;
  me.day = dayOf(minutes);
  save();
  restart();
  clock();
  tip('Tap a bubble 4 times. Hold EN for English');
}

// ---- The timer: the sun crosses the bar and the day ends when it reaches the moon ----
let ticked = performance.now();
function clock() {
  showScore();
  const d = me.day, on = d && d.left > 0, gone = d ? 1 - d.left / d.all : 0, s = d ? Math.ceil(d.left / 1000) : 0;
  $('track').style.setProperty('--p', gone * 100 + '%');
  $('track').style.setProperty('--t', still.matches ? 0 : s);
  $('left').textContent = on ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : 'Set time';
  $('clock').classList.toggle('last', !!on && s <= 30);
}
setInterval(() => { // stands still while a box is open or the page is hidden
  const t = performance.now(), passed = Math.min(t - ticked, 1000), d = me.day;
  ticked = t;
  if (!verbs || !running() || document.hidden || anyOpen()) return;
  if (d.left - passed > 0) d.left -= passed;
  else if (!busy && !speaking && Sound.free()) dayOver() // let the last sentence finish
  if (Math.floor(d.left / 5000) !== Math.floor((d.left + passed) / 5000)) save();
  clock();
}, 250);
function askTime() {
  const on = running();
  quiet();
  for (const b of $('long').children) {
    const high = me.high[b.dataset.min], small = document.createElement('small');
    small.textContent = high ? `Best ${high.toLocaleString('en')}` : 'No best yet';
    b.replaceChildren(inMinutes(+b.dataset.min), small);
  }
  $('streak').textContent = !me.row ? '' : on ? `You have finished ${me.row} in a row. Leaving this day early starts the count again.` : `You have finished ${me.row} in a row. Keep it going!`;
  $('time').showModal();
}
$('clock').addEventListener('click', () => { if (!busy) askTime() });
$('long').addEventListener('click', e => { const m = e.target.closest('button')?.dataset.min; if (m) newDay(+m) });
$('stay').addEventListener('click', () => { leave(); me.day = null; $('time').close(); clock(); save() });

// ---- The results: they show for a few seconds. The timer is set to the same length again and starts with the next tap ----
let closing;
function dayOver() {
  const d = me.day;
  quiet();
  me.length = Math.min(d.all / 60000, LONGEST);
  keepStory(d.all / 60000, d.coins);
  me.day = { ...dayOf(me.length), ready: true };
  clock();
  me.row++;
  me.bestRow = Math.max(me.bestRow, me.row);
  const m = d.all / 60000, high = me.high[m] || 0, before = me.lastTime[m], n = c => c.toLocaleString('en');
  me.high[m] = Math.max(high, d.coins);
  me.lastTime[m] = d.coins;
  me.played[m] = (me.played[m] || 0) + 1;
  showScore();
  me.round = { at: me.ended || Date.now(), min: m, on: today(), coins: d.coins, high, beaten: high > 0 && d.coins > high };
  rank(me.round);
  save();
  $('won').textContent = d.coins.toLocaleString('en');
  $('did').textContent = d.verbs.length;
  $('didw').textContent = d.verbs.length === 1 ? 'verb' : 'verbs';
  $('row').textContent = me.row;
  $('record').textContent = !high ? `${n(d.coins)} is your first score to beat` : d.coins > high ? `New best! You beat ${n(high)}` : d.coins === high ? `You matched your best of ${n(high)}` : `Your best is ${n(high)}`;
  $('totals').textContent = (before === undefined ? '' : `Last time: ${n(before)}. `) + `Total coins: ${n(me.coins)}\n${m} minute days played: ${me.played[m]}`;
  $('done').showModal();
  cheerDue = false;
  if (high && d.coins > high) Sound.cheer(); else Sound.jackpot();
  $('fuse').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: RESULTS_SECONDS * 1000, fill: 'forwards' });
  closing = setTimeout(() => $('done').close(), RESULTS_SECONDS * 1000);
}
$('done').addEventListener('close', () => { clearTimeout(closing); if (!anyOpen()) tip(`Tap a bubble to start the next ${inMinutes(me.length)}`) });
$('hear').addEventListener('click', () => { $('done').close(); $('tell').click(); $('play').click() });

// ---- The leaderboard: this browser's best timed days and best real days ----
function showBoard() {
  quiet();
  const name = k => { const [y, m, d] = k.split('-'); return k === today() ? 'Today' : new Date(y, m - 1, d).toLocaleDateString('en', { month: 'short', day: 'numeric' }) };
  const fill = (id, rows, none) => $(id).replaceChildren(...(rows.length ? rows : [[none]]).map(([label, coins, now]) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b');
    a.textContent = label;
    li.className = coins === undefined ? 'none' : now ? 'now' : '';
    if (coins !== undefined) b.textContent = coins.toLocaleString('en');
    li.append(a, b);
    return li;
  }));
  $('total').textContent = me.coins.toLocaleString('en');
  $('lengths').replaceChildren(...[...$('long').children].map(({ dataset: { min } }) => {
    const tr = document.createElement('tr');
    [inMinutes(+min), me.high[min], me.lastTime[min], me.played[min] || 0].forEach((c, i) => {
      const cell = document.createElement(i ? 'td' : 'th');
      cell.textContent = c === undefined ? '–' : c.toLocaleString('en');
      tr.append(cell);
    });
    return tr;
  }));
  fill('sessions', me.best.map(b => [`${inMinutes(b.min)}, ${name(b.on).replace('Today', 'today')}`, b.coins]), 'Finish a timed day to get on the board');
  fill('real', bestDays().filter(([, c]) => c).map(([k, c]) => [name(k), c, k === today()]), 'Tap a bubble to earn coins today');
  $('rows').textContent = `Sessions in a row: ${me.row}. Your best: ${me.bestRow}.`;
  $('board').showModal();
}
$('purse').addEventListener('click', () => { if (!busy) showBoard() });
$('trophy').addEventListener('click', () => { $('menu').close(); showBoard() });

// ---- Edit emoji ----
let editing, meanings = {}; // meanings: the emojis of the words in the sentences (words.json)
function askEdit(n) {
  quiet();
  editing = { v: n.v, i: showing(n) };
  $('et').textContent = words(now(n.v, editing.i)).text;
  $('two').hidden = false;
  $('four').replaceChildren();
  $('keep').hidden = !!n.v.help;
  kept();
  if (!$('edit').open) $('edit').showModal();
}
function kept(full) { // Save: the same stars as in My verbs
  const on = starred(editing.v);
  $('keep').textContent = on ? '★ Saved. Tap to remove' : '☆ Save to favorites';
  $('keep').setAttribute('aria-pressed', on);
  $('knote').textContent = full ? `You have ${STARS} favorites already. Remove one first.` : on ? 'You will see it more often.' : '';
}
function star(v) { // false: there is no room for another one
  if (!starred(v) && me.stars.length >= STARS) return false;
  me.stars = starred(v) ? me.stars.filter(i => i !== v.id) : [...me.stars, v.id];
  me.off = me.off.filter(i => i !== v.id || !starred(v));
  save();
  return true;
}
$('keep').addEventListener('click', () => { const ok = star(editing.v); if (ok) Sound.pop(); kept(!ok) });
// From the menu: first pick one of the bubbles
$('emoji').addEventListener('click', () => {
  $('menu').close();
  $('et').textContent = 'Which one?';
  $('two').hidden = true;
  $('knote').textContent = '';
  $('four').replaceChildren(...nodes.filter(n => n.role === 'mid' || n.role === 'kid').map(n => {
    const b = document.createElement('button'), s = document.createElement('span');
    b.className = 'which';
    s.textContent = words(now(n.v, n.v.help ? 0 : showing(n))).text;
    s.lang = 'fr';
    b.append(image(pictures(n.v)[0]), s);
    b.addEventListener('click', () => askEdit(n));
    return b;
  }));
  $('edit').showModal();
});
// Four emojis for the words after the verb, taken in turns from each word. Short sentences borrow from the verb's others.
function wordPics(v, i, not) {
  const out = [], add = p => { if (p && out.length < 4 && !out.includes(p) && !not.includes(p)) out.push(p) };
  const from = text => {
    const lists = (text.toLowerCase().match(/[\p{L}-]+/gu) || []).map(w => meanings[w]).filter(Boolean);
    for (let k = 0; k < 5; k++) for (const l of lists) add(l[k]);
  };
  from(words(now(v, i)).rest);
  for (let k = 1; k < 5; k++) from(v.rest[k]);
  v.pics.forEach(add);
  return out;
}
$('swap').addEventListener('click', () => {
  const { v, i } = editing, mine = me.pics[v.id], s = words(now(v, i));
  // Four that fit the verb. After a change, the first emoji is offered again in place of the chosen one.
  const four = v.pics.slice(0, 4);
  if (mine) four[four.includes(mine) ? four.indexOf(mine) : 3] = v.pic[0];
  const pick = p => {
    const b = document.createElement('button');
    b.append(image(p));
    b.setAttribute('aria-label', p.replaceAll('-', ' '));
    b.addEventListener('click', () => {
      if (p === v.pic[0]) delete me.pics[v.id]; else me.pics[v.id] = p;
      for (const n of nodes) if (n.v === v) n.el.firstChild.replaceChildren(...pictures(v).map(image));
      Sound.pop();
      save();
      $('edit').close();
    });
    return b;
  };
  const title = (text, red) => { const h = document.createElement('h3'); h.textContent = text; h.className = red ? 'red' : ''; h.lang = 'fr'; return h };
  $('knote').textContent = '';
  $('et').textContent = 'Pick an emoji';
  $('four').replaceChildren(title(s.start || v.v, true), ...four.map(pick), title(!s.start ? s.text : s.rest || v.rest.find((r, k) => k && r)), ...wordPics(v, i, [...four, mine]).map(pick));
  $('swap').parentElement.hidden = true;
});

// ---- How to play: six slides, shown on the first visit and from the menu ----
const SEEN = 'my-day-intro';
let askAfter = false; // the page asks how long the day is once the slides are closed
function howToPlay(card = false) { // the first visit starts with a small card, which grows when it is used
  const f = document.createElement('iframe');
  f.src = 'intro.html?v=48' + (card ? '#card' : '');
  $('intro').classList.toggle('full', !card);
  f.title = 'How to play';
  f.addEventListener('load', () => f.contentWindow?.focus());
  $('intro').replaceChildren(f);
  $('intro').showModal();
}
addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (e.data === 'intro grow') $('intro').classList.add('full');
  if (e.data === 'intro done') $('intro').close();
});
$('intro').addEventListener('close', () => {
  $('intro').replaceChildren();
  try { localStorage.setItem(SEEN, 1) } catch (e) {}
  if (askAfter) { askAfter = false; askTime() }
});
$('how').addEventListener('click', () => { $('menu').close(); quiet(); howToPlay() });
try { if (!localStorage.getItem(SEEN)) howToPlay(true) } catch (e) {}

Promise.all(['verbs', 'links', 'times', 'expressions', 'questions', 'words'].map(f => fetch(f + '.json?v=48').then(r => r.json()))).then(([list, linking, times, sayings, asks, icons]) => {
  meanings = icons;
  links = linking.map((l, k) => ({ ...l, k }));
  Sound.setTimes(times);
  verbs = list;
  exprs = sayings;
  byId = Object.fromEntries([...verbs, ...exprs, ...Grammar.helpers].map(v => [v.id, v]));
  for (const id in asks) byId[id].ask = asks[id];
  let old = {};
  try { old = JSON.parse(localStorage.getItem(KEY)) || {}; if (byId[old.now] && old.four.every(o => byId[o.id])) Object.assign(me, old) } catch (e) {}
  // The first version kept only the verb of each step, and everything was in the past with "je"
  me.trail = me.trail.map(t => t.id ? t : { id: t }).filter(t => byId[t.id]);
  me.story = me.story.filter(([i]) => byId[i]).map(([id, i, tense = 'past', who = 'je', voice = false]) => [id, i, tense, who, OLD_VOICES[voice] || voice]);
  me.learned = me.learned.filter(i => byId[i]);
  me.missed = me.missed.filter(([i]) => byId[i]);
  if (me.day) me.day.verbs ||= [];
  if (me.day?.left <= 0) me.length ||= me.day.all / 60000; // finished in an older version of the page
  me.length = Math.min(me.length, LONGEST); // there was a 10 minute day once
  if (me.length && !running()) me.day = { ...dayOf(me.length), ready: true };
  if (!me.four.length) { me.four = FIRST_FOUR.map(id => ({ id, taps: 0 })); me.story = [[FIRST, 0, me.tense, me.who, VOICES[0]]] }
  if (me.slang && !old.learn) me.learn = 'slang'; // Slang was a switch of its own once
  delete me.slang;
  delete me.women;
  if (!old.voices || Object.values(old.voices).some(n => n in OLD_VOICES)) mixVoices(me.four.map(o => o.id));
  restart();
  if (location.search === '?mix') setLearn('mix'); // the link of the first test
  if (location.search === '?questions' && !asking()) $('questions').click(); // the link of the first test
  const ro = new ResizeObserver(measure);
  ro.observe(web);
  tip(me.webs ? 'Hold EN to see the English' : 'Tap a bubble 4 times. Hold EN for English');
  requestAnimationFrame(frame);
  if (old.day?.ready && !('ended' in old) && me.story.length > 1) keepStory(me.length, me.lastTime[me.length] || 0); // the last day finished before stories were kept
  if (me.run) me.extra = 1;
  if (!old.high) for (const b of me.best) { // before high scores were kept, the leaderboard had them
    me.high[b.min] = Math.max(me.high[b.min] || 0, b.coins);
    me.played[b.min] = (me.played[b.min] || 0) + 1;
  }
  me.quizIn = Math.min(me.quizIn, QUIZ_AFTER[1]) || nextQuiz();
  clock();
  if (!me.day) { if ($('intro').open) askAfter = true; else askTime() }
  else if (me.day.ready) tip(`Tap a bubble to start your ${inMinutes(me.length)}`);
}).catch(() => tip('The verbs did not load. Check your connection and refresh.'));
}
