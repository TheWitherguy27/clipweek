# Clipweek auto-clipper

Turns one long video into ready-to-post vertical shorts — automatically.

**What it does**
1. Downloads the video (YouTube, Google Drive, Dropbox, Vimeo, Loom… via `yt-dlp`) or uses a local file
2. Transcribes it locally with Whisper (word-level timestamps, free, runs offline)
3. Picks the best moments — scores every candidate by speech pace, loudness, hook words, questions and clean sentence endings. If `ANTHROPIC_API_KEY` is set, Claude picks the moments and writes the hooks instead.
4. Cuts out pauses and filler words ("um", "uh")
5. Reframes to 9:16 (1080×1920) — blurred-background fit keeps every speaker in frame (`--layout crop` fills the frame instead)
6. Burns in word-by-word animated captions (Bold pop / Clean / Karaoke) and a hook headline
7. Writes a title, description and hashtags for each clip (`clips.json`)

## Setup (once)
```bash
brew install ffmpeg                 # Ubuntu: sudo apt install ffmpeg
python3 -m venv clipper/.venv
clipper/.venv/bin/pip install -r clipper/requirements.txt
```

## Make clips from any video
```bash
clipper/.venv/bin/python clipper/clipweek_clipper.py clip "https://youtube.com/watch?v=…" --clips 5 --style bold
clipper/.venv/bin/python clipper/clipweek_clipper.py clip my-podcast.mp4 --clips 8 --style karaoke --length mid
```
Options: `--clips N`, `--style bold|clean|karaoke`, `--length short|mid|auto`, `--layout blur|crop`, `--model tiny|base|small|medium|large-v3` (bigger = more accurate, slower), `--out folder`, `--no-ai`.

## Fully automatic orders from the website
The worker picks up new orders, makes the number of clips in the customer's plan in their chosen caption style and length, uploads them to the order page and marks the order delivered.

```bash
export SUPABASE_URL=https://<project>.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=<service role key — keep secret, never commit>
clipper/.venv/bin/python clipper/clipweek_clipper.py worker          # keeps watching
clipper/.venv/bin/python clipper/clipweek_clipper.py worker --once   # one pass, then exit
```

### Always-on on your Mac
```bash
bash clipper/install-mac-service.sh
```
Installs the worker as a background service (starts at login, restarts if it crashes) in `~/Library/Application Support/Clipweek`. It checks for new orders every 10 seconds, so clips are usually ready within a few minutes — as long as the Mac is on and awake. Logs: `~/Library/Application Support/Clipweek/worker.log`. Uninstall: `bash clipper/install-mac-service.sh --uninstall`.

Fonts: Anton and Montserrat (SIL Open Font License, see `fonts/OFL.txt`).
