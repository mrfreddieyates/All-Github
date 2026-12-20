# Speak any text with Kokoro and save it as a WAV file.
# Usage: python3 speak.py "Your text here" [voice] [output.wav]
import sys, os
from kokoro_onnx import Kokoro
import soundfile as sf
here = os.path.dirname(os.path.abspath(__file__))
text = sys.argv[1] if len(sys.argv) > 1 else "Keep going. The best is yet to be."
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
out = sys.argv[3] if len(sys.argv) > 3 else "speech.wav"
k = Kokoro(os.path.join(here, "model", "kokoro-v1.0.onnx"), os.path.join(here, "model", "voices-v1.0.bin"))
samples, sr = k.create(text, voice=voice, speed=0.92, lang="en-us")
sf.write(out, samples, sr)
print("Saved", out)
