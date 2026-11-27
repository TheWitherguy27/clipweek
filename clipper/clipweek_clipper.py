#!/usr/bin/env python3
"""
Clipweek auto-clipper — turns one long video into ready-to-post vertical shorts.

  1. downloads the source (YouTube/Drive/Dropbox/Vimeo… via yt-dlp) or uses a local file
  2. transcribes it with Whisper (word-level timestamps, runs locally, free)
  3. picks the best moments — heuristic scoring, or Claude if ANTHROPIC_API_KEY is set
  4. cuts out pauses and filler words ("um", "uh")
  5. reframes to 9:16 (blurred-background fit, or centre crop)
  6. burns in word-by-word animated captions + a hook title
  7. writes a title, description and hashtags for every clip

Usage
  python clipweek_clipper.py clip  <file-or-url> [--clips 5] [--style bold|clean|karaoke] [--out clips/]
  python clipweek_clipper.py worker [--once]     # processes new orders from the Clipweek website

Worker mode needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (keep that key secret).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections import Counter
from dataclasses import asdict, dataclass, field
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Load KEY=value lines from a private .env next to this script (used by the Mac background service).
if (HERE / ".env").exists():
    for _line in (HERE / ".env").read_text().splitlines():
        if "=" in _line and not _line.lstrip().startswith("#"):
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip())

FONT_BOLD = HERE / "fonts" / "Anton-Regular.ttf"
FONT_SANS = HERE / "fonts" / "Montserrat.ttf"
W, H = 1080, 1920
FPS = 30
ACCENT = (240, 74, 38)        # Clipweek orange
YELLOW = (255, 212, 59)
INK = (17, 17, 19)

FILLERS = {"um", "uh", "uhm", "umm", "erm", "er", "ah", "hmm", "mm", "mhm", "uh-huh"}
HOOK_WORDS = {
    "never", "always", "secret", "mistake", "mistakes", "nobody", "everyone", "stop", "why", "how", "truth",
    "wrong", "worst", "best", "crazy", "insane", "money", "million", "lost", "fired", "quit", "hate", "love",
    "biggest", "actually", "honestly", "problem", "fail", "failed", "rich", "broke", "free", "simple", "trick",
    "warning", "don't", "dont", "should", "must", "changed", "life", "realized", "learned", "lesson",
}
STOP = set("""a an the and or but if so to of in on at for with from by is are was were be been being it its this that these those
i you he she we they me him her us them my your his our their what which who whom whose when where why how not no yes do does did
have has had just like really very can could would will shall should may might must than then there here about into over out up down
all any some more most much many such only own same too also as because while yeah okay ok gonna wanna kind sort thing things get got
im youre dont thats its theyre weve ive id youve going know think mean right well one two said say says""".split())


# ───────────────────────────── helpers ─────────────────────────────
def log(*a):
    print("[clipper]", *a, flush=True)


def run(cmd: list[str], quiet=True):
    r = subprocess.run(cmd, stdout=subprocess.PIPE if quiet else None, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"{cmd[0]} failed:\n{r.stderr[-2500:]}")
    return r.stdout


def need(binary: str):
    if not shutil.which(binary):
        sys.exit(f"Missing '{binary}'. Install it first (macOS: brew install {binary}; Ubuntu: sudo apt install {binary}).")


def probe(path: Path) -> dict:
    out = json.loads(run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)]))
    v = next((s for s in out["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in out["streams"] if s["codec_type"] == "audio"), None)
    rot = 0
    if v:
        for sd in v.get("side_data_list", []) or []:
            if "rotation" in sd:
                rot = abs(int(sd["rotation"]))
    w, h = (int(v["width"]), int(v["height"])) if v else (0, 0)
    if rot in (90, 270):
        w, h = h, w
    return {"duration": float(out["format"].get("duration", 0)), "width": w, "height": h, "has_video": bool(v), "has_audio": bool(a)}


def fmt_ts(s: float) -> str:
    s = int(round(s))
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


# ───────────────────────────── 1. source ─────────────────────────────
YTDLP_BASE = {"quiet": True, "no_warnings": True, "noplaylist": True, "noprogress": True, "retries": 5, "fragment_retries": 5}
VIDEO_720 = "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/bv*[height<=720]+ba/b"


def is_url(src: str) -> bool:
    return bool(re.match(r"^https?://", src))


def fetch_audio(url: str, workdir: Path) -> Path:
    """Fast path: grab only the audio track (≈1 MB per minute) to transcribe and pick moments."""
    import yt_dlp
    log("downloading audio", url)
    opts = {**YTDLP_BASE, "outtmpl": str(workdir / "audio.%(ext)s"), "format": "ba[ext=m4a]/ba/b[height<=360]/b"}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        path = Path(ydl.prepare_filename(info))
    if not path.exists():
        cands = sorted(workdir.glob("audio.*"))
        if not cands:
            raise RuntimeError("Unable to download audio from that link.")
        path = cands[0]
    return path


def fetch_section(url: str, workdir: Path, start: float, end: float, k: int) -> Path:
    """Download only one moment of the video (720p, frame-accurate cut)."""
    import yt_dlp
    from yt_dlp.utils import download_range_func
    opts = {**YTDLP_BASE, "outtmpl": str(workdir / f"section{k:02d}.%(ext)s"), "format": VIDEO_720,
            "merge_output_format": "mp4", "download_ranges": download_range_func(None, [(start, end)]),
            "force_keyframes_at_cuts": True}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        path = Path(ydl.prepare_filename(info))
    if not path.exists():
        cands = sorted(workdir.glob(f"section{k:02d}.*"))
        if not cands:
            raise RuntimeError("section download produced no file")
        path = cands[0]
    return path


def fetch_source(src: str, workdir: Path) -> Path:
    if re.match(r"^https?://", src):
        log("downloading", src)
        import yt_dlp
        opts = {
            "outtmpl": str(workdir / "source.%(ext)s"),
            **YTDLP_BASE,
            "format": VIDEO_720,
            "merge_output_format": "mp4",
        }
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(src, download=True)
            path = Path(ydl.prepare_filename(info))
        if not path.exists():
            cands = sorted(workdir.glob("source.*"))
            if not cands:
                raise RuntimeError("Download finished but no file was found.")
            path = cands[0]
        return path
    p = Path(src).expanduser()
    if not p.exists():
        raise FileNotFoundError(src)
    return p


# ───────────────────────────── 2. transcribe ─────────────────────────────
@dataclass
class Word:
    start: float
    end: float
    text: str

    @property
    def clean(self) -> str:
        return re.sub(r"[^\w'-]", "", self.text.lower())


def decode_audio(path: Path):
    """16 kHz mono float32 samples via ffmpeg (avoids PyAV version issues)."""
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def transcribe(path: Path, model_size: str, cache: Path) -> tuple[list[Word], str]:
    if cache.exists():
        d = json.loads(cache.read_text())
        log(f"using cached transcript ({len(d['words'])} words)")
        return [Word(**w) for w in d["words"]], d.get("language", "en")
    from faster_whisper import WhisperModel
    log(f"transcribing with Whisper '{model_size}' (first run downloads the model)…")
    t0 = time.time()
    model = WhisperModel(model_size, device="auto", compute_type="int8")
    segments, info = model.transcribe(decode_audio(path), word_timestamps=True, vad_filter=True, beam_size=1)
    words: list[Word] = []
    for seg in segments:
        for w in seg.words or []:
            t = w.word.strip()
            if t:
                words.append(Word(round(w.start, 3), round(w.end, 3), t))
    cache.write_text(json.dumps({"language": info.language, "words": [asdict(w) for w in words]}))
    log(f"transcribed {len(words)} words in {time.time() - t0:.0f}s (language: {info.language})")
    return words, info.language


def loudness_per_second(path: Path) -> list[float]:
    """RMS loudness for every second of audio (used to find energetic moments)."""
    try:
        import numpy as np
        audio = decode_audio(path)
        n = len(audio) // 16000
        if n == 0:
            return []
        frames = audio[: n * 16000].reshape(n, 16000)
        return list(np.sqrt((frames ** 2).mean(axis=1)).astype(float))
    except Exception as e:  # loudness is a bonus signal; never fail on it
        log("loudness analysis skipped:", e)
        return []


# ───────────────────────────── 3. find moments ─────────────────────────────
@dataclass
class Sentence:
    i: int
    words: list[Word]

    @property
    def start(self): return self.words[0].start

    @property
    def end(self): return self.words[-1].end

    @property
    def text(self): return " ".join(w.text for w in self.words).strip()


@dataclass
class Moment:
    start: float
    end: float
    score: float
    hook: str
    title: str
    description: str
    hashtags: list[str] = field(default_factory=list)


def split_sentences(words: list[Word]) -> list[Sentence]:
    out, cur = [], []
    for k, w in enumerate(words):
        cur.append(w)
        gap = (words[k + 1].start - w.end) if k + 1 < len(words) else 9
        if re.search(r"[.!?…]$", w.text) or gap > 0.9 or len(cur) >= 40:
            out.append(Sentence(len(out), cur))
            cur = []
    if cur:
        out.append(Sentence(len(out), cur))
    return out


def short_hook(text: str, max_words=8) -> str:
    """A punchy on-screen headline: the opening clause, never cut off mid-phrase."""
    t = re.sub(r"^((so|and|but|like|um|uh|yeah|okay|well|now|you know)[, ]+)+", "", text.strip(), flags=re.I)
    first = re.split(r"(?<=[.!?])\s+", t)[0]
    ws = first.split()
    if len(ws) > max_words:
        # prefer ending at a clause break (comma / because / and / but) inside the limit
        cut = max_words
        for k in range(min(max_words, len(ws) - 1), 2, -1):
            if ws[k - 1].endswith(",") or ws[k].lower() in {"because", "and", "but", "so", "which", "that", "when", "if"}:
                cut = k
                break
        ws = ws[:cut]
        weak_end = {"the", "a", "an", "and", "or", "but", "because", "to", "of", "in", "on", "at", "for", "with",
                    "is", "are", "was", "were", "that", "which", "so", "if", "when", "my", "our", "their", "his", "her"}
        while len(ws) > 3 and re.sub(r"\W", "", ws[-1].lower()) in weak_end:
            ws.pop()
    h = " ".join(ws).rstrip(",;:-")
    return (h[:1].upper() + h[1:]) if h else text[:60]


def keywords(text: str, n=4) -> list[str]:
    c = Counter(w for w in re.findall(r"[a-zA-Z][a-zA-Z']{3,}", text.lower()) if w not in STOP and w not in FILLERS)
    return [w for w, _ in c.most_common(n)]


def heuristic_moments(sents: list[Sentence], loud: list[float], n: int, min_len: float, max_len: float) -> list[Moment]:
    gl = (sum(loud) / len(loud)) if loud else 0
    cands = []
    for a in range(len(sents)):
        for b in range(a, len(sents)):
            dur = sents[b].end - sents[a].start
            if dur > max_len:
                break
            if dur < min_len:
                continue
            ws = [w for s in sents[a:b + 1] for w in s.words]
            text = " ".join(w.text for w in ws)
            wps = len(ws) / max(dur, 1)
            filler = sum(1 for w in ws if w.clean in FILLERS) / max(len(ws), 1)
            hooks = sum(1 for w in ws if w.clean in HOOK_WORDS) / max(len(ws), 1)
            first = sents[a].text
            first_hook = (0.6 if "?" in first else 0) + (0.4 if re.search(r"\b(you|your)\b", first, re.I) else 0) \
                + (0.4 if re.search(r"\d", first) else 0) + (0.5 if any(w.clean in HOOK_WORDS for w in sents[a].words) else 0)
            energy = 0.0
            if loud and gl > 0:
                seg = loud[int(sents[a].start): int(sents[b].end) + 1]
                if seg:
                    energy = (sum(seg) / len(seg)) / gl - 1
            ends_clean = 1.0 if re.search(r"[.!?]$", sents[b].words[-1].text) else 0
            excl = text.count("!") / max(len(sents[a:b + 1]), 1)
            sweet = 1 - abs(dur - (min_len + max_len) / 2) / max_len
            score = (0.9 * min(wps / 3.2, 1.3) + 1.2 * energy + 6 * hooks + 0.6 * first_hook
                     + 0.4 * ends_clean + 0.3 * excl + 0.4 * sweet - 4 * filler)
            cands.append((score, a, b))
    cands.sort(reverse=True)
    picked: list[tuple[float, int, int]] = []
    for sc, a, b in cands:
        s0, e0 = sents[a].start, sents[b].end
        if all(e0 + 4 < sents[pa].start or s0 > sents[pb].end + 4 for _, pa, pb in picked):
            picked.append((sc, a, b))
        if len(picked) >= n:
            break
    out = []
    for sc, a, b in sorted(picked, key=lambda x: sents[x[1]].start):
        text = " ".join(s.text for s in sents[a:b + 1])
        hook = short_hook(sents[a].text)
        tags = ["#" + k for k in keywords(text, 3)] + ["#shorts"]
        desc = short_hook(text, 28)
        out.append(Moment(sents[a].start, sents[b].end, round(sc, 2), hook, hook.rstrip("…"), desc, tags))
    return out


def claude_moments(sents: list[Sentence], n: int, min_len: float, max_len: float, language: str) -> list[Moment] | None:
    """Ask Claude to pick the moments and write hooks. Returns None if unavailable."""
    if os.environ.get("CLIPWEEK_NO_AI"):
        return None
    try:
        import anthropic
    except ImportError:
        return None
    if not (os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")):
        return None
    lines = [f"[{s.i}] {fmt_ts(s.start)}-{fmt_ts(s.end)} {s.text}" for s in sents]
    schema = {
        "type": "object",
        "properties": {"clips": {"type": "array", "items": {
            "type": "object",
            "properties": {
                "first_sentence": {"type": "integer"}, "last_sentence": {"type": "integer"},
                "hook": {"type": "string"}, "title": {"type": "string"},
                "description": {"type": "string"}, "hashtags": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["first_sentence", "last_sentence", "hook", "title", "description", "hashtags"],
            "additionalProperties": False,
        }}},
        "required": ["clips"], "additionalProperties": False,
    }
    prompt = (
        f"You are a short-form video editor. Below is a transcript split into numbered sentences with timestamps.\n"
        f"Pick the {n} best self-contained moments for TikTok/Reels/Shorts: strong opinions, stories with a payoff, "
        f"useful tips, funny exchanges, lines people will argue about. Each clip must run {int(min_len)}-{int(max_len)} seconds "
        f"(last_sentence end minus first_sentence start), must make sense without context, should start on a line that hooks "
        f"immediately and end on a complete thought. Clips must not overlap.\n"
        f"For each clip write: hook (on-screen headline, max 8 words, punchy, no emoji), title (max 70 chars), "
        f"description (1-2 sentences for the post), and 3-5 relevant hashtags including '#'. "
        f"Write them in the transcript's language ({language}).\n\nTRANSCRIPT:\n" + "\n".join(lines)
    )
    try:
        client = anthropic.Anthropic()
        log("asking Claude to pick the best moments…")
        resp = client.beta.messages.create(
            model="claude-opus-5-5",
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
            messages=[{"role": "user", "content": prompt}],
        )
        if resp.stop_reason == "refusal":
            log("Claude declined; using heuristic picks")
            return None
        text = "".join(b.text for b in resp.content if b.type == "text")
        data = json.loads(text)
    except Exception as e:
        log("Claude unavailable, using heuristic picks:", type(e).__name__, str(e)[:200])
        return None
    out, used = [], []
    for c in data.get("clips", []):
        a, b = int(c["first_sentence"]), int(c["last_sentence"])
        if not (0 <= a <= b < len(sents)):
            continue
        s0, e0 = sents[a].start, sents[b].end
        if e0 - s0 < min_len * 0.6 or e0 - s0 > max_len * 1.25:
            continue
        if any(not (e0 <= us or s0 >= ue) for us, ue in used):
            continue
        used.append((s0, e0))
        tags = [t if t.startswith("#") else "#" + t for t in c["hashtags"]][:6]
        out.append(Moment(s0, e0, 1.0, c["hook"].strip(), c["title"].strip(), c["description"].strip(), tags))
    return sorted(out, key=lambda m: m.start) or None


# ───────────────────────────── 4. jump cuts ─────────────────────────────
def keep_intervals(words: list[Word], start: float, end: float, max_gap=0.45, pad=0.08) -> list[tuple[float, float]]:
    ws = [w for w in words if w.start >= start - 0.01 and w.end <= end + 0.01 and w.clean not in FILLERS]
    if not ws:
        return [(start, end)]
    iv: list[list[float]] = []
    for w in ws:
        a, b = max(start, w.start - pad), min(end, w.end + pad)
        if iv and a - iv[-1][1] <= max_gap:
            iv[-1][1] = max(iv[-1][1], b)
        else:
            iv.append([a, b])
    return [(round(a, 3), round(b, 3)) for a, b in iv if b - a > 0.05]


def map_time(t: float, iv: list[tuple[float, float]]) -> float | None:
    acc = 0.0
    for a, b in iv:
        if t < a:
            return acc
        if t <= b:
            return acc + (t - a)
        acc += b - a
    return acc


# ───────────────────────────── 5. captions ─────────────────────────────
def font(path: Path, size: int, weight: str | None = None):
    from PIL import ImageFont
    f = ImageFont.truetype(str(path), size)
    if weight:
        try:
            f.set_variation_by_name(weight)
        except Exception:
            pass
    return f


def wrap(draw, words: list[str], fnt, max_w: int, gap: int) -> list[list[int]]:
    lines, cur, cur_w = [], [], 0
    for i, w in enumerate(words):
        ww = draw.textlength(w, font=fnt)
        if cur and cur_w + gap + ww > max_w:
            lines.append(cur)
            cur, cur_w = [], 0
        cur_w += (gap if cur else 0) + ww
        cur.append(i)
    if cur:
        lines.append(cur)
    return lines


def render_hook(img, hook: str):
    from PIL import ImageDraw
    if not hook:
        return
    d = ImageDraw.Draw(img)
    f = font(FONT_SANS, 62, "Black")
    words = hook.split()
    lines = wrap(d, words, f, 860, 16)[:3]
    lh, pad_x, pad_y = 78, 36, 26
    widths = [d.textlength(" ".join(words[i] for i in ln), font=f) for ln in lines]
    bw = int(max(widths) + pad_x * 2)
    bh = int(len(lines) * lh + pad_y * 2 - 8)
    x0, y0 = (W - bw) // 2, 210
    d.rounded_rectangle([x0 + 6, y0 + 10, x0 + bw + 6, y0 + bh + 10], radius=28, fill=(0, 0, 0, 90))
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=28, fill=(255, 255, 255, 255))
    for li, ln in enumerate(lines):
        t = " ".join(words[i] for i in ln)
        tw = d.textlength(t, font=f)
        d.text(((W - tw) / 2, y0 + pad_y + li * lh - 6), t, font=f, fill=INK + (255,))


def render_caption(img, words: list[str], active: int, style: str):
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    if style == "clean":
        f, gap, lh, stroke = font(FONT_SANS, 62, "Bold"), 16, 80, 5
    else:
        f, gap, lh, stroke = font(FONT_BOLD, 104, None), 24, 122, 9
    words = [w.upper() for w in words] if style != "clean" else words
    lines = wrap(d, words, f, 940, gap)
    y = int(H * 0.66) - (len(lines) * lh) // 2
    for ln in lines:
        widths = [d.textlength(words[i], font=f) for i in ln]
        x = (W - (sum(widths) + gap * (len(ln) - 1))) / 2
        for i, wpx in zip(ln, widths):
            is_active = i == active
            if style == "bold" and is_active:
                d.rounded_rectangle([x - 14, y - 6, x + wpx + 14, y + lh - 8], radius=18, fill=ACCENT + (255,))
                d.text((x, y), words[i], font=f, fill=INK + (255,))
            elif style == "karaoke":
                col = YELLOW if is_active else ((255, 255, 255) if i < active else (235, 235, 235))
                d.text((x, y), words[i], font=f, fill=col + (255,), stroke_width=stroke, stroke_fill=(0, 0, 0, 255))
            else:
                d.text((x, y), words[i], font=f, fill=(255, 255, 255, 255), stroke_width=stroke, stroke_fill=(0, 0, 0, 255))
            x += wpx + gap
        y += lh


def build_caption_track(words: list[Word], iv: list[tuple[float, float]], total: float, hook: str, style: str, tmp: Path) -> Path:
    """Render one transparent PNG per caption state and an ffmpeg concat list that times them."""
    from PIL import Image
    chunk_size = 6 if style == "clean" else 3
    mapped = []
    for w in words:
        if w.clean in FILLERS:
            continue
        a, b = map_time(w.start, iv), map_time(w.end, iv)
        if a is None or b is None or b <= a:
            continue
        txt = re.sub(r"^[\"'(]+|[\"'),;:]+$", "", w.text) if style != "clean" else w.text
        if style != "clean":
            txt = txt.rstrip(".")
        mapped.append((a, b, txt, bool(re.search(r"[.!?]$", w.text))))
    chunks, cur = [], []
    for m in mapped:
        if cur and (len(cur) >= chunk_size or m[0] - cur[-1][1] > 0.6 or cur[-1][3]):
            chunks.append(cur)
            cur = []
        cur.append(m)
    if cur:
        chunks.append(cur)

    base = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    render_hook(base, hook)
    blank = tmp / "cap_blank.png"
    base.save(blank, compress_level=1)

    events: list[tuple[float, float, Path]] = []
    n = 0
    for ch in chunks:
        texts = [c[2] for c in ch]
        for k, (a, b, _, _e) in enumerate(ch):
            end = ch[k + 1][0] if k + 1 < len(ch) else b + 0.25
            img = base.copy()
            render_caption(img, texts, k, style)
            p = tmp / f"cap_{n:05d}.png"
            img.save(p, compress_level=1)
            events.append((a, end, p))
            n += 1
    lines, t = [], 0.0
    for a, b, p in events:
        if a > t + 0.01:
            lines += [f"file '{blank}'", f"duration {a - t:.3f}"]
            t = a
        dur = max(0.04, min(b, total) - t)
        lines += [f"file '{p}'", f"duration {dur:.3f}"]
        t += dur
    if t < total:
        lines += [f"file '{blank}'", f"duration {total - t + 0.5:.3f}"]
    lines.append(f"file '{blank}'")
    lst = tmp / "captions.txt"
    lst.write_text("ffconcat version 1.0\n" + "\n".join(lines) + "\n")
    return lst


# ───────────────────────────── 6. render ─────────────────────────────
def render_clip(src: Path, meta: dict, words: list[Word], m: Moment, out: Path, style: str, layout: str, offset: float = 0.0):
    """Render one clip. `offset` = where `src` starts in the original video (for downloaded sections)."""
    iv_abs = keep_intervals(words, m.start, m.end)
    s0, e0 = iv_abs[0][0], iv_abs[-1][1]
    iv = [(a - s0, b - s0) for a, b in iv_abs]
    total = sum(b - a for a, b in iv)
    sel = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b in iv)
    rel_words = [Word(w.start - s0, w.end - s0, w.text) for w in words if w.start >= s0 - 0.01 and w.end <= e0 + 0.01]

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        caps = build_caption_track(rel_words, iv, total, m.hook, style, tmp)
        vertical = meta["width"] and meta["height"] / meta["width"] >= 1.5
        if not meta["has_video"]:  # audio-only (podcast mp3): dark card background
            frame = f"color=c=0x26262B:s={W}x{H}:r={FPS}:d={total + 1},setsar=1[base]"
        elif vertical or layout == "crop":
            frame = f"[0:v]fps={FPS},select='{sel}',setpts=N/{FPS}/TB,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1[base]"
        else:  # blurred-background fit (keeps every speaker in frame)
            frame = (f"[0:v]fps={FPS},select='{sel}',setpts=N/{FPS}/TB,split[a][b];"
                     f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},scale=270:480,gblur=sigma=12,scale={W}:{H}[bg];"
                     f"[b]scale={W}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2-60,setsar=1[base]")
        filt = frame + f";[1:v]format=rgba[cap];[base][cap]overlay=0:0:eof_action=repeat:shortest=0[v]"
        audio = f";[0:a]aselect='{sel}',asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5:LRA=11[a]" if meta["has_audio"] else ""
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
               "-ss", f"{max(0.0, s0 - offset):.3f}", "-to", f"{max(0.1, e0 + 0.05 - offset):.3f}", "-i", str(src),
               "-f", "concat", "-safe", "0", "-i", str(caps)]
        cmd += ["-filter_complex", filt + audio, "-map", "[v]"]
        if meta["has_audio"]:
            cmd += ["-map", "[a]", "-c:a", "aac", "-b:a", "160k", "-ar", "48000"]
        cmd += ["-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-maxrate", "5M", "-bufsize", "10M",
                "-pix_fmt", "yuv420p", "-r", str(FPS), "-movflags", "+faststart", str(out)]
        run(cmd)
    return total


# ───────────────────────────── pipeline ─────────────────────────────
LENGTHS = {"short": (12, 30), "mid": (30, 60), "auto": (20, 55)}


def make_clips(src: str, out_dir: Path, n: int, style: str, length: str, model: str, layout: str, use_ai: bool,
               workdir: Path | None = None) -> list[dict]:
    need("ffmpeg"); need("ffprobe")
    out_dir.mkdir(parents=True, exist_ok=True)
    work = workdir or out_dir / ".work"
    work.mkdir(parents=True, exist_ok=True)
    sections = False
    if is_url(src) and not os.environ.get("CLIPWEEK_FULL_DOWNLOAD"):
        try:
            path, sections = fetch_audio(src, work), True
        except Exception as e:
            log("audio-only download failed, downloading the full video:", str(e)[:160])
            path = fetch_source(src, work)
    else:
        path = fetch_source(src, work)
    meta = probe(path)
    if not meta["has_audio"]:
        raise RuntimeError("This file has no audio track — nothing to transcribe.")
    log(f"source: {path.name} · {fmt_ts(meta['duration'])} · {meta['width']}x{meta['height']}")
    if model == "auto":  # accuracy for normal videos, speed for very long ones
        model = "small" if meta["duration"] <= 25 * 60 else "base"
    words, lang = transcribe(path, model, work / f"{path.stem}.transcript.json")
    if len(words) < 20:
        raise RuntimeError("Not enough speech found to make clips.")
    sents = split_sentences(words)
    min_len, max_len = LENGTHS.get(length, LENGTHS["auto"])
    if meta["duration"] < min_len * 1.5:
        min_len, max_len = max(5, meta["duration"] * 0.3), meta["duration"]
    moments = (claude_moments(sents, n, min_len, max_len, lang) if use_ai else None)
    if moments:
        log(f"Claude picked {len(moments)} moments")
    else:
        moments = heuristic_moments(sents, loudness_per_second(path), n, min_len, max_len)
        log(f"picked {len(moments)} moments")
    from concurrent.futures import ThreadPoolExecutor

    full = {"path": None}  # fallback: full video, downloaded at most once

    def source_for(k: int, m: Moment) -> tuple[Path, dict, float]:
        if not sections:
            return path, meta, 0.0
        a, b = max(0.0, m.start - 1.0), m.end + 1.0
        try:
            sec = fetch_section(src, work, a, b, k)
            return sec, probe(sec), a
        except Exception as e:
            log(f"section download failed ({str(e)[:120]}), using full video")
            if full["path"] is None:
                full["path"] = fetch_source(src, work)
            fp = Path(full["path"])
            return fp, probe(fp), 0.0

    def one(k_m):
        k, m = k_m
        name = f"clip_{k:02d}.mp4"
        csrc, cmeta, off = source_for(k, m)
        log(f"rendering {name}: {fmt_ts(m.start)}–{fmt_ts(m.end)} “{m.hook}”")
        dur = render_clip(csrc, cmeta, words, m, out_dir / name, style, layout, off)
        return {"file": name, "path": str(out_dir / name), "source_start": round(m.start, 2), "source_end": round(m.end, 2),
                "duration": round(dur, 1), "hook": m.hook, "title": m.title, "description": m.description,
                "hashtags": m.hashtags, "caption": f"{m.description}\n\n{' '.join(m.hashtags)}".strip()}

    t0 = time.time()
    with ThreadPoolExecutor(max_workers=max(1, min(3, (os.cpu_count() or 2) // 2))) as pool:
        results = list(pool.map(one, enumerate(moments, 1)))
    log(f"rendered {len(results)} clips in {time.time() - t0:.0f}s")
    (out_dir / "clips.json").write_text(json.dumps(results, indent=2, ensure_ascii=False))
    log(f"done → {out_dir}")
    return results


# ───────────────────────────── worker (website orders) ─────────────────────────────
PLAN_CLIPS = {"starter": 3, "growth": 6, "pro": 10}  # clips per video
PLATFORM = {"tiktok": "TikTok", "reels": "Reels", "shorts": "Shorts"}


def worker(once: bool, model: str, use_ai: bool, poll: int):
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see clipper/README.md).")
    from supabase import create_client
    sb = create_client(url, key)
    log("worker started — watching for new orders")
    try:  # orders left mid-edit by a restart go back into the queue
        stuck = sb.table("orders").update({"status": "new"}).eq("status", "in_progress").execute().data
        if stuck:
            log(f"re-queued {len(stuck)} interrupted order(s)")
    except Exception as e:
        log("could not re-queue interrupted orders:", e)
    while True:
        try:
            orders = sb.table("orders").select("*, order_videos(*)").eq("status", "new").order("created_at").limit(10).execute().data
        except Exception as e:  # network blip: wait and retry instead of crashing the service
            log("could not reach Supabase:", e)
            time.sleep(poll)
            continue
        orders.sort(key=lambda o: (o["plan"] != "pro", o["created_at"]))  # Pro is first in the queue
        for o in orders:
            # claim the order (only if still new, so two workers never double-process)
            claimed = sb.table("orders").update({"status": "in_progress"}).eq("id", o["id"]).eq("status", "new").execute().data
            if not claimed:
                continue
            started = time.time()
            log(f"order {o['id'][:8]} · {o['plan']} · {len(o['order_videos'])} video(s) · {o.get('caption_style')} · {o.get('clip_length')}")
            try:
                process_order(sb, o, model, use_ai)
                sb.table("orders").update({"status": "delivered", "error": None}).eq("id", o["id"]).execute()
                log(f"order {o['id'][:8]} delivered in {time.time() - started:.0f}s")
            except Exception as e:
                log(f"order {o['id'][:8]} FAILED: {e}")
                sb.table("orders").update({"status": "failed", "error": friendly_error(e)}).eq("id", o["id"]).execute()
        if once:
            break
        time.sleep(poll)


def friendly_error(e: Exception) -> str:
    t = str(e)
    if "Unsupported URL" in t or "Unable to download" in t or "HTTP Error 4" in t or "Private video" in t or "Sign in" in t:
        return "we couldn't download the video from that link. It may be private or the site blocks downloads."
    if "Not enough speech" in t or "no audio" in t.lower():
        return "we couldn't find enough speech in the video to make clips."
    if "No clips could be made" in t:
        return "no usable moments were found in the video."
    return "the video could not be processed (" + t.splitlines()[0][:140] + ")."


def clear_old_clips(sb, order_id: str):
    """On a remake, delete the previous clip files for this order."""
    try:
        files = sb.storage.from_("deliveries").list(order_id) or []
        paths = [f"{order_id}/{f['name']}" for f in files if f.get("name")]
        if paths:
            sb.storage.from_("deliveries").remove(paths)
    except Exception as e:
        log("could not clear old clips:", e)


def process_order(sb, o: dict, model: str, use_ai: bool):
    clear_old_clips(sb, o["id"])
    sb.table("deliveries").delete().eq("order_id", o["id"]).execute()
    vids = o["order_videos"]
    per = [PLAN_CLIPS.get(o["plan"], 3)] * len(vids)
    platforms = [PLATFORM.get(p, p) for p in (o.get("platforms") or ["tiktok"])] or ["TikTok"]
    n_done = 0
    with tempfile.TemporaryDirectory() as td:
        for v, count in zip(vids, per):
            if count == 0:
                continue
            work = Path(td) / v["id"]
            work.mkdir()
            if v["kind"] == "file":
                data = sb.storage.from_("uploads").download(v["storage_path"])
                src = work / ("source" + (Path(v["file_name"] or "x.mp4").suffix or ".mp4"))
                src.write_bytes(data)
                src = str(src)
            else:
                src = v["url"]
            clips = make_clips(src, work / "out", count, o.get("caption_style", "bold"), o.get("clip_length", "auto"),
                               model, "blur", use_ai, workdir=work)
            for c in clips:
                dest = f"{o['id']}/{int(time.time())}-{n_done + 1:02d}.mp4"
                with open(c["path"], "rb") as fh:
                    sb.storage.from_("deliveries").upload(dest, fh.read(), {"content-type": "video/mp4"})
                public = sb.storage.from_("deliveries").get_public_url(dest)
                sb.table("deliveries").insert({
                    "order_id": o["id"], "title": c["title"][:120], "url": public,
                    "platform": platforms[n_done % len(platforms)], "caption": c["caption"][:2000],
                }).execute()
                n_done += 1
    if n_done == 0:
        raise RuntimeError("No clips could be made from the provided videos.")


# ───────────────────────────── CLI ─────────────────────────────
def main():
    ap = argparse.ArgumentParser(description="Clipweek auto-clipper: long video → captioned vertical shorts")
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("clip", help="make clips from a file or URL")
    c.add_argument("source", help="video/audio file path or URL (YouTube, Drive, Dropbox, Vimeo…)")
    c.add_argument("--clips", type=int, default=5)
    c.add_argument("--style", choices=["bold", "clean", "karaoke"], default="bold")
    c.add_argument("--length", choices=list(LENGTHS), default="auto")
    c.add_argument("--layout", choices=["blur", "crop"], default="blur", help="blur = fit with blurred background, crop = fill frame")
    c.add_argument("--out", default="clips")
    for p in (c, sub.add_parser("worker", help="process new website orders automatically")):
        p.add_argument("--model", default=os.environ.get("WHISPER_MODEL", "auto"), help="Whisper model: auto, tiny, base, small, medium, large-v3")
        p.add_argument("--no-ai", action="store_true", help="never call Claude, even if ANTHROPIC_API_KEY is set")
    w = sub.choices["worker"]
    w.add_argument("--once", action="store_true", help="process the queue once and exit (for cron/GitHub Actions)")
    w.add_argument("--poll", type=int, default=10, help="seconds between checks")
    a = ap.parse_args()
    if a.cmd == "clip":
        make_clips(a.source, Path(a.out), a.clips, a.style, a.length, a.model, a.layout, not a.no_ai)
    else:
        worker(a.once, a.model, not a.no_ai, a.poll)


if __name__ == "__main__":
    main()
