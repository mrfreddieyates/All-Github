import json, sys, subprocess, os
from kokoro_onnx import Kokoro
import soundfile as sf
qs=json.load(open(sys.argv[1])); out=sys.argv[2]; voice=sys.argv[3]
os.makedirs(out,exist_ok=True)
k=Kokoro('model/kokoro-v1.0.onnx','model/voices-v1.0.bin')
for i,(t,a) in enumerate(qs):
    p=f"{out}/q{i:02d}.mp3"
    if os.path.exists(p): continue
    who=a.replace('Often attributed to','often attributed to')
    s,sr=k.create(f"{t} ... {who}.",voice=voice,speed=0.92,lang='en-us')
    sf.write('tmp.wav',s,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','tmp.wav','-ac','1','-b:a','64k',p],check=True)
    print(i,flush=True)
