# O* — Silent Video → AI-Narrated Presentation

## Original Problem Statement
From https://github.com/Aditya-Sarna/o.git — fix the ffmpeg issue: output audio (and final MP4) was not being generated for projects.

## Architecture
- Backend: FastAPI + Motor (MongoDB) + emergentintegrations (Gemini for script, OpenAI TTS for voice) + ffmpeg
- Frontend: React (CRA + Craco) + Tailwind + shadcn-style components
- Storage: local `backend/uploads` (sources) and `backend/outputs` (audio + final MP4)
- Auth: Emergent-managed session cookies

## Root Cause Identified (Jan 2026)
`render_voiceover_task` invoked ffmpeg's `drawtext` filter to render the "O*" intro
overlay. The fallback ffmpeg binary shipped by `imageio-ffmpeg` (used when system
`ffmpeg` is missing — which is the case on a fresh pod) is built WITHOUT
`drawtext`, so the filter chain failed with `No such filter: 'drawtext'` and the
render aborted before any final MP4 was produced. The corrupt 48-byte
`proj_*_final.mp4` files in the repo were the truncated artifacts.

## Fix Applied
- Pre-render the 1280x720 black "O*" intro frame with PIL/Pillow at render time
  and feed it to ffmpeg via `-loop 1 -t 2.5 -framerate 30 -i intro.png`.
- Filter graph now uses pure scale/pad/fade/concat filters — no `drawtext` —
  so it works with BOTH system ffmpeg and the bundled imageio-ffmpeg binary.
- System `ffmpeg` package also installed (still preferred via `shutil.which`).
- Verified end-to-end: TTS audio is generated and the final MP4 has the
  2.5s "O*" intro + scaled video with synced AAC stereo audio.

## What's Implemented (working)
- Emergent Google session auth (cookie-based)
- Upload video → silent video analysis via Gemini 3.1 Pro → narration script
- YouTube import (yt-dlp)
- Voice selection (6 OpenAI voices) and TTS via OpenAITextToSpeech
- ffmpeg render with "O*" branded intro and synced narration
- Authenticated file serving for source/audio/output

## Iteration 2 — Jan 2026
- **Render speed**: switched TTS model to `tts-1` (was `tts-1-hd`, ~2-3× faster on
  long scripts) and ran chunks in parallel via `asyncio.gather`. Switched
  ffmpeg to `-preset ultrafast -tune fastdecode -crf 26 -threads 0`. Measured
  on the 4-minute 73MB source: now ~68s end-to-end (was timing out >5min).
- **Static Framer marketing tabs**: Header now links About/Projects/Journal/
  Contact to `/marketing/about/`, `/marketing/projects/`, etc. (static Framer
  exports under `public/marketing/`) using plain `<a href>` to bypass React
  Router, which previously caught them and rendered `<Landing/>`.
- Added timing logs on every render: `[project_id] TTS done in Xs`,
  `[project_id] ffmpeg done in Xs`.
- Reinstalled system `ffmpeg` so `shutil.which("ffmpeg")` keeps working.

## Next Action Items
- Re-render any projects whose `final.mp4` is < 1KB (they were the failed ones).
- Consider switching ffmpeg progress reporting to async-readable so we can
  surface render progress to the UI instead of a generic "rendering" state.

## Future / Backlog
- P1: Lip-sync / duration matching between TTS audio and video (currently
  the audio just sits over the video; if voice is shorter, the tail of the
  video is silent, and if longer it gets cut by `concat`'s shortest stream).
- P1: Show render progress (%) in the UI.
- P2: Allow re-roll of the AI script with style hints (e.g., "more concise").
- P2: Export options (square, vertical, with captions burned in).
