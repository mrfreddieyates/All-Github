// Prints the sentences to record: every verb in every tense, "je" (and "tu" for commands).
// node sentences.js VERBS.JSON        node sentences.js VERBS.JSON all   prints every form, to read them through
const G = require('../grammar.js'), verbs = JSON.parse(require('fs').readFileSync(process.argv[2]));
const all = process.argv[3];
const out = {};
for (const t in G.TENSES) for (const v of verbs) {
  if (all) for (const w in G.FORMS) { if (t !== 'command' || G.form(t, w) === w) for (let i = -1; i < 5; i++) { const s = G.say(v, i, t, w); console.log([v.id, t, w, s.text, s.en].join(' | ')) } }
  else {
    (out[t] ??= {})[v.id] = [0, 1, 2, 3, 4].map(i => G.say(v, i, t, 'je').text);
    if (v.rest[0]) (out[t + '/only'] ??= {})[v.id] = [G.say(v, -1, t, 'je').text];
  }
}
if (!all) console.log(JSON.stringify(out));
