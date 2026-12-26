// Prints the recordings to make: [voice or "forms", folder, verb, speaker, sentences]. "I" (and "you" commands) comes first, by
// all four voices, then the other forms, each verb by its own speaker (see ../grammar.js).
// node sentences.js VERBS.JSON        node sentences.js VERBS.JSON all   prints every form, to read them through
const G = require('../grammar.js'), verbs = JSON.parse(require('fs').readFileSync(process.argv[2]));
const out = [], add = (v, t, w, voice) => {
  for (const list of v.rest[0] ? [[0, 1, 2, 3, 4], [-1]] : [[0, 1, 2, 3, 4]]) {
    const [set, folder] = G.clip(v, list[0], t, w, voice);
    out.push([set, folder, v.id, voice, list.map(i => G.say(v, i, t, w, G.VOICES[voice]).text)]);
  }
};
for (const w in G.FORMS) for (const t in G.TENSES) for (const v of verbs) {
  if (process.argv[3]) { if (t !== 'command' || G.form(t, w) === w) for (let i = -1; i < 5; i++) { const s = G.say(v, i, t, w); console.log([v.id, t, w, s.text, s.en].join(' | ')) } }
  else if (w === 'je') for (const voice of G.allowed(v)) add(v, t, w, voice);
  else if (!G.byAll(t, w) && G.form(t, w) === w) add(v, t, w, G.speaker(v, t, w));
}
if (!process.argv[3]) console.log(JSON.stringify(out));
