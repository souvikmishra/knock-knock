---
name: knock-teaser-film
description: >-
  Runbook and creative standard for Knock Knock teaser and demo videos,
  combining the founder's preferred Portfolio /now pipeline (60fps Retina
  seamless single-take capture, Remotion, Cinetic Studio v3, beat-synced
  closing) with the existing docs/design/film/ bench teaser, Pixabay audio
  sourcing, and GitHub Release storage rules. Use when creating, refining,
  scoring, or publishing Knock Knock videos.
---

# Knock Knock Teaser and Demo Film Workflow

Use this skill whenever refining the bench teaser or creating a new Knock Knock promo/demo video.

## 1. Target Standard for New or Refined Videos (Portfolio `/now` Reference)
The founder's closest visual and technical reference is the Portfolio `/now` demo video (`~/Desktop/Projects/portfolio/demo-video/HANDOFF.md`). Match these craft and pipeline principles when upgrading or creating Knock Knock teasers:

### Capture (True 60fps, Seamless, Retina-Crisp)
- **Single-take UI showcase:** prefer one continuous cursor-driven take with smooth zooms and scrolls over hard cuts between UI states.
- **Slow-motion 60fps capture:** capture at `0.20x` playback speed (`Animation.setPlaybackRate(0.20)` + scaled JS clock) at `960x540 @ 2.0x` integer Retina DPR (`1920x1080` native) so text, icons, and zoomed regions stay razor sharp and in-app animations stay fluid.
- **Exact frame cadence:** sample exact `k/60s` frame symlinks into a sequential folder and feed `-framerate 60` to FFmpeg. Never use FFmpeg's `concat` demuxer with image files for 60fps capture.
- **100% mouse cursor interactions:** never use `page.keyboard.press` during capture; keyboard input flips Chromium into keyboard modality and paints `:focus-visible` focus rings.
- **Browser on this Mac:** Brave is installed at `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser` (no Chrome installed; pass `CHROME_PATH` or `--browser-executable`).
- **Patient, readable pacing:** move deliberately enough that viewers understand each interaction without letting the video feel sluggish.

### Composition, Motion, and Audio
- **Taste extraction and tooling:** use `~/.claude/skills/extract-taste/` when working from reference videos, compose in **Remotion** (`1920x1080 @ 60fps`), and master/QA with **Cinetic Studio v3** (`~/.claude/skills/cinetic-studio/`).
- **Camera and type:** use a smooth 2D camera rig with velocity-gated directional motion blur (snapping to `0px` at rest) and crisp editorial typography.
- **Music and foley:** use a **soft lofi** bed (avoid deep, dark, heavy music) spliced cleanly with Cinetic `stage.music_cut`, paired with tight CC0 foley cues (`stage.sync_cues`, `0.0ms` drift).
- **Beat-synced dark end card:** keep a **dark end card** (never a bright white flashbang ending), let the lofi bed continue gently through the end card, and sync sound effects / knocks precisely to how the words appear on screen.

### Mastering and QA (No Color Washout)
- **Never re-encode Remotion H.264 with `scale=in_range=full:out_range=tv`** (it washes out colors). Render Remotion with `--codec=h264 --crf=14 --pixel-format=yuv420p --color-space=bt709` and bitstream-copy in mastering with Rec.709 + `1:1 SAR` metadata:
  ```text
  -c:v copy -bsf:v h264_metadata=sample_aspect_ratio=1/1:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0
  ```
- Master loudness with Cinetic `stage.finish` (target around `-14.5 LUFS` for web/X or `-18 +-1 LUFS` when matching the legacy bench pipeline, always `<= -1 dBTP` true peak).
- Validate with Cinetic `review.py --fps 60 --size 1920x1080 --max-peak -1 --web --strict-cadence --auto --html` until it reports `0` errors and `0` doubled frames.

## 2. Existing In-Repo Bench Teaser Pipeline (`docs/design/film/`)
When making quick tweaks to the existing 29 s 30fps bench teaser without rewriting it in Remotion:
- Interactive knock timing: `node docs/design/film/sounds/tap.mjs` (tap Space three times).
- Fast previews (never overwrite master):
  ```sh
  npm run film -- --size 960x540
  npm run film -- --from 0 --to 180 --size 960x540
  npm run film -- --no-capture
  ```
- Full render writes `teaser.mp4`, `teaser-web.mp4`, `contact.png`, `teaser.wav`, and `waveform.png` under `docs/design/film/out/` (gitignored).
- Verify pipeline tests with `npm run test:film`.

## 3. Audio Sourcing and Licence Rules
- **Pixabay fetch:** Pixabay detail pages return HTTP 403 to plain `curl` (Cloudflare). Resolve the `https://cdn.pixabay.com/download/audio/...mp3` URL via headless Chromium (Playwright), then download with:
  ```sh
  curl -sSL -A "Mozilla/5.0" -e https://pixabay.com/ "<cdn-url>" -o "<file>.mp3"
  ```
- Store credits, trims, gains, and CDN URLs in `docs/design/film/sounds/manifest.json` and download locally with `node docs/design/film/sounds/fetch.mjs`.
- **Never commit or redistribute raw audio:** Pixabay forbids standalone redistribution. Keep `.mp3` files out of git and never upload standalone `.wav` mixes (such as `teaser.wav`) to GitHub Releases.

## 4. Publishing and Archival Backups
- Never commit large exported `.mp4` files to git or enable paid Git LFS storage.
- Back up approved video cuts (`teaser.mp4` and `teaser-web.mp4`, omitting raw audio mixes) as assets on a GitHub Release tag (for example `teaser-v1`, marked not-latest for archival cuts).
