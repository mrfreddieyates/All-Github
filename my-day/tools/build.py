#!/usr/bin/env python3
"""Builds the "My day" page's data from verbs.txt, slang.txt, related.txt, topics.txt, pictures.txt, links.txt and forms.json.

  python3 build.py ICONS.JSON    writes ../verbs.json, ../links.json, ../times.json, ../img/*.svg and ../audio/  (needs node and ffmpeg)

ICONS.JSON is package/icons.json from the npm package @iconify-json/fluent-emoji-flat
(Microsoft Fluent Emoji, MIT licence). forms.json holds the verb tables, made with the Python package verbecc.
../grammar.js puts the sentences together, so the recordings and the page always say the same thing.
Voices: a woman, lea (Siwis from Kokoro-82M), and a man, tom (from Piper). Both are free and open source. Never ElevenLabs. Setup:
  pip install kokoro-onnx piper-tts numpy; put kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in /opt/kokoro/ as kokoro.onnx and voices.bin; mkdir -p /opt/piper/tom
  curl -sSfL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-tom-medium.tar.bz2 | tar xj -C /opt/piper/tom --strip-components=1
Add a voice's name (tom or lea) after ICONS.JSON to record only that one.
Each verb has one MP3 per tense and form with its five sentences. If its first sentence has more than the pronoun and verb,
TENSE/only/ also has those two alone. "I" ("you" for commands) is in ../audio/VOICE/TENSE/, by both voices. The other
forms are in ../audio/forms/FORM/TENSE/, each verb by one of them. links.mp3 has the linking words.
../times.json says how many seconds each sentence lasts. There are GAP seconds before each one. Delete an MP3 to record it again.
"""
import json, os, re, subprocess, sys, unicodedata
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
VOICES = ['tom', 'lea']  # Tom is Piper's, Léa is Siwis, Kokoro's only French voice
PACE = .95
# Verbs that only the men's voices say: the beard
MAN = ['se raser']
# Words the voice reads wrongly, spelled the way they sound
SOUND = [('e-mail', 'imèle'), ('football', 'foutebol'), ('pull', 'pule'), ('week-end', 'ouikène'), ('parking', 'parkigne'), ('assieds', 'assié')]
GAP, RATE = .4, 24000
voices = {}


def slug(s):
    return re.sub('[^a-z]+', '-', unicodedata.normalize('NFD', s.replace('œ', 'oe')).encode('ascii', 'ignore').decode()).strip('-')


def texts():
    verbs = []
    for name in ('verbs', 'slang'):
        for l in open(f'{HERE}/{name}.txt', encoding='utf-8'):
            if l[0] == '#':
                continue
            p = l.strip().split('|')
            v, _, usual = p[0].partition(' = ')
            more = [x.split(' = ') for x in p[6:]]
            verbs.append({'id': slug(v), 'v': v, 'pic': p[2].split(','), 'start': p[3], 'rest': [p[4]] + [a for a, _ in more], 'en': [p[5]] + [b for _, b in more]})
            if usual:
                verbs[-1]['usual'] = usual
    return verbs


