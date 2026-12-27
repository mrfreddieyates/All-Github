// Every sound of the page. The French comes from audio/: one recording per verb, tense and form with its five
// sentences, by a man or a woman (see grammar.js). times.json says how long each sentence lasts. The device's own
// French voice only steps in when a recording does not load. The pop, the jackpot, the cheer and the music after the story are made here, note by note.
const Sound = (() => {
  // On an iPhone, "playback" lets the page be heard with the silent switch on
  try { navigator.audioSession.type = 'playback' } catch (e) {}
  let ctx, out, voice, slowEl, spoke;
  const clips = new Map(), GAP = .4; // seconds of silence before each sentence
  let lengths = {};
  // A linking word of the story has its recording in l.link: its place among the linking words
  const place = l => l.link ? [l.voice, '.', l.link.k] : Grammar.clip(l.v, l.i, l.tense, l.who, l.voice);
  const all = l => { const [set, folder] = place(l); return lengths[set]?.[folder]?.[l.link ? 'links' : l.v.id] };
  const recorded = l => !!all(l);
  const file = l => { const [set, folder] = place(l); return `audio/${set}/` + (l.link ? 'links' : `${folder}/${l.v.id}`) + '.mp3' };
  function times(l) { // where the sentence starts and ends
    const long = all(l), k = place(l)[2], from = long.slice(0, k).reduce((sum, x) => sum + x + GAP, GAP);
    return [from, from + long[k]];
  }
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
      const text = l.link ? l.link.fr : (l.before ? l.before + ', ' : '') + Grammar.say(l.v, l.i, l.tense, l.who, Grammar.VOICES[l.voice]).text, u = new SpeechSynthesisUtterance(text), v = french(Grammar.VOICES[l.voice]);
      u.lang = 'fr-FR';
      if (v) u.voice = v;
      u.rate = rate;
      u.onend = end;
      me.spoken = true;
      me.timer = setTimeout(end, 2500 + text.length * 110 / rate);
      speechSynthesis.speak(u);
    } catch (e) { end() }
  }
  // Plays one sentence: l = { v, i, tense, who, voice }. The promise ends when the sentence does, true if it was heard to the end.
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
    return .5 + ((l.before || '') + Grammar.say(l.v, l.i, l.tense, l.who, Grammar.VOICES[l.voice]).text).length * .07;
  }
  // A crowd cheering: a roar that swells and fades, voices going "yeah", claps and a short fanfare
  function cheer(wait = 0) {
    const t = wake().currentTime + wait, len = 2.6, rate = ctx.sampleRate, noise = ctx.createBuffer(1, len * rate, rate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const swell = (at, up, hold, down, vol) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + up);
      g.gain.setValueAtTime(vol, at + up + hold);
      g.gain.exponentialRampToValueAtTime(.0001, at + up + hold + down);
      g.connect(out);
      return g;
    };
    const band = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b };
    const hiss = (at, from, long, to) => { const s = ctx.createBufferSource(); s.buffer = noise; s.connect(to); s.start(at, from, long) };
    for (const [f, vol] of [[700, .07], [1300, .05], [2600, .015]]) hiss(t, 0, len, band('bandpass', f, .9, swell(t, .3, 1, 1.2, vol)));
    for (let k = 0; k < 14; k++) { // each voice has its own pitch and starts a little apart
      const at = t + Math.random() * .35, long = 1.2 + Math.random() * .9, base = k % 2 ? 150 + Math.random() * 70 : 260 + Math.random() * 130, o = ctx.createOscillator();
      const g = swell(at, .09, long * .4, long * .5, .19), mouth = band('bandpass', 500, 3, g), nose = band('bandpass', 2100, 5, g);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base, at);
      o.frequency.linearRampToValueAtTime(base * 1.45, at + .22);
      o.frequency.linearRampToValueAtTime(base * 1.05, at + long);
      mouth.frequency.setValueAtTime(420, at);
      mouth.frequency.linearRampToValueAtTime(850, at + .25);
      o.connect(mouth);
      o.connect(nose);
      o.start(at);
      o.stop(at + long);
    }
    for (let k = 0; k < 46; k++) { const at = t + .25 + Math.random() * 1.9; hiss(at, Math.random() * 2, .03, band('bandpass', 1100 + Math.random() * 900, 1.4, swell(at, .002, 0, .025, .22))) }
    [[523, 0], [659, .13], [784, .26], [1047, .39]].forEach(([f, d]) => { tone(t + d, d > .3 ? .8 : .16, .12, 'triangle', f, f); tone(t + d, d > .3 ? .6 : .12, .03, 'square', f, f) });
  }
  // The end of a round: an original piece for war drums, low strings and horns, about seven seconds long. Returns a way to fade it out.
  function epic() {
    const t = wake().currentTime + .05, bus = ctx.createGain(), beat = .4, made = [];
    bus.gain.value = .42;
    bus.connect(out);
    const play = (node, at, len) => { node.start(at); node.stop(at + len); made.push(node) };
    const shape = (at, up, len, vol, to) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + up);
      g.gain.exponentialRampToValueAtTime(vol * .6, at + len * .7);
      g.gain.exponentialRampToValueAtTime(.0001, at + len);
      g.connect(to);
      return g;
    };
    // Two slightly mistuned saws under a filter: bright and short for a bow stroke, slow for a horn
    const note = (at, midi, len, vol, up, bright) => {
      const f = 440 * 2 ** ((midi - 69) / 12), low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.Q.value = .8;
      low.frequency.setValueAtTime(f * 1.5, at);
      low.frequency.linearRampToValueAtTime(f * bright, at + up * 1.5);
      low.frequency.linearRampToValueAtTime(f * 1.6, at + len);
      low.connect(shape(at, up, len, vol, bus));
      for (const off of [-6, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = off; o.connect(low); play(o, at, len + .02) }
    };
    const drum = (at, vol, f = 98) => {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f * 2.1, at);
      o.frequency.exponentialRampToValueAtTime(f, at + .09);
      o.connect(shape(at, .004, .55, vol, bus));
      play(o, at, .57);
      const hit = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * .06, ctx.sampleRate), d = b.getChannelData(0), low = ctx.createBiquadFilter();
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
      hit.buffer = b;
      low.type = 'lowpass';
      low.frequency.value = 1400;
      hit.connect(low);
      low.connect(shape(at, .002, .06, vol * .7, bus));
      play(hit, at, .06);
    };
    const at = n => t + n * beat;
    // A low note for every two beats, bowed in a galloping rhythm
    [38, 38, 34, 36, 38, 41].forEach((low, k) => {
      for (const [n, v] of [[0, .3], [.5, .17], [.75, .17], [1, .24], [1.5, .17], [1.75, .17]]) { note(at(k * 2 + n), low, .3, v, .012, 7); note(at(k * 2 + n), low + 12, .26, v * .5, .012, 5) }
      drum(at(k * 2), .8);
      drum(at(k * 2 + 1), .45, 124);
      drum(at(k * 2 + 1.5), .35, 124);
      drum(at(k * 2 + 1.75), .4, 124);
    });
    // The horns climb: long notes, each held against the drums
    for (const [n, midi, long] of [[2, 57, 1.9], [4, 58, 1.9], [6, 60, 1], [7, 64, 1], [8, 65, 1.9], [10, 69, 1.9]]) { note(at(n), midi, long * beat + .1, .17, .06, 4); note(at(n), midi - 12, long * beat + .1, .12, .06, 4) }
    // The last chord, with a roll into it
    for (let k = 0; k < 6; k++) drum(at(11 + k / 6), .2 + k * .08, 112);
    drum(at(12), 1, 84);
    drum(at(12) + .02, .7, 62);
    for (const midi of [26, 38, 45, 50, 57, 62, 66, 69]) note(at(12), midi, 2.3, midi < 40 ? .2 : .1, .05, 4.5);
    return () => {
      bus.gain.setTargetAtTime(0, ctx.currentTime, .12);
      setTimeout(() => made.forEach(n => { try { n.stop() } catch (e) {} }), 700);
    };
  }
  // One small coin for a tap, and a soft low note for a wrong answer
  function coin() { const t = wake().currentTime + .07; tone(t, .06, .05, 'square', 1568, 1568); tone(t + .05, .2, .07, 'sine', 2093, 2093) }
  function wrong() { const t = wake().currentTime; tone(t, .2, .2, 'triangle', 294, 262); tone(t + .18, .35, .2, 'triangle', 220, 196) }
  const free = () => !voice;
  return { recorded, seconds, setTimes: t => { lengths = t }, appear, cheer, epic, coin, wrong, free, load, say, slow, readySlow, hush, pop, jackpot, wake };
})();
