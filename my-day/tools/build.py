#!/usr/bin/env python3
"""Builds the "My day" page's data from verbs.txt, slang.txt, related.txt, topics.txt, pictures.txt, links.txt and forms.json.

  python3 build.py ICONS.JSON    writes ../verbs.json, ../img/*.svg and ../audio/TENSE/*.mp3 (needs node and ffmpeg)

ICONS.JSON is package/icons.json from the npm package @iconify-json/fluent-emoji-flat
(Microsoft Fluent Emoji, MIT licence). forms.json holds the verb tables, made with the Python package verbecc.
../grammar.js puts the sentences together, so the recordings and the page always say the same thing.
Voices: Piper "tom" and "siwis", a free, open-source French man's and woman's voice. Never ElevenLabs.
  pip install piper-tts numpy; mkdir -p /opt/piper/tom /opt/piper/siwis; cd /opt/piper
  curl -sSfL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-tom-medium.tar.bz2 | tar xj -C tom --strip-components=1    (the same for siwis)
Only "je" is recorded ("tu" for commands). The page reads the other forms with the device's own French voice.
Each verb has one MP3 per tense with its five sentences. If its first sentence has more than the pronoun and verb,
TENSE/only/ also has those two alone. audio/links.mp3 has the linking words. The woman's recordings are the same, in audio/w/. "at" in verbs.json says where each one starts and ends, in seconds.
Delete an MP3 to record it again.
"""
import json, os, re, subprocess, sys, unicodedata
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
MODELS = {'tom': '/opt/piper/tom/fr_FR-tom-medium.onnx', 'siwis': '/opt/piper/siwis/fr_FR-siwis-medium.onnx'}
PACE = {'tom': 1.2, 'siwis': 1.5}  # so that both speak at the same speed
# Verbs that only the man's voice says: the beard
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
bored:bore repaired:repair celebrated:celebrate relaxed:relax changed:change smelled:smell added:add breathed:breathe phoned:phone preferred:prefer shuffled:shuffle skied:ski hoped:hope""".split())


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
    assert len(set(ids.values())) == len(verbs) == 240, len(verbs)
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


def say(text, name='tom'):
    import numpy as np
    from piper import PiperVoice, SynthesisConfig
    if name not in voices:
        import onnxruntime as ort
        voice = voices[name] = PiperVoice.load(MODELS[name])
        o = ort.SessionOptions()
        o.intra_op_num_threads = 1
        voice.session = ort.InferenceSession(MODELS[name], o)
    voice = voices[name]
    for a, b in SOUND:
        text = re.sub(rf'\b{a}(?=s?\b)', b, text)
    c = list(voice.synthesize(text if text.endswith(',') else text + '.', SynthesisConfig(length_scale=PACE[name], noise_scale=.35, noise_w_scale=.45)))
    raw = np.concatenate([x.audio_float_array for x in c]).astype('f4').tobytes()
    trim = 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,'
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(c[0].sample_rate), '-ac', '1', '-i', '-', '-af', trim * 2 + 'loudnorm=I=-17:TP=-1.5',
                          '-ar', str(RATE), '-f', 'f32le', '-'], input=raw, capture_output=True, check=True).stdout
    return np.frombuffer(out, 'f4')


def record(job):
    import numpy as np
    tense, verb, sentences, at = job
    mp3 = f'{OUT}/audio/{tense}/{verb}.mp3'
    if not (at and os.path.exists(mp3)):
        parts, at, t = [np.zeros(int(GAP * RATE), 'f4')], [], GAP
        for s in sentences:
            a = say(s, 'siwis' if tense.startswith('w') else 'tom')
            at.append([round(t, 2), round(t + len(a) / RATE, 2)])
            parts += [a, np.zeros(int(GAP * RATE), 'f4')]
            t += len(a) / RATE + GAP
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '40k', mp3], input=np.concatenate(parts).tobytes(), check=True)
    return tense, verb, at


def write(verbs):
    with open(OUT + '/verbs.json', 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(v, ensure_ascii=False) for v in verbs) + '\n]\n')


if __name__ == '__main__':
    old = {}
    if os.path.exists(OUT + '/verbs.json'):
        old = {v['id']: v.get('at', {}) for v in json.load(open(OUT + '/verbs.json', encoding='utf-8'))}
    verbs = read()
    d = json.load(open(sys.argv[1]))
    icons = {**d['icons'], **{a: d['icons'][b['parent']] for a, b in d.get('aliases', {}).items() if b['parent'] in d['icons']}}
    os.makedirs(OUT + '/img', exist_ok=True)
    for i in {i for v in verbs for i in v['pic'] + v['pics']}:
        w, h = icons[i].get('width', d.get('width', 32)), icons[i].get('height', d.get('height', 32))
        open(f'{OUT}/img/{i}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{icons[i]["body"]}</svg>')
    for v in verbs:
        v['at'] = old.get(v['id'], {})
    write(verbs)
    todo = json.loads(subprocess.run(['node', HERE + '/sentences.js', OUT + '/verbs.json'], capture_output=True, check=True, text=True).stdout)
    links = [l.strip().split('|') for l in open(HERE + '/links.txt', encoding='utf-8') if l[0] != '#']
    for tense in todo:
        os.makedirs(f'{OUT}/audio/{tense}', exist_ok=True)
    byid = {v['id']: v for v in verbs}
    with Pool(4) as p:
        jobs = [(t, i, s, byid[i]['at'].get(t)) for t, vs in todo.items() for i, s in vs.items()]
        for n, (tense, verb, at) in enumerate(p.imap(record, jobs, 4), 1):
            byid[verb]['at'][tense] = at
            if n % 120 == 0:
                write(verbs)
                print(n, 'of', len(jobs), flush=True)
    write(verbs)
    at, w = (record((folder, 'links', [a + ',' for a, _, _ in links], None))[2] for folder in ('.', 'w'))
    with open(OUT + '/links.json', 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps({'fr': a, 'en': b, 'place': c, 'at': t, 'w': u}, ensure_ascii=False) for (a, b, c), t, u in zip(links, at, w)) + '\n]\n')
    print(len(verbs), 'verbs')
