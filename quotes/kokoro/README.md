# Kokoro voice for the quotes

The audio in `../audio` was made with Kokoro-82M, an open-source text-to-speech model
(Apache 2.0), using its male voice `am_michael`.

The model files are too large for this repository. Get them from the kokoro-onnx
"model-files-v1.0" release: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
(`kokoro-v1.0.onnx` and `voices-v1.0.bin`) and put them in a `model` folder next to `speak.py`.

    python3 -m venv .venv && source .venv/bin/activate
    pip install kokoro-onnx soundfile
    python3 speak.py "You are doing better than you think." am_michael quote.wav

`make_quote_audio.py` rebuilds every quote's MP3 from `../quotes.json` (needs ffmpeg);
edit the model paths at the top of it to point at your `model` folder.
