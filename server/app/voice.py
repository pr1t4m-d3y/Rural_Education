"""Voice proxy (PRD F6): push-to-talk audio -> text, then constrained matching to the prompt's options.
Provider: faster-whisper (open source, runs locally, no key). A cloud provider like Bhashini or Sarvam can sit behind the same interface."""
import difflib, os, tempfile, threading
ROOT = os.path.join(os.path.dirname(__file__), "..", "models", "whisper")
_m = {"model": None, "err": None}
_l = threading.Lock()
def model():
    with _l:
        if _m["model"] or _m["err"]: return _m["model"]
        try:
            from faster_whisper import WhisperModel
            _m["model"] = WhisperModel(os.environ.get("VAZHI_WHISPER", "small"), device="cpu", compute_type="int8", download_root=ROOT)
        except Exception as e:
            _m["err"] = str(e)
        return _m["model"]
def available(): return bool(model())
def transcribe(data: bytes, lang: str | None, suffix=".m4a"):
    m = model()
    if not m: raise RuntimeError("speech model not available")
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as f: f.write(data); p = f.name
    try:
        segs, info = m.transcribe(p, language=(lang if lang and lang != "auto" else None), vad_filter=True, beam_size=1)
        segs = list(segs)
        text = " ".join(s.text.strip() for s in segs).strip()
        import math
        conf = math.exp(sum(s.avg_logprob for s in segs) / len(segs)) if segs else 0.0
        return text, round(conf, 2), info.language
    finally:
        os.unlink(p)
def match(text, options):
    """options: [{id,label,synonyms[]}] -> best option and score 0..1 (fuzzy + substring)."""
    t = text.lower(); best = (None, 0.0)
    for o in options:
        for w in [o["label"]] + o.get("synonyms", []):
            w = w.lower()
            sc = 1.0 if w and w in t else max((difflib.SequenceMatcher(None, w, tok).ratio() for tok in t.split()), default=0)
            if sc > best[1]: best = (o["id"], sc)
    return best
