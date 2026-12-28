// Puts a verb into any tense and any form. The page uses it, and so does tools/build.py for the recordings.
// A verb in verbs.json has: start and rest (past, "je"), en (English, "I", past), base (the plain English verb of each
// en), only and onlybase (the same for the pronoun and verb alone), inf, self ("se" verbs), pp, pr/fu/co (present, future, conditional: je tu il nous vous ils), im (command: tu nous vous).
const Grammar = (() => {
  const TENSES = { past: 'Past', present: 'Present', future: 'Future', going: 'Future progressive', command: 'Command', conditional: 'Conditional' };
  // at: place in the verb tables. my: the words for mon, ma, mes. me: the word after "chez". who: which adjective ending.
  const FORMS = {
    je: { name: 'I', at: 0, fr: 'je', se: 'me', en: 'I', my: ['mon', 'ma', 'mes'], me: 'moi', poss: 'my', self: 'myself', who: 0 },
    tu: { name: 'You', at: 1, fr: 'tu', se: 'te', en: 'You', my: ['ton', 'ta', 'tes'], me: 'toi', poss: 'your', self: 'yourself', who: 0 },
    il: { name: 'He', at: 2, fr: 'il', se: 'se', en: 'He', my: ['son', 'sa', 'ses'], me: 'lui', poss: 'his', self: 'himself', who: 0 },
    elle: { name: 'She', at: 2, fr: 'elle', se: 'se', en: 'She', my: ['son', 'sa', 'ses'], me: 'elle', poss: 'her', self: 'herself', who: 1 },
    nous: { name: 'We', at: 3, fr: 'nous', se: 'nous', en: 'We', my: ['notre', 'notre', 'nos'], me: 'nous', poss: 'our', self: 'ourselves', who: 2 },
    vous: { name: 'You all', at: 4, fr: 'vous', se: 'vous', en: 'You', my: ['votre', 'votre', 'vos'], me: 'vous', poss: 'your', self: 'yourselves', who: 2 },
    ils: { name: 'They', at: 5, fr: 'ils', se: 'se', en: 'They', my: ['leur', 'leur', 'leurs'], me: 'eux', poss: 'their', self: 'themselves', who: 2 },
    elles: { name: 'They (women)', at: 5, fr: 'elles', se: 'se', en: 'They', my: ['leur', 'leur', 'leurs'], me: 'elles', poss: 'their', self: 'themselves', who: 3 }
  };
  const ETRE = ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], AVOIR = ['ai', 'as', 'a', 'avons', 'avez', 'ont'];
  const ALLER = ['vais', 'vas', 'va', 'allons', 'allez', 'vont'];
  // The words that make a sentence less certain. The plain conditional comes first.
  const MAYBE = {
    would: { en: 'would' },
    could: { fr: ['pourrais', 'pourrais', 'pourrait', 'pourrions', 'pourriez', 'pourraient'], en: 'could' },
    should: { fr: ['devrais', 'devrais', 'devrait', 'devrions', 'devriez', 'devraient'], en: 'should' },
    might: { fr: ALLER, more: ' peut-être', en: 'might' },
    hope: { fr: ['espère', 'espères', 'espère', 'espérons', 'espérez', 'espèrent'], en: 'hope to', en3: 'hopes to' },
    probably: { fr: ALLER, more: ' probablement', en: 'will probably' },
    will: { fr: ALLER, en: 'going to' }
  };
  // The future progressive ("going") is "aller" and the verb: "je vais marcher", "I will be walking". These say "I will know", not "I will be knowing".
  const PLAIN_WILL = ['be', 'know', 'want', 'like', 'love', 'hate', 'believe', 'prefer', 'understand', 'forget', 'remember', 'hear', 'find', 'lose', 'notice', 'manage', 'keep', 'succeed', 'let'];
  const PLAIN_VERBS = ['avoir', 'devoir', 'piger', 'capter'];
  // "I could be able to" makes no sense, so these verbs skip could, should and hope
  const HELPERS = ['pouvoir', 'devoir', 'vouloir', 'savoir', 'esperer'];
  const ENDINGS = [ // man, woman, men or a mixed group, women
    ['tout seul', 'toute seule', 'tous seuls', 'toutes seules'], ['seul', 'seule', 'seuls', 'seules'],
    ['très fatigué', 'très fatiguée', 'très fatigués', 'très fatiguées'], ['tout habillé', 'tout habillée', 'tout habillés', 'tout habillées'],
    ['comme un fou', 'comme une folle', 'comme des fous', 'comme des folles'], ['très occupé', 'très occupée', 'très occupés', 'très occupées'],
    ['surpris', 'surprise', 'surpris', 'surprises'], ['content', 'contente', 'contents', 'contentes'], ['malade hier', 'malade hier', 'malades hier', 'malades hier']
  ];
  const LATER = [['hier soir', 'ce soir'], ['hier', 'demain'], ['la semaine dernière', 'la semaine prochaine'], ['ce matin', 'demain matin']];
  const NOW = [['hier soir', 'ce soir'], ['hier', "aujourd'hui"], ['la semaine dernière', 'cette semaine']];
  const LATER_EN = [['last night', 'tonight'], ['yesterday', 'tomorrow'], ['last week', 'next week'], ['this morning', 'tomorrow morning'], ['came next', 'comes next']];
  const NOW_EN = [['last night', 'tonight'], ['yesterday', 'today'], ['last week', 'this week'], ['came next', 'comes next']];

  const join = (a, b) => /^[aeiouyhâàéèêîôûœ]/i.test(b) && /^(je|me|te|se)$/i.test(a) ? a.slice(0, -1) + "'" + b : a + ' ' + b;
  const swap = (s, pairs) => { const p = pairs.find(([a]) => (' ' + s + ' ').includes(' ' + a + ' ')); return p ? (' ' + s + ' ').replace(' ' + p[0] + ' ', ' ' + p[1] + ' ').trim() : s };
  const words = (s, map) => s.replace(/\p{L}+/gu, w => Object.hasOwn(map, w) ? map[w] : w);
  const big = s => s[0].toUpperCase() + s.slice(1);
  const he = b => b === 'be' ? 'is' : b === 'have' ? 'has' : /(s|sh|ch|x|z|o)$/.test(b) ? b + 'es' : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'ies' : b + 's';
  const ing = b => /ie$/.test(b) ? b.slice(0, -2) + 'ying' : /[^eoy]e$/.test(b) ? b.slice(0, -1) + 'ing' : /^(qu|[^aeiou]*)[aeiou][^aeiouwxy]$/.test(b) ? b + b.slice(-1) + 'ing' : b + 'ing';
  const are = f => f.at === 0 ? 'am' : f.at === 2 ? 'is' : 'are';

  // Commands exist only for tu, nous and vous
  const form = (tense, who) => tense === 'command' && !['nous', 'vous'].includes(who) ? 'tu' : who;

  // start: the pronoun and verb. rest: the noun or adverb. en: the English.
  // i: which of the five sentences, or -1 for the pronoun and verb alone.
  // woman: a woman says "I", or is told what to do: "je suis allée"
  function say(v, i, tense = 'past', who = 'je', woman = false) {
    const as = FORMS[form(tense, who)], f = woman && as.at < 2 ? { ...as, who: 1 } : as, n = f.at, you = f.poss === 'your';
    let rest = i < 0 ? '' : v.rest[i], start, en;
    const subject = verb => big(v.self ? f.fr + ' ' + join(f.se, verb) : join(f.fr, verb));
    const [past, ...more] = (i < 0 ? v.only : v.en[i]).split(' ').slice(1), base = i < 0 ? v.onlybase : v.base[i];
    let tail = more.join(' ');

    if (tense === 'past') {
      const etre = v.self || / suis /.test(v.start);
      const agree = etre && !(v.self && /^(les |la barbe|le visage)/.test(rest));
      const pp = v.pp + (agree ? ['', 'e', v.pp.endsWith('s') ? '' : 's', 'es'][f.who] : '');
      start = subject((etre ? ETRE : AVOIR)[n]) + ' ' + pp;
      en = `${f.en} ${past === 'was' && (n === 1 || n > 2) ? 'were' : past}`;
    } else if (tense === 'present' || tense === 'command' && !v.im) {
      start = subject(v.pr[n]);
      en = `${f.en} ${n === 2 ? he(base) : base === 'be' ? are(f) : base}`;
    } else if (tense === 'future') {
      start = subject(v.fu[n]);
      en = `${f.en} will ${base}`;
    } else if (tense === 'going') {
      start = big(join(f.fr, ALLER[n])) + ' ' + (v.self ? join(f.se, v.inf) : v.inf);
      en = `${f.en} will ${PLAIN_WILL.includes(base) || PLAIN_VERBS.includes(v.id) ? base : 'be ' + ing(base)}`;
    } else if (tense === 'command') {
      const k = { tu: 0, nous: 1, vous: 2 }[f.fr];
      start = big(v.im[k]) + (v.self ? ['-toi', '-nous', '-vous'][k] : '');
      en = k === 1 ? `Let's ${base}` : big(base);
    } else {
      const kinds = Object.keys(MAYBE), turn = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0);
      const kind = i < 1 ? 'would' : HELPERS.includes(v.id) ? ['might', 'probably', 'will', 'would'][i - 1] : kinds[1 + (turn + i) % 6];
      const m = MAYBE[kind];
      if (kind === 'would') start = subject(v.co[n]);
      else start = big(join(f.fr, m.fr[n])) + (m.more || '') + ' ' + (v.self ? join(f.se, v.inf) : v.inf);
      en = `${f.en} ${kind === 'will' ? are(f) + ' ' : ''}${n === 2 && m.en3 || m.en} ${base}`;
    }

    const [mon, ma, mes] = f.my;
    rest = words(rest, { mon, ma, mes, me: f.se, moi: f.me, ...(you && { ton: 'mon', ta: 'ma', toi: 'moi' }) });
    tail = words(tail, { my: f.poss, myself: f.self, ...(you && { you: 'me', your: 'my' }) });
    const ends = v.id === 'chercher' ? null : ENDINGS.find(e => rest.startsWith(e[0]));
    if (ends) rest = rest.replace(ends[0], ends[f.who]);
    if (tense !== 'past') {
      const now = tense === 'present';
      rest = swap(rest, now ? NOW : LATER);
      tail = swap(tail, now ? NOW_EN : LATER_EN);
    }
    return { start, rest, text: `${start} ${rest}`.trim(), en: `${en} ${tail}`.trim() };
  }
  // The two voices, a man and a woman. "I" (and "tu" commands) has a recording by both, in audio/<voice>/. Every other
  // form has one recording, in audio/forms/<form>/, and each verb keeps the same speaker in all of them.
  const VOICES = { tom: false, lea: true }; // true: a woman
  const byAll = (tense, who) => who === 'je' || tense === 'command' && form(tense, who) === 'tu';
  const allowed = v => Object.keys(VOICES).filter(k => !(v.man && VOICES[k]));
  function speaker(v, tense, who, wish) {
    const can = allowed(v);
    if (byAll(tense, who)) return can.includes(wish) ? wish : can[0];
    return can[[...v.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % can.length];
  }
  // Where a sentence is recorded: [voice or "forms", folder, place in the recording]
  function clip(v, i, tense, who, voice) {
    const all = byAll(tense, who), folder = (all ? '' : form(tense, who) + '/') + tense, only = i < 0 && v.rest[0];
    return [all ? voice : 'forms', only ? folder + '/only' : folder, Math.max(i, 0)];
  }
  return { VOICES, allowed, byAll, speaker, clip, TENSES, FORMS, form, say };
})();
if (typeof module === 'object') module.exports = Grammar;