# Past to plain form, for the English. Regular verbs need no entry.
PLAIN = dict(x.split(':') for x in """ate:eat blew:blow bought:buy broke:break brought:bring built:build came:come caught:catch chose:choose cut:cut
did:do drank:drink drew:draw drove:drive dug:dig fed:feed fell:fall felt:feel forgot:forget found:find gave:give got:get had:have heard:hear held:hold hit:hit
hung:hang kept:keep knew:know left:leave lent:lend let:let lit:light lost:lose made:make met:meet paid:pay put:put quit:quit ran:run read:read said:say sang:sing
sat:sit saw:see sent:send set:set slept:sleep sold:sell spent:spend spoke:speak swam:swim swept:sweep took:take thought:think threw:throw told:tell
understood:understand was:be went:go woke:wake won:win wore:wear wrote:write arrived:arrive believed:believe closed:close created:create danced:dance decided:decide
exercised:exercise freaked:freak goofed:goof imagined:imagine invited:invite lazed:laze liked:like lived:live loved:love managed:manage noticed:notice
organized:organize prepared:prepare promised:promise received:receive refused:refuse reserved:reserve saved:save shared:share shaved:shave
smiled:smile succeeded:succeed tasted:taste typed:type used:use wasted:waste wrestled:wrestle struggled:struggle tossed:toss passed:pass
kissed:kiss crossed:cross yelled:yell pulled:pull filled:fill called:call missed:miss messed:mess crashed:crash pushed:push washed:wash brushed:brush finished:finish
fished:fish discussed:discuss hated:hate continued:continue introduced:introduce served:serve apologized:apologize tinkered:tinker chilled:chill dressed:dress
bored:bore repaired:repair celebrated:celebrate relaxed:relax changed:change smelled:smell added:add breathed:breathe phoned:phone preferred:prefer shuffled:shuffle skied:ski hoped:hope agreed:agree arranged:arrange sided:side cared:care faced:face stood:stand meant:mean cast:cast laid:lay shut:shut split:split caused:cause settled:settle realized:realize posed:pose muted:mute filed:file""".split())


# English for the pronoun and verb alone, where the past verb by itself is not enough
ONLY = {'avoir': 'had', 'pouvoir': 'was able to', 'devoir': 'had to', 'prendre': 'took', 'passer': 'spent time', 'retourner': 'went back',
        'préparer': 'prepared', 'allumer': 'turned on', 'éteindre': 'turned off', 'jeter': 'threw away', 'rendre': 'gave back', 'offrir': 'gave a gift',
        'claquer': 'blew money', 'squatter': 'crashed somewhere'}


def plain(w):
    if w in PLAIN:
        return PLAIN[w]
    if w.endswith('ied'):
        return w[:-3] + 'y'
    assert w.endswith('ed'), w
    w = w[:-2]
    return w[:-1] if len(w) > 3 and w[-1] == w[-2] and w[-1] in 'bdgmnpt' else w


def read():
    def lists(name):
        return {a: b.split(', ') for a, b in (l.strip().split(': ') for l in open(f'{HERE}/{name}.txt', encoding='utf-8') if l[0] != '#')}
    rel, pics, topic = lists('related'), lists('pictures'), {v: t for t, vs in lists('topics').items() for v in vs}
    forms = json.load(open(HERE + '/forms.json', encoding='utf-8'))
    verbs = texts()
    ids = {v['v']: v['id'] for v in verbs}
    picture = {v['v']: v['pic'] for v in verbs}
    assert len(set(ids.values())) == len(verbs) == 242, len(verbs)
    assert sum('usual' in v for v in verbs) == 40
    for v in verbs:
        assert len(v['rest']) == 5, v
        if v['v'] in MAN:
            v['man'] = 1
        v['base'] = [plain(e.split()[1]) for e in v['en']]
        v['pp'] = v['start'].split()[-1]
        v['inf'] = re.sub("^(se |s')", '', v['v'])
        if v['inf'] != v['v']:
            v['self'] = 1
        v.update({t: f for t, f in forms[v['v']].items() if f})
        usual = v.get('usual', v['v'])
        v['topic'] = topic[usual]
        v['pics'] = [p for p in pics[usual] + picture[usual] if [p] != v['pic']][:6]
        assert len(v['pics']) == 6, v
        words = v['en'][0].split()
        v['only'] = 'I ' + ONLY.get(v['v'], words[1]) if v['rest'][0] else v['en'][0]
        v['onlybase'] = plain(v['only'].split()[1])
        v['next'] = [ids[r] for r in rel[usual]]
        if 'usual' in v:  # a slang verb leads where its usual verb leads
            v['usual'] = ids[usual]
            v['next'].insert(0, ids[usual])
        assert len(v['next']) >= 3 and v['id'] not in v['next'], v
    return verbs


