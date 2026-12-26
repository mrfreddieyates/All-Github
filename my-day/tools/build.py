#!/usr/bin/env python3
"""Builds the "My day" page's data from verbs.txt, slang.txt and related.txt.

  python3 build.py ICONS.JSON    writes ../verbs.json, ../img/*.svg and ../audio/*.mp3

ICONS.JSON is package/icons.json from the npm package @iconify-json/fluent-emoji-flat
(Microsoft Fluent Emoji, MIT licence).
Voice: Piper "tom", a free, open-source French man's voice. Never ElevenLabs.
  pip install piper-tts numpy; mkdir -p /opt/piper/tom; cd /opt/piper
  curl -sSfL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-tom-medium.tar.bz2 | tar xj -C tom --strip-components=1
Each verb has one MP3 with its five sentences. verbs.json says where each one starts and ends, in seconds.
Delete a verb's MP3 to record it again.
"""
import json, os, re, subprocess, sys, unicodedata
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
MODEL = '/opt/piper/tom/fr_FR-tom-medium.onnx'
# Words the voice reads wrongly, spelled the way they sound
SOUND = [('e-mail', 'imèle')]
GAP, RATE = .4, 24000
voice = None


def slug(s):
    return re.sub('[^a-z]+', '-', unicodedata.normalize('NFD', s.replace('œ', 'oe')).encode('ascii', 'ignore').decode()).strip('-')


def read():
    rel = {}
    for l in open(HERE + '/related.txt', encoding='utf-8'):
        if l[0] != '#':
            a, b = l.strip().split(': ')
            rel[a] = b.split(', ')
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
    ids = {v['v']: v['id'] for v in verbs}
    assert len(set(ids.values())) == len(verbs) == 240, len(verbs)
    assert sum('usual' in v for v in verbs) == 40
    for v in verbs:
        assert len(v['rest']) == 5, v
        if 'usual' in v:  # a slang verb leads where its usual verb leads
            v['next'] = [ids[r] for r in [v['usual']] + rel[v['usual']]]
            v['usual'] = ids[v['usual']]
        else:
            v['next'] = [ids[r] for r in rel[v['v']]]
        assert len(v['next']) >= 3 and v['id'] not in v['next'], v
    return verbs


def say(text):
    import numpy as np
    from piper import PiperVoice, SynthesisConfig
    global voice
    if voice is None:
        import onnxruntime as ort
        voice = PiperVoice.load(MODEL)
        o = ort.SessionOptions()
        o.intra_op_num_threads = 1
        voice.session = ort.InferenceSession(MODEL, o)
    for a, b in SOUND:
        text = text.replace(a, b)
    c = list(voice.synthesize(text + '.', SynthesisConfig(length_scale=1.12)))
    raw = np.concatenate([x.audio_float_array for x in c]).astype('f4').tobytes()
    trim = 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,'
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(c[0].sample_rate), '-ac', '1', '-i', '-', '-af', trim * 2 + 'loudnorm=I=-17:TP=-1.5',
                          '-ar', str(RATE), '-f', 'f32le', '-'], input=raw, capture_output=True, check=True).stdout
    return np.frombuffer(out, 'f4')


def record(v):
    import numpy as np
    mp3, times = f'{OUT}/audio/{v["id"]}.mp3', f'{OUT}/audio/.{v["id"]}.json'
    if not (os.path.exists(mp3) and os.path.exists(times)):
        parts, at, t = [np.zeros(int(GAP * RATE), 'f4')], [], GAP
        for r in v['rest']:
            a = say(f'{v["start"]} {r}'.strip())
            at.append([round(t, 2), round(t + len(a) / RATE, 2)])
            parts += [a, np.zeros(int(GAP * RATE), 'f4')]
            t += len(a) / RATE + GAP
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '48k', mp3], input=np.concatenate(parts).tobytes(), check=True)
        json.dump(at, open(times, 'w'))
    return json.load(open(times))


if __name__ == '__main__':
    verbs = read()
    d = json.load(open(sys.argv[1]))
    icons = {**d['icons'], **{a: d['icons'][b['parent']] for a, b in d.get('aliases', {}).items() if b['parent'] in d['icons']}}
    for f in ('img', 'audio'):
        os.makedirs(f'{OUT}/{f}', exist_ok=True)
    for i in {i for v in verbs for i in v['pic']}:
        w, h = icons[i].get('width', d.get('width', 32)), icons[i].get('height', d.get('height', 32))
        open(f'{OUT}/img/{i}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{icons[i]["body"]}</svg>')
    with Pool(4) as p:
        for v, at in zip(verbs, p.map(record, verbs, 4)):
            v['at'] = at
    with open(OUT + '/verbs.json', 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(v, ensure_ascii=False) for v in verbs) + '\n]\n')
    print(len(verbs), 'verbs')
