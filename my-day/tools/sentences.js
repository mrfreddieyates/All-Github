// Prints the recordings to make: [voice or "forms", folder, verb, speaker, sentences]. "I" (and "you" commands) comes first, by
// both voices, then the other forms, each verb by its own speaker (see ../grammar.js).
// node sentences.js VERBS.JSON        node sentences.js VERBS.JSON all   prints every form, to read them through
const G = require('../grammar.js'), verbs = JSON.parse(require('fs').readFileSync(process.argv[2]));
const out = [], add = (v, t, w, voice) => {
  const now = t === 'present' ? G.progressive(v) : [];
  for (const list of [[0, 1, 2, 3, 4], v.rest[0] ? [-1] : [], now].filter(l => l.length)) {
    const [set, folder] = G.clip(v, list[0], t, w, voice);
    out.push([set, folder, v.id, voice, list.map(i => G.say(v, i, t, w, G.VOICES[voice]).text)]);
  }
};
// Mix: only "I", and only the verbs of the test
for (const h of G.helpers) {
  const t = h.id;
  if (process.argv[3]) { for (const v of verbs.filter(v => G.mixVerbs(t).includes(v.id))) for (let i = 0; i < 5; i++) { const s = G.say(v, i, t); console.log([v.id, t, 'je', s.text, s.en].join(' | ')) } continue }
  out.push(['forms', G.clip(h, 0, t, 'je')[1], h.id, G.speaker(h, t, 'je'), [G.say(h, 0, t).text]]);
  for (const v of verbs.filter(v => G.mixVerbs(t).includes(v.id))) add(v, t, 'je', G.speaker(v, t, 'je'));
}
// (sentences.js: the five-sentence recording of the present also has the "en train de" ones; the page plays those from present/now.)
for (const w in G.FORMS) for (const t in G.TENSES) for (const v of verbs) {
  if (process.argv[3]) { if (t !== 'command' || G.form(t, w) === w) for (let i = -1; i < 5; i++) { const s = G.say(v, i, t, w); console.log([v.id, t, w, s.text, s.en].join(' | ')) } }
  else if (w === 'je') for (const voice of G.allowed(v)) add(v, t, w, voice);
  else if (!G.byAll(t, w) && G.form(t, w) === w) add(v, t, w, G.speaker(v, t, w));
}
if (!process.argv[3]) console.log(JSON.stringify(out));