def questions(verbs):
    """{verb: {tense: [[question, English, answer, English], ...]}} for the Questions button."""
    ids, out = {v['v']: v['id'] for v in verbs}, {}
    for name in ('questions', 'questions-tenses'):
        for l in open(f'{HERE}/{name}.txt', encoding='utf-8'):
            if l[0] != '#':
                tense, v, q, a = (('present|' if name == 'questions' else '') + l.strip()).split('|')
                out.setdefault(ids[v], {}).setdefault(tense, []).append([*q.split(' = '), *a.split(' = ')])
    return out


def words():
    """{French word: up to five emojis} for Edit emoji, from words.txt."""
    groups, out = {}, {}
    for l in open(f'{HERE}/words.txt', encoding='utf-8'):
        if l[0] == '#':
            continue
        if ' = ' in l:
            name, icons = l.strip().split(' = ')
            groups[name] = icons.split(', ')
        else:
            names, rest = l.strip().split(':')
            own, group = rest.split('|')
            own = [x.strip() for x in own.split(',') if x.strip()]
            for w in names.split():
                out[w] = (own + [x for x in groups[group.strip()] if x not in own])[:5]
    return out


def anyone(name):
    """The name of an expression in the list of verbs: "prendre son temps", not "prendre mon temps"."""
    for x, y in ((r'\bmon\b', 'son'), (r'\bma\b', 'sa'), (r'\bmes\b', 'ses'), (r'\bà Paul\b', "à quelqu'un"), (r'\bPaul\b', "quelqu'un")):
        name = re.sub(x, y, name)
    return name


def expressions(verbs):
    """The expressions of the ten most useful verbs, in the same shape as the verbs, with the tables of their verb."""
    table, out = {v['v']: v for v in verbs}, []
    for l in open(f'{HERE}/expressions.txt', encoding='utf-8'):
        if l[0] == '#':
            continue
        p = l.strip().split('|')
        self, name = p[0].startswith('se '), p[0].removeprefix('se ')
        v, pairs = table[name], [x.split(' = ') for x in p[5:]]
        e = {'id': f"x-{slug(p[0])}-{slug(pairs[0][0].lower())}", 'v': anyone(f'{p[0]} {pairs[0][0]}'), 'expr': v['id'], 'level': int(p[1]), 'topic': p[3], 'pic': p[4].split(','), 'pics': v['pics'],
             'start': v['start'], 'rest': [a for a, _ in pairs], 'en': ['I ' + b for _, b in pairs], 'pp': v['pp'], 'inf': v['inf'], **{t: v[t] for t in ('pr', 'fu', 'co', 'im') if t in v}}
        e['base'] = [plain(x.split()[1]) for x in e['en']]
        if self:
            e['self'] = 1
        for how in p[2].split():
            e[{'casual': 'casual', 'state': 'state', 'no-command': 'calm'}[how]] = 1
        out.append(e)
    for n, e in enumerate(out):
        e['turn'] = n % 2
        e['next'] = [o['id'] for o in out if o['expr'] == e['expr'] and o is not e]
    assert len({e['id'] for e in out}) == len(out)
    return out


def one_core():
    import onnxruntime as ort
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    return o


def kokoro(text):
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    if 'lea' not in voices:
        voices['lea'] = Kokoro.from_session(ort.InferenceSession('/opt/kokoro/kokoro.onnx', one_core()), '/opt/kokoro/voices.bin')
    return voices['lea'].create(text, voice='ff_siwis', speed=PACE, lang='fr-fr')


def piper(text):
    import numpy as np
    import onnxruntime as ort
    from piper import PiperVoice, SynthesisConfig
    model = '/opt/piper/tom/fr_FR-tom-medium.onnx'
    if 'tom' not in voices:
        voices['tom'] = PiperVoice.load(model)
        voices['tom'].session = ort.InferenceSession(model, one_core())
    c = list(voices['tom'].synthesize(text, SynthesisConfig(length_scale=1.2, noise_scale=.35, noise_w_scale=.45)))
    return np.concatenate([x.audio_float_array for x in c]), c[0].sample_rate


