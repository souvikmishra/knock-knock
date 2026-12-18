# Asset bench teaser for X (and a polished bench to film)

## Context
The founder wants a ~25 s teaser on X showing what Knock Knock is building, centred on the **asset bench**: the
same house drawn as the SVG kit and built in Blender, turned, restyled, taken apart, tweaked and put back. The bench
today (`docs/design/bench/bench.mjs` → `docs/design/asset-bench.html`) is a single plain-JS page. Its chrome is
functional but rough for a launch film (all-caps eyebrows, glassy HUD, gradient stage, view changes that jump).

Decisions made with the founder:
- **Port the bench to a dev route in `web/` (`/bench`)** built with real shadcn/ui components and `motion/react`.
  It reuses `door-kit.js` and `kk3d.js` as they are.
- **Film style:** the bench in a clean window on a flat backdrop, a real cursor and smooth camera zooms into each action.
- **Format:** 16:9, 1920×1080, 30 fps, 29 s (870 frames), with sound (AAC 48 kHz stereo, -18 ±1 LUFS, true peak
  ≤ -1 dBTP).
- **Text:** an end card only ("Knock Knock" and one line, wording from the founder; placeholder "Coming soon").

> **Changed after review (founder, 2026-12-10).** The approved film is 29 s (870 frames) with sound: a music
> bed and effects from Pixabay (`docs/design/film/sounds/manifest.json`), AAC 48 kHz stereo at -18 ±1 LUFS and a
> true peak of -1 dBTP or lower. The end card is dark (`#0A0A0A`, a light title and a grey line) and holds for
> 5.5 s while the knock plays. The numbers below are updated to match; the 26 s / 780 frames / silent / `#FAFAFA`
> end card of the first draft are superseded.

Design principles applied (from `docs/design/research/ideology.md`, benji.org/family-values and vercel.com/design.md):
- **Nothing teleports.** View changes, the Both → 3D switch, taking the house apart and the inspector swap all move
  from where they were.
- **Stillness by default.** Motion appears only to explain a state change.
- **Monochrome chrome.** The house carries all the colour. No glass, glows, gradients or ornamental shadows.
- **Sizes and type.** Radius 6 px for controls and 8 px for surfaces. 4 px spacing scale. Geist, with weights 400/500
  and 600 used sparingly. Sentence-case headings (no all-caps eyebrows). Tabular numbers in the readout.
- **Accessibility.** Respect `prefers-reduced-motion`.

## Part A: the `/bench` route (shadcn + Motion)

**Kit export, so the route doesn't depend on `~/.claude/skills/anatomy` at runtime.** A new script
`docs/design/bench/export-web.mjs` writes these generated, committed files:
- `web/public/bench/kit.js`: `kitScript()` from `docs/design/door/door.mjs`, plus `door-kit.js` and
  `docs/design/three/kk3d.js`.
- `web/public/bench/kit.css`: `k.ISO_CSS` plus `door.css`.
- `web/public/bench/house.glb`.

Add the root script `npm run bench:export`. ESLint ignores `web/public/bench/`.

**Route.**
- Files: `web/src/app/bench/page.tsx` (a server shell; `notFound()` in production) and
  `web/src/app/bench/_components/*` (client components).
- Load `kit.js` with `next/script`. Pass npm `three` and `GLTFLoader` into `KK3D.init`. If `init` only takes base64,
  make a small change so it also accepts an ArrayBuffer, keeping the string path for the mockups.
- **Read `web/AGENTS.md` and `node_modules/next/dist/docs/` before writing any Next code.**

**Data.** Move the tables out of `bench.mjs` into `web/src/app/bench/_lib/bench-data.ts`, unchanged: `HOUSES`,
`ASSETS`, `PART`, `APART`, `VIEWS`, `FOCUS`, the diff and copy-changes logic, and the `kk-bench-v1` localStorage
format, so saved tweaks carry over.

