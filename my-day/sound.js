// Every sound of the page. The French comes from audio/<tense>/<verb>.mp3: one recording per verb and
// tense with its five sentences. Only "I" is recorded ("tu" for commands), by a man and by a woman (audio/w/). The device's own French voice reads the other forms.
// The pop and the jackpot are made here, note by note.
const Sound = (() => {
  // On an iPhone, "playback" lets the page be heard with the silent switch on
  try { navigator.audioSession.type = 'playback' } catch (e) {}
  let ctx, out, voice, slowEl, spoke;
  const clips = new Map();
  const recorded = l => l.link || l.v.at[(l.woman ? 'w/' : '') + l.tense] && (l.who === 'je' || l.tense === 'command' && Grammar.form(l.tense, l.who) === 'tu');
  // A linking word of the story has its recording in l.link
  const file = l => l.link ? `audio/${l.woman ? 'w/' : ''}links.mp3` : `audio/${Grammar.clip(l.v, l.i, l.tense, l.woman)[0]}/${l.v.id}.mp3`;
  const times = l => { if (l.link) return l.woman ? l.link.w : l.link.at; const [folder, i] = Grammar.clip(l.v, l.i, l.tense, l.woman); return l.v.at[folder][i] };
  const wake = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!spoke) try { // Safari only lets a page speak later on if it first spoke during a tap
      spoke = true;
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    } catch (e) {}
    return ctx;
  };
  const get = id => fetch(id).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() });
  // Keeps the last few verbs ready to play; decoded sound is too big to keep all of it
  function load(l) {
    if (!recorded(l)) return Promise.resolve();
    const id = file(l);
    let c = clips.get(id);
    clips.delete(id);
    c ||= get(id).catch(() => new Promise(r => setTimeout(r, 400)).then(() => get(id))); // one more try before the device's voice steps in
    c.catch(() => clips.delete(id));
    clips.set(id, c);
    if (clips.size > 12) clips.delete(clips.keys().next().value);
    return c;
  }
  async function decoded(l) {
    const id = file(l), c = await load(l);
    if (c instanceof AudioBuffer) return c;
    const b = await ctx.decodeAudioData(c.slice(0));
    if (clips.has(id)) clips.set(id, Promise.resolve(b));
    return b;
  }
  function hush() {
    const v = voice;
    voice = null;
    v?.stop();
    if (slowEl) slowEl.pause();
  }
  // The device's French voice, a woman's or a man's if there is one
  const WOMEN = /female|audrey|aur[ée]lie|am[ée]lie|marie|julie|denise|hortense|virginie|eloise|brigitte/i, MEN = /thomas|nicolas|henri|paul|claude|jacques|\bmale\b/i;
  function french(woman) {
    const all = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)), here = all.filter(v => /^fr.FR/i.test(v.lang));
    return here.find(v => (woman ? WOMEN : MEN).test(v.name)) || here[0] || all[0];
  }
  function read(me, l, rate, end) {
    try {
      const text = l.link ? l.link.fr : (l.before ? l.before + ', ' : '') + Grammar.say(l.v, l.i, l.tense, l.who, l.woman).text, u = new SpeechSynthesisUtterance(text), v = french(/^elle/.test(l.who) || !/^ils?$/.test(l.who) && l.woman);
      u.lang = 'fr-FR';
      if (v) u.voice = v;
      u.rate = rate;
      u.onend = end;
      me.spoken = true;
      me.timer = setTimeout(end, 2500 + text.length * 110 / rate);
      speechSynthesis.speak(u);
    } catch (e) { end() }
  }
  // Plays one sentence: l = { v, i, tense, who, woman }. The promise ends when the sentence does, true if it was heard to the end.
  function start(done) {
    hush();
    wake();
    const me = voice = { stop() { try { me.src?.stop() } catch (e) {} clearTimeout(me.timer); clearInterval(me.tick); if (me.spoken) speechSynthesis.cancel(); done(false) } };
    return [me, () => { if (voice === me) { voice = null; clearTimeout(me.timer); done(true) } }];
  }
  function say(l) {
    return new Promise(done => {
      const [me, end] = start(done);
      if (!recorded(l)) return read(me, l, .95, end);
      decoded(l).then(b => {
        if (voice !== me) return;
        const [from, to] = times(l), s = me.src = ctx.createBufferSource();
        s.buffer = b;
        s.connect(out);
        s.onended = end;
        s.start(0, from - .1, to - from + .25);
        me.timer = setTimeout(end, (to - from + 1) * 1000);
      }).catch(() => { if (voice === me) read(me, l, .95, end) }); // the recording did not load
    });
  }
  // The media element slows speech down without lowering the voice
  function readySlow(l) {
    if (!recorded(l)) return;
    slowEl ||= new Audio();
    if (slowEl.dataset.file === file(l)) return;
    slowEl.dataset.file = file(l);
    slowEl.preload = 'auto';
    slowEl.src = file(l);
  }
  function slow(l) {
    return new Promise(done => {
      const [me, end] = start(done);
      if (!recorded(l)) return read(me, l, .55, end);
      readySlow(l);
      const a = slowEl, [from, to] = times(l);
      a.preservesPitch = a.webkitPreservesPitch = true;
      a.playbackRate = .65;
      a.currentTime = from - .1;
      a.play().catch(() => { if (voice === me) hush() });
      me.tick = setInterval(() => { if (a.currentTime >= to + .12 || a.ended) hush() }, 40);
    });
  }
  function tone(at, len, vol, type, from, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + .004);
    g.gain.exponentialRampToValueAtTime(.0001, at + len);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + len + .02);
  }
  // A bubble pop: a quick tone that slides up
  function pop(pitch = 1, vol = .5) {
    const t = wake().currentTime;
    tone(t, .11, vol, 'sine', 320 * pitch, 1150 * pitch);
    tone(t + .012, .03, vol * .3, 'triangle', 1900 * pitch, 900 * pitch);
  }
  // Coins pouring out of a slot machine: a rising bell run with coins clinking over it
  function jackpot() {
    const t = wake().currentTime;
    [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(t + i * .07, .32, .16, 'triangle', f, f));
    for (let i = 0; i < 20; i++) {
      const at = t + .18 + i * .062 + Math.random() * .03, f = 2100 + Math.random() * 1500;
      tone(at, .05, .07, 'square', f, f);
      tone(at + .04, .24, .11, 'sine', f * 1.34, f * 1.34);
      tone(at + .04, .12, .04, 'sine', f * 2.7, f * 2.7);
    }
  }
  // A picture popping up in the story: a bubble pop with a bright little chime
  function appear() {
    const t = wake().currentTime;
    pop(1.25, .3);
    [1319, 1976].forEach((f, i) => tone(t + .06 + i * .07, .28, .07, 'sine', f, f));
  }
  // How long a sentence lasts. For the device's own voice this is a guess from its length.
  function seconds(l) {
    if (recorded(l)) { const [from, to] = times(l); return to - from + .25 }
    return .5 + ((l.before || '') + Grammar.say(l.v, l.i, l.tense, l.who, l.woman).text).length * .07;
  }
  // One small coin for a tap, and a soft low note for a wrong answer
  function coin() { const t = wake().currentTime + .07; tone(t, .06, .05, 'square', 1568, 1568); tone(t + .05, .2, .07, 'sine', 2093, 2093) }
  function wrong() { const t = wake().currentTime; tone(t, .2, .2, 'triangle', 294, 262); tone(t + .18, .35, .2, 'triangle', 220, 196) }
  const free = () => !voice;
  return { recorded, seconds, appear, coin, wrong, free, load, say, slow, readySlow, hush, pop, jackpot, wake };
})();