def say(text, name):
    import numpy as np
    for a, b in SOUND:
        text = re.sub(rf'\b{a}(?=s?\b)', b, text)
    c, rate = (piper if name == 'tom' else kokoro)(text if text[-1] in ',?' else text + '.')
    raw = np.asarray(c, 'f4').tobytes()
    trim = 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,'
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', trim * 2 + 'loudnorm=I=-17:TP=-1.5',
                          '-ar', str(RATE), '-f', 'f32le', '-'], input=raw, capture_output=True, check=True).stdout
    return np.frombuffer(out, 'f4')


def record(job):
    import numpy as np
    place, verb, name, sentences, long = job
    mp3 = f'{OUT}/audio/{place[0]}/{place[1]}/{verb}.mp3'
    os.makedirs(os.path.dirname(mp3), exist_ok=True)
    if not (long and os.path.exists(mp3)):
        parts, long = [np.zeros(int(GAP * RATE), 'f4')], []
        for s in sentences:
            a = say(s, name)
            long.append(round(len(a) / RATE, 2))
            parts += [a, np.zeros(int(GAP * RATE), 'f4')]
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-ar','16000','-b:a','18k','-abr','1', mp3], input=np.concatenate(parts).tobytes(), check=True)
    return place, verb, long


def write(name, data):
    with open(f'{OUT}/{name}.json', 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in data) + '\n]\n' if isinstance(data, list) else json.dumps(data, separators=(',', ':')))


if __name__ == '__main__':
    times = json.load(open(OUT + '/times.json')) if os.path.exists(OUT + '/times.json') else {}
    verbs = read()
    d = json.load(open(sys.argv[1]))
    icons = {**d['icons'], **{a: d['icons'][b['parent']] for a, b in d.get('aliases', {}).items() if b['parent'] in d['icons']}}
    os.makedirs(OUT + '/img', exist_ok=True)
    mix = json.loads(subprocess.run(['node', '-p', f'JSON.stringify(require("{OUT}/grammar.js").helpers.map(h => h.pic[0]))'], capture_output=True, check=True, text=True).stdout)
    exprs = expressions(verbs)
    more = words()
    for i in {i for v in verbs + exprs for i in v['pic'] + v['pics']} | set(mix) | {i for l in more.values() for i in l}:
        w, h = icons[i].get('width', d.get('width', 32)), icons[i].get('height', d.get('height', 32))
        open(f'{OUT}/img/{i}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{icons[i]["body"]}</svg>')
    write('verbs', verbs)
    write('expressions', exprs)
    write('questions', questions(verbs))
    write('words', more)
    links = [dict(zip(('fr', 'en', 'place'), l.strip().split('|'))) for l in open(HERE + '/links.txt', encoding='utf-8') if l[0] != '#']
    write('links', links)
    todo = json.loads(subprocess.run(['node', HERE + '/sentences.js', OUT + '/verbs.json', OUT + '/expressions.json'], capture_output=True, check=True, text=True).stdout)
    todo = [[name, '.', 'links', name, [l['fr'] + ',' for l in links]] for name in VOICES] + todo
    if len(sys.argv) > 2:  # only these voices
        todo = [x for x in todo if x[3] in sys.argv[2:]]
    with Pool(4) as p:
        jobs = [((a, b), verb, name, s, times.get(a, {}).get(b, {}).get(verb)) for a, b, verb, name, s in todo]
        for n, ((a, b), verb, long) in enumerate(p.imap(record, jobs, 4), 1):
            times.setdefault(a, {}).setdefault(b, {})[verb] = long
            if n % 120 == 0:
                write('times', times)
                print(n, 'of', len(jobs), flush=True)
    write('times', times)
    print(len(verbs), 'verbs')
