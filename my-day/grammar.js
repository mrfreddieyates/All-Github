// Puts a verb into any tense and any form. The page uses it, and so does tools/build.py for the recordings.
// A verb in verbs.json has: start and rest (past, "je"), en (English, "I", past), base (the plain English verb of each
// en), only and onlybase (the same for the pronoun and verb alone), inf, self ("se" verbs), pp, pr/fu/co (present, future, conditional: je tu il nous vous ils), im (command: tu nous vous).
const Grammar = (() => {
  const TENSES = { past: 'Past', present: 'Present', future: 'Future', going: 'Future progressive', command: 'Command', conditional: 'Conditional', imperfect: 'Imperfect', subjunctive: 'Subjunctive', pluperfect: 'Past perfect', unreal: 'Past conditional' };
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
  // Every other sentence of the present is "je suis en train de marcher", "I am walking". French doesn't say that with these
  // verbs, or with a time or a number of times.
  const NOT_NOW = ['etre', 'avoir', 'savoir', 'pouvoir', 'vouloir', 'devoir', 'se-souvenir', 'venir', 'voir', 'trouver', 'entendre', 'rester', 'arriver', 'tomber', 'manquer',
    'comprendre', 'croire', 'oublier', 'perdre', 'recevoir', 'rencontrer', 'aimer', 'adorer', 'detester', 'preferer', 'garder', 'tenir', 'laisser', 'casser',
    'esperer', 'remarquer', 'attraper', 'reussir', 'accepter', 'refuser', 'promettre', 's-arreter', 'se-depecher', 'se-grouiller', 'kiffer', 'piger', 'capter',
    'zapper', 'paumer', 'degoter', 'choper', 'debarquer', 'se-poser'];
  const TIMED = /heure|midi|minuit|\btôt|\btard|matin|ce soir|hier|semaine|fois|avant|après (le |la |l')?(café|sport|déjeuner|dîner|travail|match|film)|deux ans|un mois|année|minutes|jours|premier coup|sans dîner|vite$|cravate|chapeau|retard|week-end|dimanche|samedi|vacances/;
  // Which of the five sentences say it: the second and fourth, or the third and fifth if those fit better
  function progressive(v) {
    if (v.expr || NOT_NOW.includes(v.id)) return [];
    const [a, b] = [[1, 3], [2, 4]].map(two => two.filter(i => !TIMED.test(v.rest[i])));
    return b.length > a.length ? b : a;
  }
  // "I could be able to" makes no sense, so these verbs skip could, should and hope
  const HELPERS = ['pouvoir', 'devoir', 'vouloir', 'savoir', 'esperer'];
  // Mix: a helping verb and a second verb, "je veux marcher", "I want to walk". The tense of such a sentence is "mix-want".
  // French, English, picture, how it works, and the second verbs that go with it. The first 8 come up most often, then the next 12, then the last 20.
  // ing: "I feel like walking". past: "I just walked". often: "I like to walk in the evening". untimed: no "I just left at eight".
  // After a change here, run tools/build.py for the recordings.
  const ANY = 'marcher parler conduire manger lire travailler dormir voyager aider appeler acheter cuisiner danser chanter jouer nager courir apprendre etudier ecrire ecouter regarder sortir partir rentrer visiter nettoyer ranger payer boire aller faire se-reposer se-promener laver prendre';
  const MIX = {
    want: ["Je veux", "I want to", 'wrapped-gift', '', ANY],
    have: ["Je dois", "I have to", 'spiral-calendar', '', ANY],
    can: ["Je peux", "I can", 'mechanical-arm', '', ANY],
    like: ["J'aime", "I like to", 'red-heart', 'often', ANY],
    need: ["J'ai besoin de", "I need to", 'red-exclamation-mark', '', ANY],
    know: ["Je sais", "I know how to", 'light-bulb', 'untimed', 'conduire lire parler danser chanter jouer nager cuisiner ecrire faire skier reparer dessiner peindre nettoyer ecouter'],
    feel: ["J'ai envie de", "I feel like", 'thought-balloon', 'ing', ANY],
    just: ["Je viens de", "I just", 'check-mark-button', 'past untimed', ANY],
    must: ["Il faut", "It is necessary to", 'police-car-light', '', 'marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    prefer: ["Je préfère", "I prefer to", 'balance-scale', 'often', 'marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    love: ["J'adore", "I love to", 'sparkling-heart', 'often', 'marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    hope: ["J'espère", "I hope to", 'four-leaf-clover', '', 'partir voyager gagner visiter dormir apprendre acheter sortir danser conduire travailler rentrer'],
    try: ["J'essaie de", "I am trying to", 'bullseye', '', 'dormir lire etudier parler courir manger nager ecrire apprendre cuisiner jouer travailler'],
    begin: ["Je commence à", "I am starting to", 'play-button', 'untimed', 'marcher parler conduire manger lire travailler danser chanter nager courir cuisiner etudier ecrire jouer'],
    "go-on": ["Je continue à", "I continue to", 'repeat-button', 'untimed', 'marcher parler conduire manger lire travailler danser chanter nager courir cuisiner etudier ecrire jouer'],
    stop: ["J'arrête de", "I stop", 'stop-sign', 'ing untimed', 'marcher parler conduire manger lire travailler danser chanter nager courir cuisiner etudier ecrire jouer'],
    finish: ["Je finis de", "I finish", 'chequered-flag', 'ing untimed', 'manger lire travailler cuisiner etudier ecrire nettoyer ranger laver peindre reparer parler'],
    learn: ["J'apprends à", "I am learning to", 'books', 'untimed', 'conduire lire parler danser chanter jouer nager cuisiner ecrire skier reparer dessiner'],
    forget: ["J'oublie de", "I forget to", 'red-question-mark', 'often', 'payer acheter appeler manger nettoyer ranger etudier prendre laver faire boire ecrire'],
    used: ["J'avais l'habitude de", "I used to", 'hourglass-done', 'often', 'voyager marcher parler conduire manger lire travailler danser chanter nager courir cuisiner etudier sortir ecrire partir'],
    hate: ["Je déteste", "I hate to", 'broken-heart', 'often', 'nettoyer ranger marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    decide: ["Je décide de", "I decide to", 'compass', '', 'marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    manage: ["Je réussis à", "I manage to", 'trophy', '', 'dormir conduire parler nager skier reparer cuisiner sortir partir jouer courir ecrire'],
    think: ["Je pense", "I am thinking of", 'brain', 'ing', 'partir sortir voyager acheter visiter rentrer apprendre travailler cuisiner conduire appeler payer'],
    afraid: ["J'ai peur de", "I am afraid to", 'ghost', '', 'conduire voyager nager partir sortir skier parler danser chanter courir appeler rentrer'],
    wait: ["J'ai hâte de", "I can't wait to", 'balloon', '', 'partir voyager manger dormir rentrer visiter danser sortir skier apprendre nager jouer'],
    time: ["J'ai le temps de", "I have time to", 'alarm-clock', '', 'lire manger dormir cuisiner marcher etudier ranger ecrire sortir jouer courir appeler'],
    refuse: ["Je refuse de", "I refuse to", 'no-entry', '', 'payer marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    choose: ["Je choisis de", "I choose to", 'ballot-box-with-ballot', '', 'marcher parler conduire manger lire travailler danser chanter voyager nager courir cuisiner etudier sortir ecrire partir'],
    dare: ["J'ose", "I dare to", 'fire', '', 'parler chanter danser conduire nager sortir skier partir voyager appeler courir jouer'],
    plan: ["Je compte", "I plan to", 'world-map', '', 'partir sortir voyager acheter visiter rentrer apprendre travailler cuisiner conduire appeler payer'],
    agree: ["J'accepte de", "I agree to", 'handshake', '', 'payer aider conduire travailler cuisiner partir sortir parler chanter nettoyer jouer danser'],
    dream: ["Je rêve de", "I dream of", 'rainbow', 'ing', 'voyager partir danser chanter visiter conduire nager skier dormir jouer apprendre acheter'],
    avoid: ["J'évite de", "I avoid", 'shield', 'ing often', 'conduire sortir parler manger boire payer courir travailler cuisiner acheter appeler regarder'],
    promise: ["Je promets de", "I promise to", 'ring', '', 'etudier aider ranger nettoyer travailler appeler ecrire payer lire cuisiner rentrer ecouter'],
    ready: ["Je suis prêt(e) à", "I am ready to", 'rocket', '', 'partir sortir manger travailler danser chanter conduire voyager courir jouer nager apprendre'],
    obliged: ["Je suis obligé(e) de", "I am obliged to", 'chains', '', 'payer partir travailler nettoyer ranger rentrer cuisiner etudier conduire manger sortir marcher'],
    allowed: ["J'ai le droit de", "I am allowed to", 'passport-control', '', 'sortir conduire parler danser chanter partir jouer manger boire regarder voyager dormir'],
    trouble: ["J'ai du mal à", "I have trouble", 'mountain', 'ing often', 'dormir lire parler conduire ecrire courir etudier nager travailler apprendre skier manger'],
    might: ["Je risque de", "I might", 'game-die', '', 'tomber perdre oublier pleurer dormir payer casser arriver']
  };
  // The imperfect is the "nous" form of the present without -ons and these endings. The subjunctive is the "ils" form without
  // -ent, and the imperfect for nous and vous.
  const AIS = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
  const imperfect = (v, n) => {
    const stem = v.inf === 'être' ? 'ét' : v.pr[3].slice(0, -3);
    return (n === 3 || n === 4 ? stem.replace(/ge$/, 'g').replace(/ç$/, 'c') : stem) + AIS[n];
  };
  const SUBJ = {
    'être': ['sois', 'sois', 'soit', 'soyons', 'soyez', 'soient'], avoir: ['aie', 'aies', 'ait', 'ayons', 'ayez', 'aient'],
    faire: ['fasse', 'fasses', 'fasse', 'fassions', 'fassiez', 'fassent'], aller: ['aille', 'ailles', 'aille', 'allions', 'alliez', 'aillent'],
    savoir: ['sache', 'saches', 'sache', 'sachions', 'sachiez', 'sachent'], pouvoir: ['puisse', 'puisses', 'puisse', 'puissions', 'puissiez', 'puissent'],
    vouloir: ['veuille', 'veuilles', 'veuille', 'voulions', 'vouliez', 'veuillent']
  };
  const subjunctive = (v, n) => SUBJ[v.inf]?.[n] || (n === 3 || n === 4 ? imperfect(v, n) : v.pr[5].slice(0, -3) + ['e', 'es', 'e', , , 'ent'][n]);
  // The imperfect of these is "I knew" and "I wanted", not "I used to know"
  const STEADY = ['be', 'know', 'want', 'like', 'love', 'hate', 'believe', 'prefer', 'understand', 'hope', 'agree', 'belong', 'care', 'look'];
  // What makes a subjunctive, by sentence. Nobody has to fall or has to lose, so those are only possible
  const POSSIBLY = ['choper', 'capter', 'entendre', 'remarquer', 'bouffer', 'debarquer', 'etre', 'avoir', 'pouvoir', 'vouloir', 'devoir', 'se-souvenir', 'tomber', 'casser', 'croire', 'oublier', 'perdre', 'recevoir', 'aimer', 'adorer', 'detester', 'preferer', 'esperer', 'pleurer', 'crier',
    's-endormir', 'kiffer', 'piger', 'zapper', 'paumer', 'bousiller', 'gueuler', 'chialer', 'flipper', 'se-planter', 'galerer', 'glander', 'claquer', 'picoler', 'delirer', 'bruler', 'cramer', 'bailler',
    'x-avoir-un-coup-de-foudre', 'x-faire-la-tete', 'x-prendre-la-mouche', 'x-mettre-les-pieds-dans-le-plat', 'x-donner-ma-langue-au-chat', 'x-passer-une-nuit-blanche'];
  const MUST = ['Il faut', 'Il vaut mieux', 'Il est possible', 'Il faut', 'Il est possible'];
  // The English after "have", where it is not the simple past
  const DONE = { be: 'been', blow: 'blown', break: 'broken', choose: 'chosen', come: 'come', do: 'done', draw: 'drawn', drink: 'drunk', drive: 'driven', eat: 'eaten', fall: 'fallen', forget: 'forgotten', get: 'gotten', give: 'given',
    go: 'gone', know: 'known', run: 'run', see: 'seen', sing: 'sung', speak: 'spoken', swim: 'swum', take: 'taken', throw: 'thrown', wake: 'woken', wear: 'worn', write: 'written' };
  const mixed = tense => tense.startsWith('mix');
  const mixVerbs = tense => MIX[tense.slice(4)][4].split(' ');
  // The helping verbs, as bubbles for the middle of the web. group: 0, 1 or 2.
  const helpers = Object.entries(MIX).map(([k, m], i) => ({ id: 'mix-' + k, help: k, group: i < 8 ? 0 : i < 20 ? 1 : 2, topic: 'feel', pic: [m[2]], pics: [], next: [], rest: ['', '', '', '', ''] }));
  const ENDINGS = [ // man, woman, men or a mixed group, women
    ['tout seul', 'toute seule', 'tous seuls', 'toutes seules'], ['seul', 'seule', 'seuls', 'seules'],
    ['très fatigué', 'très fatiguée', 'très fatigués', 'très fatiguées'], ['tout habillé', 'tout habillée', 'tout habillés', 'tout habillées'],
    ['comme un fou', 'comme une folle', 'comme des fous', 'comme des folles'], ['très occupé', 'très occupée', 'très occupés', 'très occupées'],
    ['surpris', 'surprise', 'surpris', 'surprises'], ['content', 'contente', 'contents', 'contentes'], ['malade hier', 'malade hier', 'malades hier', 'malades hier'],
    ['malade', 'malade', 'malades', 'malades'], ['amoureux', 'amoureuse', 'amoureux', 'amoureuses']
  ];
  const LATER = [['hier soir', 'ce soir'], ['hier', 'demain'], ['la semaine dernière', 'la semaine prochaine'], ['ce matin', 'demain matin']];
  const NOW = [['hier soir', 'ce soir'], ['hier', "aujourd'hui"], ['la semaine dernière', 'cette semaine']];
  const LATER_EN = [['last night', 'tonight'], ['yesterday', 'tomorrow'], ['last week', 'next week'], ['this morning', 'tomorrow morning'], ['came next', 'comes next']];
  const OFTEN = [['hier soir', 'le soir'], ['hier', 'souvent'], ['la semaine dernière', 'chaque semaine'], ['ce matin', 'le matin'], ['samedi soir', 'le samedi soir']];
  const OFTEN_EN = [['last night', 'in the evening'], ['yesterday', 'often'], ['last week', 'every week'], ['this morning', 'in the morning'], ['Saturday night', 'on Saturday nights']];
  const NOW_EN = [['last night', 'tonight'], ['yesterday', 'today'], ['last week', 'this week'], ['came next', 'comes next']];

  const join = (a, b) => /^[aeiouyhâàéèêîôûœ]/i.test(b) && /^(je|me|te|se|de)$/i.test(a) ? a.slice(0, -1) + "'" + b : a + ' ' + b;
  const swap = (s, pairs) => { const p = pairs.find(([a]) => (' ' + s + ' ').includes(' ' + a + ' ')); return p ? (' ' + s + ' ').replace(' ' + p[0] + ' ', ' ' + p[1] + ' ').trim() : s };
  const words = (s, map) => s.replace(/\p{L}+/gu, w => Object.hasOwn(map, w) ? map[w] : w);
  const big = s => s[0].toUpperCase() + s.slice(1);
  const he = b => b === 'be' ? 'is' : b === 'have' ? 'has' : /(s|sh|ch|x|z|o)$/.test(b) ? b + 'es' : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'ies' : b + 's';
  const ing = b => /ie$/.test(b) ? b.slice(0, -2) + 'ying' : /[^eoy]e$/.test(b) ? b.slice(0, -1) + 'ing' : /^(qu|[^aeiou]*)[aeiou][^aeiouwxy]$/.test(b) ? b + b.slice(-1) + 'ing' : b + 'ing';
  const are = f => f.at === 0 ? 'am' : f.at === 2 ? 'is' : 'are';

  // Commands exist only for tu, nous and vous. Mix has only "I" for now.
  const form = (tense, who) => mixed(tense) || /-mix-/.test(tense) ? 'je' : tense === 'command' && !['nous', 'vous'].includes(who) ? 'tu' : who;

  // start: the pronoun and verb. rest: the noun or adverb. en: the English.
  // i: which of the five sentences, or -1 for the pronoun and verb alone.
  // woman: a woman says "I", or is told what to do: "je suis allée"
  function say(v, i, tense = 'past', who = 'je', woman = false) {
    if (made(v, tense)) return isAnswer(tense) ? say(v, i, time(tense), who, woman) : wonder(v, i, time(tense), form(tense, who));
    if (talk(tense)) return ask(v, i, tense, form('present', who));
    const as = FORMS[form(tense, who)], f = woman && as.at < 2 ? { ...as, who: 1 } : as, n = f.at, you = f.poss === 'your';
    const [mixFr, mixEn, , how, ] = MIX[v.help || tense.slice(4)] || [], lead = mixFr?.replace('(e)', woman ? 'e' : '');
    if (v.help) return { start: lead, rest: '', text: lead, en: mixEn };
    if (i > 0 && how?.includes('untimed') && TIMED.test(v.rest[i])) i = 0;
    if (v.expr && i < 0) i = 0; // an expression is never cut
    let rest = i < 0 ? '' : v.rest[i], start, en;
    const two = ['past', 'pluperfect', 'unreal', 'going'].includes(tense) || tense === 'present' && progressive(v).includes(i);
    const again = v.expr && two && /^(encore|presque) /.exec(rest)?.[1], early = again ? ' ' + again : ''; // "J'ai encore eu raison"
    if (again) rest = rest.slice(again.length + 1);
    const subject = verb => big(v.self ? f.fr + ' ' + join(f.se, verb) : join(f.fr, verb));
    const [past, ...more] = (i < 0 ? v.only : v.en[i]).split(' ').slice(1), base = i < 0 ? v.onlybase : v.base[i];
    let tail = more.join(' ');
    // The imperfect is "I was walking" and "I used to walk" in turns; the second one with a time or with a verb like "know"
    const usual = tense === 'imperfect' && (i % 2 === 1 || v.state || PLAIN_WILL.includes(base) || PLAIN_VERBS.includes(v.id) || NOT_NOW.includes(v.id) || i > 0 && TIMED.test(v.rest[i]));

    if (lead) {
      const second = v.self ? join(f.se, v.inf) : v.inf;
      start = lead.endsWith(' de') ? lead.slice(0, -2) + join('de', second) : `${lead} ${second}`;
      en = `${mixEn} ${how.includes('ing') ? ing(base) : how.includes('past') ? past : base}`;
    } else if (['past', 'pluperfect', 'unreal'].includes(tense)) {
      const etre = v.self || / suis /.test(v.start);
      const agree = etre && !(v.self && /^(les |la barbe|le visage|compte )/.test(rest));
      const pp = v.pp + (agree ? ['', 'e', v.pp.endsWith('s') ? '' : 's', 'es'][f.who] : '');
      const helper = tense === 'past' ? (etre ? ETRE : AVOIR)[n] : (etre ? tense === 'unreal' ? 'ser' : 'ét' : tense === 'unreal' ? 'aur' : 'av') + AIS[n];
      start = subject(helper) + early + ' ' + pp;
      en = tense === 'past' ? `${f.en} ${past === 'was' && (n === 1 || n > 2) ? 'were' : past}` : `${f.en} ${tense === 'unreal' ? 'would have' : 'had'} ${DONE[base] || past}`;
    } else if (tense === 'imperfect') {
      start = subject(imperfect(v, n));
      en = `${f.en} ${base === 'be' ? n === 0 || n === 2 ? 'was' : 'were' : v.state || STEADY.includes(base) || PLAIN_VERBS.includes(v.id) ? past : usual ? 'used to ' + base : (n === 0 || n === 2 ? 'was ' : 'were ') + ing(base)}`;
    } else if (tense === 'subjunctive') {
      const k = v.state && v.id !== 'x-faire-attention' || POSSIBLY.includes(v.id) || /^x-(tomber|perdre)/.test(v.id) ? 2 : Math.max(i, 0), verb = subjunctive(v, n), own = v.self ? f.fr + ' ' + join(f.se, verb) : join(f.fr, verb);
      start = `${MUST[k]} ${/^[ie]/.test(own) ? "qu'" : 'que '}${own}`;
      en = `${f.en} ${k === 1 ? 'had better' : k % 2 || !k ? n === 2 ? 'has to' : 'have to' : 'might'} ${base}`;
    } else if (tense === 'present' && progressive(v).includes(i)) {
      start = `${big(join(f.fr, ETRE[n]))}${early} en train ${join('de', v.self ? join(f.se, v.inf) : v.inf)}`;
      en = `${f.en} ${are(f)} ${ing(base)}`;
    } else if (tense === 'present' || tense === 'command' && !v.im) {
      start = subject(v.pr[n]);
      en = `${f.en} ${n === 2 ? he(base) : base === 'be' ? are(f) : base}`;
    } else if (tense === 'future') {
      start = subject(v.fu[n]);
      en = `${f.en} will ${base}`;
    } else if (tense === 'going') {
      start = big(join(f.fr, ALLER[n])) + early + ' ' + (v.self ? join(f.se, v.inf) : v.inf);
      en = `${f.en} will ${v.state || PLAIN_WILL.includes(base) || PLAIN_VERBS.includes(v.id) ? base : 'be ' + ing(base)}`;
    } else if (tense === 'command') {
      const k = { tu: 0, nous: 1, vous: 2 }[f.fr];
      start = big(v.im[k]) + (v.self ? ['-toi', '-nous', '-vous'][k] : '');
      en = k === 1 ? `Let's ${base}` : big(base);
    } else {
      const kinds = Object.keys(MAYBE), turn = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0);
      const kind = i < 1 ? 'would' : v.state || v.calm || HELPERS.includes(v.id) ? ['might', 'probably', 'will', 'would'][i - 1] : kinds[1 + (turn + i) % 6];
      const m = MAYBE[kind];
      if (kind === 'would') start = subject(v.co[n]);
      else start = big(join(f.fr, m.fr[n])) + (m.more || '') + ' ' + (v.self ? join(f.se, v.inf) : v.inf);
      en = `${f.en} ${kind === 'will' ? are(f) + ' ' : ''}${n === 2 && m.en3 || m.en} ${base}`;
    }

    const [mon, ma, mes] = f.my;
    rest = words(rest, { mon, ma, mes, me: f.se, moi: f.me, ...(you && { ton: 'mon', ta: 'ma', toi: 'moi' }) });
    tail = words(tail, { my: f.poss, myself: f.self, ...(you && { you: 'me', your: 'my' }) });
    tail = tail.replace(/behind (me|you)$/, 'behind ' + ({ he: 'him', she: 'her', we: 'us', they: 'them', you: 'you' }[f.en.toLowerCase()] || 'me'));
    const ends = v.id === 'chercher' ? null : ENDINGS.find(e => rest.startsWith(e[0]));
    if (ends) rest = rest.replace(ends[0], ends[f.who]);
    if (!['past', 'pluperfect', 'unreal'].includes(tense) && !(tense === 'imperfect' && !usual) && !how?.includes('past')) {
      const now = tense === 'present', often = usual || how?.includes('often');
      rest = swap(rest, often ? OFTEN : now ? NOW : LATER);
      tail = swap(tail, often ? OFTEN_EN : now ? NOW_EN : LATER_EN);
      if (usual) {
        rest = rest.replace(/^dimanche$/, 'le dimanche').replace(/\bce soir\b/, 'le soir').replace(/\bcette fois\b/, 'chaque fois').replace(/\bcette semaine\b/, 'chaque semaine');
        tail = tail.replace(/on Sunday$/, 'on Sundays').replace(/\btonight\b/, 'in the evening').replace(/\bthis time\b/, 'every time').replace(/\bthis week\b/, 'every week');
      }
    }
    return { start, rest, text: `${start} ${rest}`.trim(), en: `${en} ${tail}`.trim() };
  }
  // Questions (tools/questions.txt): v.ask has [question, English, answer, English], written for "tu" and "je".
  // The answer is in the chosen form. "I" is asked with "you", "you" with "I" ("Where am I walking?") and "we" with
  // "you all"; the others ask and answer about the same person. One voice asks, the other answers.
  // tense: "ask" or "answer" for the present, "ask-past" and so on for the others in ASKED
  const ASKED = ['present', 'past', 'going', 'conditional', 'future'];
  const talk = tense => /^(ask|answer)/.test(tense), time = tense => tense.replace(/^(ask|answer)-?/, '') || 'present', isAnswer = tense => tense.startsWith('answer');
  const ASKER = { je: 'tu', tu: 'je', nous: 'vous', vous: 'nous' };
  const er = s => ['e', 'es', 'e', 'ons', 'ez', 'ent'].map(e => s + e);
  const ALSO = [ETRE, ['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent'], er('travaill'), er('aim'), ...['ét', 'travaill', 'aim'].map(s => AIS.map(e => s + e))];
  // The questions a form has: those with "you and me" in them are only for "I"
  const asks = (v, who, when = 'present') => v.expr || mixed(when) ? wonders(v, when, who) : [...v.ask[when].keys()].filter(i => who === 'je' || !/ (toi|moi|te) |^Qui (a |va )?travaill/.test(v.ask[when][i].join(' ')));
  function ask(v, i, tense, who) {
    const about = isAnswer(tense), when = time(tense), from = about ? 'je' : 'tu', to = FORMS[about ? who : ASKER[who] || who], old = FORMS[from];
    let [text, en] = v.ask[when][i].slice(about ? 2 : 0);
    // "I" and "you" are the two speakers, so whoever the sentence is about gives the ending
    const woman = to.at > 1 ? to.who : +VOICES[speaker(v, who === 'je' ? 'answer' : 'ask')];
    text = text.replace(/\b(seul|fatigué|malade)(?!\p{L})/u, w => w + (w === 'malade' ? ['', '', 's', 's'] : ['', 'e', 's', 'es'])[woman]);
    if (when === 'past' && v.start.startsWith('Je suis')) text = text.replace(new RegExp(` ${v.pp}(?= )| ${v.pp}$`), w => w + ['', 'e', 's', 'es'][woman]);
    let start = '';
    if (to !== old) {
      const verb = [{ present: v.pr, past: v.start.startsWith('Je suis') ? ETRE : AVOIR, going: ALLER, conditional: v.co, future: v.fu }[when], v.pr, ...ALSO], conj = w => verb.find(t => t[old.at] === w)?.[to.at];
      const mine = old.my.map((w, k) => [w, to.my[k]]);
      text = text.replace(/(^|[ ,])(?:(qu)e )?(je |j'|tu )(ne |n')?(\p{L}+)/giu, (all, gap, que, s, ne, w) => {
        const form = conj(w);
        if (!form) return all;
        const vowel = /^[aeéêiouh]/.test(form), part = ne ? `${to.fr} ${vowel ? "n'" : 'ne '}${form}` : join(to.fr, form);
        const front = que ? (/^[ie]/.test(to.fr) ? "qu'" : 'que ') : '';
        return gap + front + (/^[A-Z]/.test(s) ? big(part) : part);
      }).replace(/parce que (?=[ie]l)/, "parce qu'");
      for (const [a, b] of mine) text = text.replace(new RegExp(`(^|[ ])${a}(?= )`, 'g'), `$1${b}`);
      const I = to.fr === 'je' ? 'I' : to.en.toLowerCase(), does = b => b === 'was' ? to.at === 1 || to.at > 2 ? 'were' : b : when === 'past' || /^(will|would|did)$/.test(b) ? b : to.at === 2 ? he(b) : b;
      en = about
        ? en.replace(/\bI (\w+)/g, (_, b) => `${I} ${b === 'am' ? are(to) : does(b)}`)
        : en.replace(/\b(are|do|have|can|did|will|would) you\b/gi, (_, a) => {
          const low = a.toLowerCase(), b = low === 'are' ? are(to) : low === 'can' ? low : does(low);
          return `${/^[A-Z]/.test(a) ? big(b) : b} ${I}${who === 'nous' ? ' all' : ''}`;
        });
      en = big(en.replace(about ? /\bmy\b/g : /\byour\b/g, to.poss));
    }
    if (about) start = text.match(new RegExp(`^((?:Oui|Non|Moi), )?(${to.fr} (?:ne )?|${to.fr} n'|j')\\S+( pas)?`, 'i'))[0];
    return { start, rest: text.slice(start.length).trim(), text, en };
  }
  // Expressions and Mix make their questions from their five sentences, so the answer on the fourth tap is one of those:
  // "J'ai pris un verre au café" answers "Où est-ce que tu as pris un verre ?". What a sentence adds to the first one picks the question.
  const made = (v, tense) => talk(tense) && (!!v.expr || mixed(time(tense)));
  const PLACE = /\b(bureau|travail|restaurant|café|cinéma|marché|maison|école|magasin|parc|plage|mer|jardin|cuisine|salon|chambre|rue|ville|gare|Paris|Lyon|Nice|forêt|lit|train|bus|métro|hôtel|bibliothèque|montagne|classe|fête|terrasse|boulangerie|musée|frigo|port|campagne|scène|karaoké|autoroute|lac|piscine|stade|canapé|chez|scène|quartier|place|cave)(?!\p{L})/u;
  const PERSON = /\b(Paul|ami|amis|amie|mère|père|frère|sœur|cousine?s?|chef|équipe|voisine?|enfants|bébé|famille|collègues?|client|parents|grand-mère|grand-père|vendeur|professeur|fils|fille|eux|docteur|cousins|médecin)(?!\p{L})/u;
  function wonderAbout(v, i, when, who, woman) { // the kind of question, and the sentence without what it asks for
    const all = say(v, i, when, who, woman), core = say(v, 0, when, who, woman), same = i > 0 && all.text.startsWith(core.text + ' ') && all.en.startsWith(core.en + ' ');
    const more = same ? all.text.slice(core.text.length + 1) : '', en = same ? all.en.slice(core.en.length + 1) : '';
    const kind = !same ? '' : /^(à cause)/.test(more) ? 'why'
      : /^(pendant )?(une|deux|trois|dix|huit|toute?) (demi-heure|heures?|minutes|semaine|ans|la (nuit|journée|soirée|semaine|matinée)|l'année)$/.test(more) && /^(for|all) /.test(en) ? 'long'
      : /^avec /.test(more) && /^with /.test(en) && PERSON.test(more) ? 'whom'
      : /^(ce (matin|soir)|demain|aujourd'hui|hier|le (matin|soir)|à (\p{L}+ heures|midi|minuit)$|avant |après |pendant |en (été|mai|juin)$|au (dernier moment|dîner)$|(cette|la) semaine)/u.test(more) ? 'when'
      : /^(au|à|dans|sur|sous|devant|chez|en|près|jusqu)/.test(more) && /^(at|in|on|to|by|near|under|from) /.test(en) && PLACE.test(more) && !PERSON.test(more) ? 'where' : '';
    return { kind, s: kind ? core : all };
  }
  // Three questions each: yes or no first, then the ones with a question word
  function wonders(v, when, who) {
    const text = i => wonder(v, i, when, form(when, who)).text, list = [0], kinds = [''];
    const some = [1, 2, 3, 4].map(i => [i, wonderAbout(v, i, when, form(when, who)).kind]);
    const never = !mixed(when) ? [] : MIX[when.slice(4)][3].includes('untimed') ? ['long', 'when'] : /want|can|need|have|must|feel/.test(when) ? [] : ['long'];
    for (const [i, kind] of some) if (list.length < 3 && kind && !never.includes(kind) && !kinds.includes(kind)) { list.push(i); kinds.push(kind) }
    for (const [i, kind] of some) if (list.length < 3 && !kind && !list.some(j => text(j) === text(i))) list.push(i);
    return list;
  }
  const you = w => ({ ai: 'as', suis: 'es' })[w] || (/e$/.test(w) ? w + 's' : w);
  function wonder(v, i, when, who) {
    const mix = mixed(when), to = mix ? 'je' : ASKER[who] || who, answerer = speaker(v, when, who);
    const woman = !!(who === 'tu' ? !VOICES[answerer] : VOICES[answerer]), { kind, s } = wonderAbout(v, i, when, to, woman);
    let { text, en } = s;
    if (mix) {
      text = words(text.replace(/^(?:Je |J')(\p{L}+)/u, (_, w) => 'Tu ' + you(w)).replace(/ me (?=\p{L})/u, ' te ').replace(/ m'/, " t'"), { mon: 'ton', ma: 'ta', mes: 'tes', moi: 'toi' });
      en = words(en, { my: 'your', myself: 'yourself', me: 'you' }).replace(/^I can't wait to/, 'You are excited to').replace(/^I might/, 'You are likely to').replace(/^I am /, 'You are ').replace(/^I /, 'You ').replace(/^You used to/, 'You did use to');
      if (when === 'mix-just') en = `You did just ${v.base[kind ? 0 : i]} ${en.split(' ').slice(3).join(' ')}`.trim();
    }
    const [subject, verb, ...rest] = en.split(' '), I = subject === 'I' ? 'I' : subject.toLowerCase() + (who === 'nous' ? ' all' : '');
    const to3 = { ...FORMS[to], at: mix ? 1 : FORMS[to].at }, base = v.base[kind ? 0 : i];
    en = subject === 'It' || /^(am|are|is|was|were|will|would|could|should|might|can|did)$/.test(verb) ? `${verb} ${I} ${rest.join(' ')}`
      : mix ? `do ${I} ${verb} ${rest.join(' ')}` : `${when === 'past' ? 'did' : to3.at === 2 ? 'does' : 'do'} ${I} ${base} ${rest.join(' ')}`;
    const [fr, ask] = { why: ['Pourquoi', 'Why'], long: ['Combien de temps', 'How long'], whom: ['Avec qui', 'Who'], when: ['Quand', 'When'], where: ['Où', 'Where'], '': ['', ''] }[kind];
    text = text[0].toLowerCase() + text.slice(1);
    const est = /^[ie]/.test(text) ? "est-ce qu'" : 'est-ce que ';
    text = big(`${fr} ${est}${text} ?`.trim());
    en = big(`${ask} ${en.trim()}${kind === 'whom' ? ' with' : ''}?`.trim());
    return { start: '', rest: text, text, en };
  }
  // The two voices, a man and a woman. "I" (and "tu" commands) has a recording by both, in audio/<voice>/. Every other
  // form has one recording, in audio/forms/<form>/, and each verb keeps the same speaker in all of them.
  const VOICES = { tom: false, lea: true }; // true: a woman
  const byAll = (tense, who, v) => !v.expr && !mixed(tense) && !talk(tense) && (who === 'je' || tense === 'command' && form(tense, who) === 'tu');
  const allowed = v => Object.keys(VOICES).filter(k => !(v.man && VOICES[k]));
  function speaker(v, tense, who, wish) {
    const can = allowed(v);
    if (made(v, tense)) { const by = speaker(v, time(tense), who, wish); return isAnswer(tense) ? by : Object.keys(VOICES).find(k => k !== by) }
    if (talk(tense)) return Object.keys(VOICES)[(v.id.length + !isAnswer(tense)) % 2];
    if (byAll(tense, who, v)) return can.includes(wish) ? wish : can[0];
    if (v.turn !== undefined) return can[v.turn % can.length];
    return can[[...v.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % can.length];
  }
  // An expression (tools/expressions.txt) has the tables of its verb and one speaker for all its forms, in audio/forms/.
  // Where a sentence is recorded: [voice or "forms", folder, place in the recording]
  function clip(v, i, tense, who, voice) {
    if (made(v, tense)) return isAnswer(tense) ? clip(v, i, time(tense), who, voice) : ['forms', form(tense, who) + '/' + tense, asks(v, who, time(tense)).indexOf(i)];
    if (talk(tense)) return ['forms', form('present', who) + '/' + tense, asks(v, form('present', who), time(tense)).indexOf(i)];
    const all = byAll(tense, who, v), folder = (all ? '' : form(tense, who) + '/') + (v.help ? v.id : tense), only = i < 0 && v.rest[0] && !v.expr, k = tense === 'present' ? progressive(v).indexOf(i) : -1;
    if (k >= 0) return [all ? voice : 'forms', folder + '/now', k];
    return [all ? voice : 'forms', only ? folder + '/only' : folder, v.help ? 0 : Math.max(i, 0)];
  }
  return { ASKED, asks, VOICES, allowed, byAll, speaker, clip, progressive, helpers, mixVerbs, TENSES, FORMS, form, say };
})();
if (typeof module === 'object') module.exports = Grammar;
