"""
The offline voice engine behind `VOICE_ENGINE=local node scripts/voice.cjs record`:
Kokoro, run by sherpa-onnx on this machine. No network, no credits.

  python3 -I scripts/tts_local.py MODEL_DIR JOBS.json   speak every job, one WAV each
  python3 -I scripts/tts_local.py MODEL_DIR --voices    the voice names this model has

JOBS.json is a list of {"text", "voice", "speed", "out"}. The model is loaded
once for the whole list (loading is the slow part), and one line of JSON is
printed per take: {"out", "voice", "seconds", "took"}.

MODEL_DIR is an extracted model from the sherpa-onnx `tts-models` release:
kokoro-multi-lang-v1_0 (54 voices) or kokoro-en-v0_19 (11 voices).

Needs: pip install "sherpa-onnx==1.13.8" soundfile numpy
Stay under sherpa-onnx 2: from 2.0 it no longer falls back on espeak-ng, so a
word that is not in the model's word list (a name, CPR) is silently left out
of the take, and the English-only model does not speak at all.
"""

import json
import os
import re
import sys
import time

# speaker ids, in the order the voices are stored in each model's voices.bin
VOICES_V0_19 = [
    "af", "af_bella", "af_nicole", "af_sarah", "af_sky", "am_adam", "am_michael",
    "bf_emma", "bf_isabella", "bm_george", "bm_lewis",
]
VOICES_V1_0 = [
    "af_alloy", "af_aoede", "af_bella", "af_heart", "af_jessica", "af_kore",
    "af_nicole", "af_nova", "af_river", "af_sarah", "af_sky", "am_adam",
    "am_echo", "am_eric", "am_fenrir", "am_liam", "am_michael", "am_onyx",
    "am_puck", "am_santa", "bf_alice", "bf_emma", "bf_isabella", "bf_lily",
    "bm_daniel", "bm_fable", "bm_george", "bm_lewis", "ef_dora", "em_alex",
    "ff_siwis", "hf_alpha", "hf_beta", "hm_omega", "hm_psi", "if_sara",
    "im_nicola", "jf_alpha", "jf_gongitsune", "jf_nezumi", "jf_tebukuro",
    "jm_kumo", "pf_dora", "pm_alex", "pm_santa", "zf_xiaobei", "zf_xiaoni",
    "zf_xiaoxiao", "zf_xiaoyi", "zm_yunjian", "zm_yunxi", "zm_yunxia",
    "zm_yunyang", "em_santa",
]


# Kokoro reads straight through an ellipsis more often than not, so a line is
# spoken phrase by phrase, broken at the space beside each "...": the silence
# the model puts around every phrase is the pause.
AT_ELLIPSIS = re.compile(r"(?<=\.\.\.)\s+|(?<=\u2026)\s+|\s+(?=\.\.\.|\u2026)")


def phrases(text):
    return [part for part in AT_ELLIPSIS.split(text) if re.search(r"\w", part)]


def is_multi(model_dir):
    """The multi-language models carry word lists; the English one only has espeak."""
    return os.path.exists(os.path.join(model_dir, "lexicon-us-en.txt"))


def voices_of(model_dir):
    return VOICES_V1_0 if is_multi(model_dir) else VOICES_V0_19


def load(model_dir, british):
    import sherpa_onnx

    if int(sherpa_onnx.__version__.split(".")[0]) >= 2:
        raise SystemExit(f"sherpa-onnx {sherpa_onnx.__version__} drops words it does not know: pip install \"sherpa-onnx==1.13.8\"")
    at = lambda name: os.path.join(model_dir, name)
    kokoro = {"model": at("model.onnx"), "voices": at("voices.bin"), "tokens": at("tokens.txt"), "data_dir": at("espeak-ng-data")}
    if is_multi(model_dir):
        # a British voice reads from the British word list; `lang` is the espeak-ng voice for words not on it
        kokoro["lexicon"] = at("lexicon-gb-en.txt" if british else "lexicon-us-en.txt")
        kokoro["lang"] = "en-gb-x-rp" if british else "en-us"
    config = sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(
            kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(**kokoro),
            num_threads=min(4, os.cpu_count() or 1),
            provider="cpu",
        ),
        max_num_sentences=1,
        # the pauses as the model speaks them: voice.cjs cuts the long ones down itself
        # (the default of 0.2 shrinks every pause to a fifth, and "..." to nothing)
        silence_scale=1.0,
    )
    if not config.validate():
        raise SystemExit(f"The model in {model_dir} is incomplete")
    return sherpa_onnx.OfflineTts(config)


def speak(model_dir, jobs):
    import numpy
    import soundfile

    voices = voices_of(model_dir)
    unknown = sorted({job["voice"] for job in jobs if job["voice"] not in voices})
    if unknown:
        raise SystemExit(f"No voice called {', '.join(unknown)} in {os.path.basename(model_dir)}. It has: {', '.join(voices)}")
    engines = {}
    for job in jobs:
        british = job["voice"].startswith("b") and is_multi(model_dir)
        if british not in engines:
            engines[british] = load(model_dir, british)
        started = time.time()
        spoken = [
            engines[british].generate(phrase, sid=voices.index(job["voice"]), speed=float(job.get("speed", 1.0)))
            for phrase in phrases(job["text"])
        ]
        samples = numpy.concatenate([numpy.asarray(audio.samples, dtype=numpy.float32) for audio in spoken]) if spoken else []
        if len(samples) == 0:
            raise SystemExit(f"Nothing was spoken for: {job['text']}")
        rate = spoken[0].sample_rate
        soundfile.write(job["out"], numpy.clip(samples, -1.0, 1.0), rate, subtype="PCM_16")
        done = {"out": job["out"], "voice": job["voice"], "seconds": round(len(samples) / rate, 3), "took": round(time.time() - started, 3)}
        sys.stdout.write(json.dumps(done) + "\n")
        sys.stdout.flush()


def main(argv):
    if len(argv) != 3:
        raise SystemExit(__doc__.strip())
    model_dir = argv[1]
    if not os.path.exists(os.path.join(model_dir, "model.onnx")):
        raise SystemExit(f"No model.onnx in {model_dir}")
    if argv[2] == "--voices":
        sys.stdout.write(json.dumps(voices_of(model_dir)) + "\n")
        return
    with open(argv[2], encoding="utf-8") as handle:
        speak(model_dir, json.load(handle))


if __name__ == "__main__":
    main(sys.argv)
