// Every sound of the game. The French comes from audio.json (nouns and verbs) and sentences.json: one short recording for each.
// The device's own French voice only steps in when a recording is missing. The pops and coins are made here, note by note.
const Sound = (() => {
  // On an iPhone, "playback" lets the page be heard with the silent switch on
  try { navigator.audioSession.type = 'playback' } catch (e) {}
  let ctx, out, voice = null, spoke = false, clips = new Map(), joined = new Map(); // joined: sentences made of more than one clip
  const ready = new Map(); // decoded clips, the last ones used
  function wake() { // has to run inside a tap the first time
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
  }
  function decoded(text) {
    let c = ready.get(text);
    ready.delete(text);
    if (!c && !clips.has(text)) c = Promise.all(joined.get(text).map(decoded)).then(chain);
    else if (!c) {
      const raw = atob(clips.get(text)), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      c = ctx.decodeAudioData(bytes.buffer);
      c.catch(() => ready.delete(text));
    }
    ready.set(text, c);
    if (ready.size > 40) ready.delete(ready.keys().next().value);
    return c;
  }
  function chain(list) { // one after the other, as one sentence
    const out = ctx.createBuffer(1, list.reduce((n, b) => n + b.length, 0), list[0].sampleRate);
    let at = 0;
    for (const b of list) { out.copyToChannel(b.getChannelData(0), 0, at); at += b.length }
    return out;
  }
  const has = text => clips.has(text) || !!joined.get(text)?.every(has);
  function hush() { const v = voice; voice = null; v?.stop() }
  // The same recording, slower but not lower: short overlapping pieces, each laid where it best continues the last one
  function slower(b, speed) {
    const x = b.getChannelData(0), hop = Math.round(b.sampleRate * .015), size = hop * 2, reach = Math.round(b.sampleRate * .009);
    const long = Math.ceil(x.length / speed), c = ctx.createBuffer(1, long + size, b.sampleRate), y = c.getChannelData(0);
    let last = 0;
    for (let k = 0; k * hop < long; k++) {
      let from = Math.round(k * hop * speed);
      if (k) {
        const next = last + hop;
        let best = -Infinity, pick = from;
        for (let p = Math.max(0, from - reach); p <= from + reach; p += 3) {
          let same = 0, power = 1e-6;
          for (let i = 0; i < size; i += 5) { const v = x[p + i] || 0; same += v * (x[next + i] || 0); power += v * v }
          same /= Math.sqrt(power);
          if (same > best) { best = same; pick = p }
        }
        from = pick;
      }
      for (let i = 0; i < size; i++) y[k * hop + i] += (x[from + i] || 0) * (k || i >= hop ? .5 - .5 * Math.cos(Math.PI * i / hop) : 1);
      last = from;
    }
    return c;
  }
  // Says one text. The promise ends when it does: true if it was heard to the end
  function say(text, speed = 1) {
    hush();
    wake();
    return new Promise(done => {
      const me = voice = { stop() { try { me.src?.stop() } catch (e) {} clearTimeout(me.timer); if (me.spoken) speechSynthesis.cancel(); done(false) } };
      const end = () => { if (voice === me) { voice = null; clearTimeout(me.timer); done(true) } };
      const read = () => {
        if (voice !== me) return;
        me.timer = setTimeout(end, (1500 + text.length * 110) / speed);
        try {
          const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang));
          u.lang = 'fr-FR';
          u.rate = speed;
          if (v) u.voice = v;
          u.onend = end;
          me.spoken = true;
          speechSynthesis.speak(u);
        } catch (e) {}
      };
      if (!has(text)) return read();
      decoded(text).then(b => {
        if (voice !== me) return;
        const s = me.src = ctx.createBufferSource();
        s.buffer = speed < 1 ? b = slower(b, speed) : b;
        s.connect(out);
        s.onended = end;
        s.start();
        me.timer = setTimeout(end, b.duration * 1000 + 600);
      }).catch(read);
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
  function pop(pitch = 1, vol = .3) { const t = wake().currentTime; tone(t, .11, vol, 'sine', 320 * pitch, 1150 * pitch) }
  function coin() { const t = wake().currentTime; tone(t, .06, .05, 'square', 1568, 1568); tone(t + .05, .2, .08, 'sine', 2093, 2093) }
  function wrong() { const t = wake().currentTime; tone(t, .2, .2, 'triangle', 294, 262); tone(t + .18, .35, .2, 'triangle', 220, 196) }
  function land() { const t = wake().currentTime; tone(t, .16, .22, 'sine', 420, 130) }
  function jackpot() {
    const t = wake().currentTime;
    [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(t + i * .07, .32, .16, 'triangle', f, f));
    for (let i = 0; i < 16; i++) { const at = t + .18 + i * .062, f = 2100 + Math.random() * 1500; tone(at + .04, .24, .1, 'sine', f * 1.34, f * 1.34) }
  }
  return { wake, say, slower, hush, free: () => !voice, pop, coin, wrong, land, jackpot, addClips: list => list.forEach(([t, c]) => clips.set(t, c)), join: (text, parts) => joined.set(text, parts), has };
})();
