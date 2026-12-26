// Every sound of the page. The French comes from audio/<verb>.mp3: one recording per verb with its five sentences.
// The pop and the jackpot are made here, note by note.
const Sound = (() => {
  // On an iPhone, "playback" lets the page be heard with the silent switch on
  try { navigator.audioSession.type = 'playback' } catch (e) {}
  let ctx, out, voice, slowEl;
  const clips = new Map();
  const wake = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  };
  // Keeps the last few verbs ready to play; decoded sound is too big to keep all of it
  function load(id) {
    let c = clips.get(id);
    clips.delete(id);
    c ||= fetch(`audio/${id}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() });
    c.catch(() => clips.delete(id));
    clips.set(id, c);
    if (clips.size > 12) clips.delete(clips.keys().next().value);
    return c;
  }
  async function decoded(id) {
    const c = await load(id);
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
  // Plays one sentence. The promise ends when the sentence does, true if it was heard to the end.
  function say(verb, i) {
    hush();
    wake();
    return new Promise(done => {
      const me = voice = { stop() { try { me.src?.stop() } catch (e) {} clearTimeout(me.timer); if (me.spoken) speechSynthesis.cancel(); done(false) } };
      const end = () => { if (voice === me) { voice = null; clearTimeout(me.timer); done(true) } };
      decoded(verb.id).then(b => {
        if (voice !== me) return;
        const [from, to] = verb.at[i], s = me.src = ctx.createBufferSource();
        s.buffer = b;
        s.connect(out);
        s.onended = end;
        s.start(0, from - .1, to - from + .25);
        me.timer = setTimeout(end, (to - from + 1) * 1000);
      }).catch(() => { // no recording: use the device's own French voice
        if (voice !== me) return;
        me.timer = setTimeout(end, 5000);
        try {
          const u = new SpeechSynthesisUtterance(sentence(verb, i));
          u.lang = 'fr-FR'; u.onend = end; me.spoken = true;
          speechSynthesis.speak(u);
        } catch (e) { end() }
      });
    });
  }
  // The media element slows speech down without lowering the voice
  function readySlow(verb) {
    slowEl ||= new Audio();
    if (slowEl.dataset.id === verb.id) return;
    slowEl.dataset.id = verb.id;
    slowEl.preload = 'auto';
    slowEl.src = `audio/${verb.id}.mp3`;
  }
  function slow(verb, i) {
    hush();
    readySlow(verb);
    const a = slowEl, [from, to] = verb.at[i];
    return new Promise(done => {
      const me = voice = { stop() { clearInterval(me.timer); a.pause(); done(false) } };
      a.preservesPitch = a.webkitPreservesPitch = true;
      a.playbackRate = .6;
      a.currentTime = from - .1;
      a.play().catch(() => { if (voice === me) hush() });
      me.timer = setInterval(() => { if (a.currentTime >= to + .12 || a.ended) hush() }, 40);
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
  return { load, say, slow, readySlow, hush, pop, jackpot, wake };
})();
