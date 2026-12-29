// Prints the recordings to make: [voice or "forms", folder, verb, speaker, sentences]. "I" (and "you" commands) comes first, by
// both voices, then the other forms, each verb by its own speaker (see ../grammar.js).
// node sentences.js VERBS.JSON EXPRESSIONS.JSON        node sentences.js VERBS.JSON EXPRESSIONS.JSON all   prints every form, to read them through
const G = require('../grammar.js'), read = f => JSON.parse(require('fs').readFileSync(f)), verbs = read(process.argv[2]), exprs = read(process.argv[3]), all = process.argv[4];
const out = [], add = (v, t, w, voice) => {
  const now = t === 'present' ? G.progressive(v) : [];
  for (const list of [[0, 1, 2, 3, 4], v.rest[0] ? [-1] : [], now].filter(l => l.length)) {
    const [set, folder] = G.clip(v, list[0], t, w, voice);
    out.push([set, folder, v.id, voice, list.map(i => G.say(v, i, t, w, G.VOICES[voice]).text)]);
  }
};
// Mix: only "I", and only the verbs of the test
// Expressions: each by one speaker in every form, and no commands where nobody gives them
const asks = read(__dirname + '/../questions.json');
for (const w in G.FORMS) for (const id in asks) for (const t of ['ask', 'answer']) {
  const v = { ...verbs.find(v => v.id === id), ask: asks[id] }, list = G.asks(v, w).map(i => G.say(v, i, t, w));
  if (all) list.forEach(s => console.log(['ask-' + id, t, w, s.text, s.en].join(' | ')));
  else out.push(['forms', w + '/' + t, id, G.speaker(v, t), list.map(s => s.text)]);
}
for (const w in G.FORMS) for (const t in G.TENSES) for (const v of exprs) {
  if (t === 'command' && (v.calm || !['tu', 'nous', 'vous'].includes(w))) continue;
  const voice = G.speaker(v, t, w);
  if (all) for (let i = 0; i < 5; i++) { const s = G.say(v, i, t, w, G.VOICES[voice]); console.log([v.id, t, w, s.text, s.en].join(' | ')) }
  else out.push([...G.clip(v, 0, t, w, voice).slice(0, 2), v.id, voice, [0, 1, 2, 3, 4].map(i => G.say(v, i, t, w, G.VOICES[voice]).text)]);
}
for (const h of G.helpers) {
  const t = h.id;
  if (all) { for (const v of verbs.filter(v => G.mixVerbs(t).includes(v.id))) for (let i = 0; i < 5; i++) { const s = G.say(v, i, t); console.log([v.id, t, 'je', s.text, s.en].join(' | ')) } continue }
  out.push(['forms', G.clip(h, 0, t, 'je')[1], h.id, G.speaker(h, t, 'je'), [G.say(h, 0, t).text]]);
  for (const v of verbs.filter(v => G.mixVerbs(t).includes(v.id))) add(v, t, 'je', G.speaker(v, t, 'je'));
}
// (sentences.js: the five-sentence recording of the present also has the "en train de" ones; the page plays those from present/now.)
for (const w in G.FORMS) for (const t in G.TENSES) for (const v of verbs) {
  if (all) { if (t !== 'command' || G.form(t, w) === w) for (let i = -1; i < 5; i++) { const s = G.say(v, i, t, w); console.log([v.id, t, w, s.text, s.en].join(' | ')) } }
  else if (w === 'je') for (const voice of G.allowed(v)) add(v, t, w, voice);
  else if (!G.byAll(t, w, v) && G.form(t, w) === w) add(v, t, w, G.speaker(v, t, w));
}
if (!all) console.log(JSON.stringify(out));