**New dependencies in web/** (the founder approves them by approving this plan): `three`, `@types/three`, `motion`.
**shadcn components** via the CLI: button, toggle-group, toggle, slider, tooltip, separator, scroll-area, input,
textarea, kbd. The toast is a small Motion component, not sonner.

**Layout** (the same three columns at 232 / 1fr / 300, restyled):
- **Top bar.** Title and asset name, then ToggleGroups for Drawing / 3D / Both, Day / Night and Open / Closed. The
  active pill slides between options with a shared `layoutId`. Then the Reset and Copy changes buttons.
- **Left column.** A ScrollArea listing assets and parts, with sentence-case group headings.
- **Stage.** A flat background (no radial gradient).
  - The **Both → 3D switch** animates the split: the SVG pane's width goes from 50% to 0 while the GL pane grows,
    driven by a Motion value. The GL canvas resizes each frame (it already renders on demand).
  - **Camera:** `az`, `el`, `zoom` and `apart` become Motion values. Clicking a view preset springs to it (with the
    shortest turn round the circle) instead of jumping. Dragging still drives them directly.
  - **Labels and leader lines** fade and slide in with a short stagger as the house comes apart, and leave together.
- **Bottom control bar.** Solid (no blur), with view presets, the Apart Slider and an Isolate Toggle. Keyboard hints go
  in Tooltips.
- **Inspector.** Content cross-fades and shifts slightly on part change (AnimatePresence, 150–200 ms, ease-out).
  Swatches become a ToggleGroup of round items.
- **Colour changes** tween in 3D over about 200 ms: lerp the uniform from the old colour to the new one. This needs a
  small optional transition in `kk3d.js` `apply()` or a wrapper.

**Film hooks.** `window.__bench.film` exposes:
- `open(id)`, `setMode`, `setView({az, el, zoom}, {animate})`, `setApart(v, {animate})`, `select(part)`,
  `change(path, val)`
- `rect(selector | part)`, which returns screen boxes for the cursor
- `ready()`, which resolves when the GL view and fonts have loaded

`?film=1` turns off every CSS transition and animation, so all visible motion is Motion/rAF and follows Playwright's
fake clock. It also hides the readout and hint.

**Old bench.** Freeze `bench.mjs` and `asset-bench.html` as they are, following the repo's habit of freezing old
rounds. AGENTS.md then points to `/bench` as the live bench.

## Part B: the film pipeline (`docs/design/film/`, no new dependencies)
This follows filming-software's rules: render offline frame by frame, never record in real time. It reuses the
Playwright + ffmpeg pattern from `docs/design/door/check-move.mjs`.

1. **Capture** (`capture.mjs`):
   - Start `next dev` for web only (no emulators needed). Open `/bench?film=1` at a 1440×810 viewport and DPR 2.
   - Call `page.clock.install()`, then step the beats in `timeline.mjs` frame by frame with `clock.runFor(1000/30)`.
     Screenshot every frame to `out/frames/`.
   - Actions are real input: `page.mouse` moves along eased paths, and clicks and drags hit the real controls.
   - Write the cursor position, press state and camera keyframes per frame to `out/track.json`.
2. **Compose** (`compose.html` + `compose.mjs`):
   - A Playwright page draws each 1920×1080 frame on a canvas: a flat backdrop (#FAFAFA), the window (8 px radius,
     hairline, no heavy shadow) and the captured frame.
   - A virtual camera (scale and translate with a glide: ease in, then constant speed, landing only on held beats)
     zooms up to about 1.7× while staying sharp at DPR 2.
   - It also draws a macOS-style cursor sprite with a small press dip, and the end card in Geist.
   - Frames pipe to ffmpeg.
3. **Encode:** H.264, CRF 16, preset slow, yuv420p, `+faststart`, 30 fps → `out/teaser.mp4`. Also a web copy at CRF 22.
   `docs/design/film/out/` is gitignored. Root script: `npm run film`.
4. **Measure** (from filming-software §8):
   - `ffprobe` shows 870 frames at 30 fps, and an AAC 48 kHz stereo track at -18 ±1 LUFS, ≤ -1 dBTP.
   - Luma stats and a `tblend` difference show no blinks or stray jumps away from planned cuts.
   - A contact sheet of each beat's middle frame plus the frames around cuts.

## Shot list (29 s, 870 frames)
| # | Time | Beat | Camera | Action on the bench |
|---|---|---|---|---|
| 1 | 0–3.5 | The promise: one house, drawn and built | Opens at 1.8× on the stage seam between the two houses, then pulls out to the whole window | Riya's house, day, Street view (90°, 7°), **Both** |
| 2 | 3.5–6 | Into 3D | Drifts to the top bar, then back to the stage | Cursor clicks **3D**; the drawing pane slides away and the 3D pane grows to full width |
| 3 | 6–9.5 | It's real 3D | Pushes in about 1.3× on the house | Cursor drags across the stage: orbit from 90°/7° to about 40°/28°, then a slight drift |
| 4 | 9.5–14.5 | Make it yours | Frames the stage and inspector (about 1.35×, shifted right) | Click by click: wall finish Brick → Plaster, a wall colour, a door colour, metal → Brass, about 1.1 s each, with colour tweens |
| 5 | 14.5–17.5 | Every part | Pulls out to the whole stage | Cursor drags **Apart** to 100%; parts separate, then labels and leaders stagger in |
| 6 | 17.5–21 | Change one small thing | Pushes in on the lantern and inspector | Click the **Lantern** label, then pick **Globe**; the lantern swaps while the house is still apart |
| 7 | 21–23.5 | Back together | Pulls out to the whole window, lands still | Drag Apart to 0; parts return; the house settles at three-quarter |
| 8 | 23.5–29 | End card | — | Hard cut to "Knock Knock" and one line on a near-black card (#0A0A0A), held for 5.5 s; the knock plays just after the cut |

The colours and finishes picked in beat 4 are my call. The founder sees them in the preview contact sheet before the
final render.

## Execution (superpowers:subagent-driven-development)
0. **Me:**
   - Save this as `docs/superpowers/specs/2026-12-08-bench-teaser-design.md`.
   - Run writing-plans to turn it into tasks.
   - Write `export-web.mjs` and pin the `__bench.film` contract (types in `_lib/film-api.ts`).
1. **In parallel (two subagents):**
   - **A, bench port:** Part A.
   - **B, film pipeline:** Part B against a stub page that implements the film contract (a moving box), so capture,
     compose and encode are proven before the bench lands.
2. **Integrate:** point B at `/bench` and tune `timeline.mjs`. Render a **960×540 preview and a contact sheet; the
   founder approves it** before the final render.
3. **Review the bench:**
   - `baseline-ui` and `fixing-accessibility` on the changed tsx and css.
   - `web-animation-design` on every motion (AGENTS.md requires it).
   - A code-review subagent on the diff.
4. **Final render,** then the measurements, then a report with the path, size, length, codec, the shot list as
   rendered and every approximation (cursor sprite, synthetic window chrome).
5. **Commits:** small, signed commits on `design/step-2-handoff`. Check `git log --format=%G?` shows `G`. No push or
   PR unless the founder asks. Update AGENTS.md in the same commits: the `/bench` route, the `bench:export` and
   `film` scripts, the film directory in Layout, and the frozen old bench.

## Critical files
- New: `web/src/app/bench/**`, `web/public/bench/*` (generated), `docs/design/bench/export-web.mjs`,
  `docs/design/film/{timeline.mjs,capture.mjs,compose.html,compose.mjs}`
- Changed: `docs/design/three/kk3d.js` (ArrayBuffer init, optional colour tween), `web/package.json`,
  `package.json` (scripts), `.gitignore`, `web/eslint` config, `AGENTS.md`
- Reused: `docs/design/door/door.mjs` (`kitScript`, `k.ISO_CSS`), `door-kit.js` (`DK.scene`, `DK.SW`,
  `DK.OUTSIDE_PARTS`), `kk3d.js` (`makeView`, `makeHouse`, `centres`, `pick`, `bounds`), `check-move.mjs`
  (Playwright + ffmpeg pattern)

## Verification
- `npm run check` passes: types and lint across web and the root.
- One Playwright test (Chromium, desktop viewport) opens `/bench` and checks:
  - Both mode shows two panes.
  - 3D mode fills the stage.
  - Apart at 100% shows labels.
  - Picking a lantern style changes `__bench.film.state`.
  - There are no console errors.
- **Determinism:** capture the same beat twice and require byte-identical frames, or SSIM 1.0. This proves the fake
  clock drives all the motion.
- The filming-software measure step on the final mp4, then read the contact sheet before reporting.
- Open the mp4 and give the founder its path.

## Risks
- **Fake clock vs WebGL and next/script timing.** Fallback: CDP virtual time, or drive Motion values directly with
  `.jump()` per frame.
- **Small text softening in yuv420p.** Offer a ProRes 4444 copy if needed.
- **`kk3d` sign font.** It asks for Inter, which `/bench` doesn't load, so signs fall back to system-ui. Load Inter
  with `next/font` if they look off in the preview.
