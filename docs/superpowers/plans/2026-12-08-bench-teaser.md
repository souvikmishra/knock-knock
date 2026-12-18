# Asset bench teaser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the asset bench to a polished `/bench` route (shadcn/ui + motion/react) and render a 29 s, 1920×1080 teaser film of it, frame by frame.

> **Changed after review (founder, 2026-12-10).** The approved film is 29 s (870 frames) with sound: a music
> bed and effects from Pixabay (`docs/design/film/sounds/manifest.json`), AAC 48 kHz stereo at -18 ±1 LUFS and a
> true peak of -1 dBTP or lower. The end card is dark (`#0A0A0A`, a light title and a grey line) and holds for
> 5.5 s while the knock plays. The numbers below are updated to match; the 26 s / 780 frames / silent / `#FAFAFA`
> end card of the first draft are superseded.

**Architecture:**
- **Bench route.** A dev-only Next route reuses the existing plain-JS house kit (`door-kit.js`, `kk3d.js`, the anatomy kit), which is exported into `web/public/bench/` by a script.
- **Bench UI.** React holds the bench state. Camera, explode and split values are Motion values, so every visible move runs on rAF.
- **Film.** A Playwright runner drives `/bench?film=1` under a fake clock and screenshots each frame. A compositor page puts each frame in a window on a backdrop, adds a virtual camera and a cursor, and pipes the frames to ffmpeg.

**Tech Stack:** Next 16.4 (App Router), React 19.3, Tailwind 4, shadcn 4 (`base-nova`, Base UI), motion, three, Playwright 1.65, ffmpeg, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-08-bench-teaser-design.md`

## Global Constraints

**Workspace**
- Work in a git worktree on a new branch `design/bench-teaser`, cut from `design/step-2-handoff` HEAD. The main
  checkout has someone else's uncommitted work (`kk3d.js`, `door-kit.js`, `check-move.mjs`, `looks/build.mjs`, the v14
  files). Never stage or overwrite it.

**Commits**
- Every commit is GPG-signed. Never use `--no-gpg-sign`, `commit.gpgsign=false` or `--no-verify`.
- `git log --format=%G?` must show `G`. If signing fails, stop and ask.
- No push, no remote, no PR.

**Next and dependencies**
- Read `web/AGENTS.md` and the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code.
- New runtime deps (web workspace) are limited to: `three`, `motion`. Dev: `@types/three`. No other new packages. The
  film pipeline adds none.

**Bench UI**
- shadcn components come in through the CLI (`npx shadcn@latest add …` in `web/`), style `base-nova`, and import
  `cn` from `@/lib/utils`.
- Chrome is monochrome: shadcn neutral tokens, no gradients, glass, `backdrop-filter`, glows or ornamental shadows.
  Colour only comes from the house.
- Radius is 6 px for controls and 8 px for surfaces. Spacing uses the 4 px scale. Use the Geist font (already in
  `web/src/app/layout.tsx`), with weights 400/500 and 600 only for the asset title. Headings are sentence case. The
  readout uses `tabular-nums`.
- Motion: UI transitions are 150–200 ms ease-out (`[0.23, 1, 0.32, 1]`). Camera presets use a spring
  (`{ type: "spring", visualDuration: 0.5, bounce: 0 }`). Everything is interruptible. Under `prefers-reduced-motion`,
  values jump instead.
- `?film=1` turns off every CSS transition and animation (`*, *::before, *::after { transition: none !important;
  animation: none !important; }`), and hides `[data-film-hide]`.
- `kk-bench-v1` localStorage (keys `kk-bench-v1`, `-open`, `-mode`) keeps the old format.

**Film**
- 1920×1080, 30 fps, 870 frames (29.0 s), H.264 `yuv420p` CRF 16 preset slow `+faststart`, AAC 192k 48 kHz stereo
  (-18 ±1 LUFS, ≤ -1 dBTP). A web copy at CRF 22.
- Capture viewport 1440×810 CSS px at deviceScaleFactor 2. The window sits at 1600×900 px, centred on a `#FAFAFA`
  backdrop, with an 8 px radius and a 1 px `#EAEAEA` hairline.
- End card: "Knock Knock" and one line. Placeholder: "Coming soon"; the founder gives the final wording at the preview
  checkpoint. Use Geist, `#EDEDED` title and `#A1A1A1` line on `#0A0A0A`, held 5.5 s (frames 705–869).
- Output goes in `docs/design/film/out/` (gitignored).

**Docs**
- AGENTS.md is updated in the same commit as any command or layout change.

## Review Focus

1. **Saved tweaks from the old file bench** (`kk-bench-v1` written by `asset-bench.html`). `/bench` must open with
   those specs applied and must not crash on unknown keys. *Test: Task 4, "loads old saved tweaks".*
2. **No WebGL.** Show the SVG drawing with a short note, and disable 3D and Both. Never show a blank stage.
   *Test: Task 3, "falls back to the drawing without WebGL".*
3. **Reduced motion.** Presets, explode and the split jump to their end values, with no label stagger.
   *Test: Task 5, "reduced motion jumps".*
4. **Interrupting a move.** Drag while a preset spring runs, or press E mid-explode. The new input wins at once, with no
   snap-back to the old target. *Test: Task 3, "drag interrupts a preset".*
5. **Turning the short way round.** A preset from az 350 to az 0 turns 10°, not 350°. *Test: Task 2, `shortestTurn`.*

---

## File map

**Generated by `bench:export`**
- `docs/design/bench/export-web.mjs`: the `exportWeb(outDir)` export script.
- `web/public/bench/{kit.js,kit.css,house.glb}`: generated and committed.

**Changes to the shared 3D module**
- `docs/design/three/kk3d.js`, additive only: ArrayBuffer init and a colour blend.

**Bench route** (`web/src/app/bench/`)
- `page.tsx`: server shell, `notFound()` in production.
- `_lib/bench-data.ts`: tables ported from `bench.mjs`.
- `_lib/camera.ts`: `shortestTurn`, `camFor`.
- `_lib/changes.ts`: `diff`, `changesText`, saved-state load and save.
- `_lib/film-api.ts`: `BenchFilm` types.
- `_lib/kit.ts`: typed access to `window.DK` / `window.KK3D`, plus `loadKit()`.
- `_components/bench.tsx`: state owner and layout.
- `_components/stage.tsx`: SVG + GL panes, split, camera input.
- `_components/top-bar.tsx`, `asset-list.tsx`, `inspector.tsx`, `labels.tsx`, `control-bar.tsx`, `toast.tsx`.
- `_components/use-film.ts`: installs `window.__bench.film`.

**shadcn**
- `web/src/components/ui/*` (CLI): button, toggle-group, toggle, slider, tooltip, separator, scroll-area, input,
  textarea, kbd.

**Film** (`docs/design/film/`)
- `timeline.mjs`: beats, `cameraAt`, `cursorAt`, glide maths.
- `capture.mjs`: Playwright under a fake clock, writes frames and `track.json`.
- `compose.html` + `compose.mjs`: window, backdrop, camera, cursor, end card, then ffmpeg.
- `measure.mjs`: ffprobe, luma, tblend, contact sheet.
- `stub.html`: a fake bench that implements the film contract.

**Tests**
- `e2e/bench.spec.ts` (Chromium only).
- Vitest `*.test.ts` next to `_lib` files.
- `docs/design/**/*.test.mjs` (added to the `unit` project in `vitest.config.ts`).

---

### Task 0: Worktree

- [ ] **Step 1:** Create the worktree with superpowers:using-git-worktrees: branch `design/bench-teaser` from
  `design/step-2-handoff`. Then run `npm install` in it and check `npm run check` passes before any change.
- [ ] **Step 2:** Copy `docs/superpowers/specs/2026-12-08-bench-teaser-design.md` and this plan into the worktree
  (they are untracked in the main checkout). Commit them: `Add the bench teaser design and plan`. Delete the
  untracked copies from the main checkout only after the commit lands.

### Task 1: Kit export and the additive kk3d changes

**Files:**
- Create: `docs/design/bench/export-web.mjs`, `docs/design/bench/export-web.test.mjs`, `web/public/bench/*`
- Modify: `docs/design/three/kk3d.js` (`init`, `makeHouse`), `vitest.config.ts` (unit include
  `docs/design/**/*.test.mjs`), `package.json` (script `"bench:export": "node docs/design/bench/export-web.mjs"`),
  `web/eslint.config.mjs` (ignore `public/bench/**`), root `eslint.config.mjs` if it lints `docs/`.

**Interfaces:**
- Produces:
  - `exportWeb(outDir: string): { files: string[] }`. It writes three files:
    - `kit.js`: `kitScript()` + `door-kit.js` + `kk3d.js`, concatenated with a generated-file header comment.
    - `kit.css`: `k.ISO_CSS` + `door.css`.
    - `house.glb`: a byte copy of `docs/design/models/house.glb`.
  - `KK3D.init(THREE, GLTFLoader, glb: string | ArrayBuffer, swatches)`.
  - `house.update(spec, state, { blend?: boolean })`: with `blend: true`, each piece's current colour becomes its
    "from" colour.
  - `house.mix(t: number)`: sets every blended piece to lerp(from, target, t). At `t = 1` it equals a plain
    `update`.

- [ ] **Step 1:** Write `export-web.test.mjs` (Vitest, node), checking these after `exportWeb(tmp)`:
  - `kit.js` contains `const DK = (` and `const KK3D = (`.
  - `kit.js` has no line matching `/^export /m`.
  - `kit.css` contains a rule from `door.css` (its first selector).
  - `house.glb` bytes equal the source.
  - Running it twice gives identical output.
- [ ] **Step 2:** Run `npx vitest run --config vitest.film.config.ts docs/design/bench`. Expect FAIL (module missing).
- [ ] **Step 3:** Implement `exportWeb`. The CLI entry writes to `web/public/bench/`. It needs the anatomy kit at
  `~/.claude/skills/anatomy`, which `door.mjs` already resolves.
- [ ] **Step 4:** Run the test (PASS), then `npm run bench:export`.
- [ ] **Step 5:** Make the kk3d changes:
  - `init` accepts an ArrayBuffer and skips `atob` for it.
  - `update` takes an optional third argument.
  - `mix(t)` as above.

  The existing callers (`bench.mjs`, `looks/build.mjs`) must keep working unchanged.
- [ ] **Step 6:** Check the change with
  `node docs/design/bench/bench.mjs && node docs/design/looks/build.mjs && node docs/design/door/check-move.mjs nisha`.
  Expect all `ok`. Re-run `npm run bench:export`.
- [ ] **Step 7:** Commit: `Export the house kit for the web bench; let kk3d blend colours`. Add the `bench:export`
  line to AGENTS.md Commands.

### Task 2: Bench data, camera maths, saved changes and film contract (pure TS)

**Files:**
- Create: `web/src/app/bench/_lib/{bench-data,camera,changes,film-api}.ts` and `camera.test.ts`, `changes.test.ts`

**Interfaces:**
- Produces:
  - **From `bench-data.ts`:**
    - `HOUSES`, `ASSETS: Asset[]`, `PART: Record<string, [label, about, Control[]]>`, `APART`, `VIEWS`, `FOCUS`. All are
      copied value-for-value from `docs/design/bench/bench.mjs:177-257`.
    - `label(part)`.
    - `partsHere(asset, spec)`, ported from `bench.mjs:413-418`.
  - **From `camera.ts`:**
    - `shortestTurn(from: number, to: number): number` returns the target az nearest `from`.
    - `camFor(kind, { az, el, zoom, apart }, w, h)` returns `{ az, el, scale, size, focus }`. It ports `bench.mjs:291-295`
      exactly, without the half-degree rounding when `film` is set.
  - **From `changes.ts`:**
    - `diff(a, b)`.
    - `changesText(saved)`.
    - `loadSaved(): Saved` (try/catch; it merges into `{ specs: {}, st: {}, notes: {} }`).
    - `save(saved)`.
  - **From `film-api.ts`:**

```ts
export type Mode = "svg" | "gl" | "both";
export interface BenchFilm {
  ready(): Promise<void>;                       // kit, GL view and fonts loaded, first frame drawn
  open(id: string): void;
  setMode(m: Mode): void;
  setView(v: { az?: number; el?: number; zoom?: number }, o?: { animate?: boolean }): void;
  setApart(v: number, o?: { animate?: boolean }): void;
  select(part: string | null): void;
  change(path: string, val: unknown): void;
  rect(target: string): { x: number; y: number; w: number; h: number } | null; // CSS selector, or "part:<name>" on the visible view
  readonly state: { asset: string; mode: Mode; az: number; el: number; zoom: number; apart: number; sel: string | null; spec: unknown };
}
declare global { interface Window { __bench?: { film: BenchFilm } } }
```

- [ ] **Step 1:** Write the tests:
  - `shortestTurn(350, 0) === 360`, `shortestTurn(10, 350) === -10`, `shortestTurn(90, 45) === 45`.
  - `camFor("house", {az: 62, el: 22, zoom: 1, apart: 1}, 660, 660).focus` deep-equals `[28, -16, 92]`, and `.scale`
    ≈ `2 * 0.64`.
  - `changesText` of a saved spec with `wall.color` changed from `terracotta` to `sage` contains
    `Riya (riya)` and `  wall.color: "terracotta" -> "sage"`.
  - `loadSaved()` with a junk localStorage value (stub `globalThis.localStorage`) returns empty maps.
- [ ] **Step 2:** Run `npx vitest run --project web`. Expect FAIL.
- [ ] **Step 3:** Implement the four modules.
- [ ] **Step 4:** Run the tests (PASS) and `npm run check -w web`.
- [ ] **Step 5:** Commit: `Port the bench's data, camera maths and saved changes to TypeScript`.

### Task 3: Route shell, kit loading, the stage, and the Both → 3D split

**Files:**
- Create: `page.tsx`, `_lib/kit.ts`, `_components/{bench,stage}.tsx`, `e2e/bench.spec.ts`
- Modify: `web/package.json` (deps), `playwright.config.ts` (the webkit project `testIgnore: /bench/`), AGENTS.md
  (Layout: `/bench`, and the old bench frozen)

**Interfaces:**
- Consumes: Task 1's `web/public/bench/*` and `KK3D.init` with an ArrayBuffer; Task 2's `camFor`, `shortestTurn` and
  `bench-data`.
- Produces:
  - **`loadKit(): Promise<{ DK, KK3D }>`.** It injects `/bench/kit.css`, loads `/bench/kit.js` once, fetches
    `/bench/house.glb`, and calls `KK3D.init(three, GLTFLoader, buf, DK.SW)`. If WebGL is missing or init fails, it
    resolves with `KK3D: null`.
  - **`<Stage>`.** Props: `asset`, `spec`, `st`, `mode`, the Motion values `az`, `el`, `zoom`, `apart` and `split`
    (1 = Both, 0 = single), `sel`, `hover` and `isolate`, plus the callbacks `onPick(part)` and `onHover(part)`. It
    also exposes `rectOfPart(name)` via ref.

Steps:

- [ ] **Step 1: Install the dependencies.** In `web/`, run `npm i three motion -w web`, `npm i -D @types/three -w web`
  and `npx shadcn@latest add button toggle-group toggle slider tooltip separator scroll-area input textarea kbd`.
  `npm run check` passes.
- [ ] **Step 2: Write `e2e/bench.spec.ts`.** Skip it unless the project is chromium. The tests:
  - **"shows the drawing and the model side by side in Both"**
    1. `goto('/bench')` and click the `Both` radio.
    2. Expect `#v-svg svg.kk-scene` visible and `#v-gl canvas` visible.
    3. Their boxes overlap by less than 2 px.
  - **"3D fills the stage"**
    1. Click `3D`, then wait 600 ms.
    2. The `#v-gl` width is within 2 px of the `[data-stage]` width.
  - **"falls back to the drawing without WebGL"**
    1. `addInitScript` makes `HTMLCanvasElement.prototype.getContext` return `null` for `webgl`/`webgl2`.
    2. The SVG is visible and the `3D` radio is disabled.
    3. The text "3D needs WebGL" is visible.
  - **"drag interrupts a preset"**
    1. Click the `Three-quarter` preset.
    2. Within 50 ms, drag the stage 200 px to the left.
    3. After 800 ms, `__bench.film.state.az` is within 3° of (the az at drag start + 70), not 45.
  - **No console errors:** the page has no `pageerror` events in any test.
- [ ] **Step 3: Check the tests fail.** Run `npx playwright test e2e/bench.spec.ts --project chromium` (the emulators
  aren't needed for this file). Expect FAIL (404).
- [ ] **Step 4: Implement the route and stage.**
  - **SVG pane:** the same `DK.scene` / `DK.furniture` calls as `bench.mjs:304-316`.
  - **GL pane:** ports `bench.mjs:368-402` onto `loadKit`. It renders on demand: subscribe to the Motion values and
    request one rAF draw.
  - **Split:** the SVG pane's width is `split * 50%` in Both and 0 in 3D (100% in Drawing). The GL pane fills the rest.
    `split` animates with the UI ease over 450 ms. The pane caption sits in the top-left of each pane.
  - **Input:** drag turns the view (`az -= dx*0.35`, `el += dy*0.3`, clamped 0–89) after calling `.stop()` on all
    camera animations. The wheel zooms (0.5–3.5). Double-click resets. Keys work as in `bench.mjs:523-535`.
  - **Stage background:** flat `--muted`. No gradient.
- [ ] **Step 5:** Run the spec (PASS) and `npm run check`.
- [ ] **Step 6:** Commit: `Add the /bench route: the house drawn and in 3D, with a moving split`.

### Task 4: Top bar, asset list, inspector, notes, copy changes and toast

**Files:**
- Create: `_components/{top-bar,asset-list,inspector,toast}.tsx`
- Modify: `bench.tsx`, `e2e/bench.spec.ts`

**Interfaces:**
- Consumes: Task 2's `PART`, `changesText`, `loadSaved` and `save`; Task 3's `<Stage>`.

**What to build:**
- **Top bar:** ToggleGroups (single select) for Drawing / 3D / Both, Day / Night and Open / Closed. The active
  indicator is a `motion.span` with `layoutId` per group. Then Reset (outline) and Copy changes (default) Buttons.
- **Asset list:** a ScrollArea with sentence-case group headings. Each item shows the colour dot from
  `bench.mjs:408-410` and an "edited" meta.
- **Inspector:**
  - Wrap the content in `AnimatePresence mode="popLayout"` keyed by `sel`. Enter: opacity 0 → 1 and y 4 → 0. Exit:
    opacity → 0. 180 ms each.
  - Swatches are a ToggleGroup of 28 px round items, each with an `aria-label` naming the swatch key.
  - Chip options use a ToggleGroup.
  - The note is a Textarea that saves as you type.
- **Toast:** Motion, top centre, 200 ms, `role="status"`.
- **Copy changes:** the clipboard, with a fallback that is a Dialog-free box like `bench.mjs:576-581`.

Steps:

- [ ] **Step 1: Add the tests.**
  - **"changing the wall colour updates the model and Copy changes"**
    1. Select the `Front wall` part in the list, then click the swatch named `sage`.
    2. `__bench.film.state.spec.wall.color === "sage"`.
    3. Grant clipboard permission, click Copy changes, then read `navigator.clipboard.readText()`. It contains
       `wall.color: "terracotta" -> "sage"`.
  - **"loads old saved tweaks"**
    1. `addInitScript` sets `localStorage['kk-bench-v1']` to
       `{"specs":{"riya":{...riyaSpec, "leaf":{"style":"glazed","color":"cobalt"}, "zzz":1}},"st":{},"notes":{}}`.
    2. On load, `state.spec.leaf.style === "glazed"` and there are no page errors.
- [ ] **Step 2:** Run the tests. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests (PASS) and `npm run check`.
- [ ] **Step 5:** Commit: `Give the bench shadcn controls, a moving inspector and copy changes`.

### Task 5: Taking it apart, labels, isolate, presets and colour blend

**Files:**
- Create: `_components/{labels,control-bar}.tsx`
- Modify: `bench.tsx`, `stage.tsx`, `e2e/bench.spec.ts`

**Interfaces:**
- Consumes: Task 1's `house.update(..., { blend: true })` and `house.mix(t)`; Task 3's `<Stage>` and its Motion values.

**What to build:**
- **Control bar:** solid `--background`, 1 px border, 8 px radius. It holds:
  - view preset ToggleGroup buttons, which spring to `shortestTurn(az, preset)`
  - the Apart Slider (0–100)
  - an Isolate Toggle
  - keyboard hints in Tooltips with Kbd
- **Apart:** E and the Slider animate `apart`. Ports `setApart` (`bench.mjs:495-505`), including the turn to az 40 /
  el 28 when looking straight on, as Motion `animate` calls with the UI ease. The duration is
  `300 + |Δ| * 200 (+150 if it turns)` ms.
- **Labels:** port `drawLabels` (`bench.mjs:336-365`).
  - Tags are Buttons (ghost, 6 px radius).
  - When `apart` crosses 0.55, the tags and leaders enter with `staggerChildren: 0.025` (opacity and x ±6 px) and leave
    together in 120 ms.
- **Colour blend:** every `change()` to a swatch path calls `house.update(spec, st, { blend: true })`, then runs
  `animate(0, 1, { duration: 0.2, onUpdate: house.mix })`. The SVG pane just redraws.

Steps:

- [ ] **Step 1: Add the tests.**
  - **"taking it apart shows labels"**: press `e`, wait 900 ms. At least 8 `[data-label]` buttons are visible, and
    `state.apart === 1`.
  - **"picking a lantern style changes the model"**: click the `Lantern` label, then the `Globe` option.
    `state.spec.lantern === "globe"`.
  - **"reduced motion jumps"**
    1. `emulateMedia({ reducedMotion: "reduce" })`.
    2. Press `e`, then read state on the next animation frame: `apart === 1`.
    3. Click `Back`. On the next frame, `az === 270`.
- [ ] **Step 2:** Run the tests. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests (PASS) and `npm run check`.
- [ ] **Step 5:** Commit: `Take the house apart with labels that follow, and blend colour changes`.

### Task 6: Film hooks and `?film=1`

**Files:**
- Create: `_components/use-film.ts`
- Modify: `bench.tsx`, `e2e/bench.spec.ts`

**Interfaces:**
- Produces: `window.__bench.film: BenchFilm` (Task 2's type), installed when the bench mounts. This is the contract
  for Tasks 8–10.
  - `rect("part:<name>")` uses the visible view: `house.box` on GL, or the SVG `getBoundingClientRect`. It returns
    viewport CSS px.
  - `ready()` waits for `loadKit`, `document.fonts.ready` and two rAFs.

Steps:

- [ ] **Step 1: Add the tests.**
  - **"film mode is still and measurable"**
    1. `goto('/bench?film=1')` and `await ready()`.
    2. `getComputedStyle(firstButton).transitionDuration === "0s"`.
    3. `[data-film-hide]` is hidden.
    4. `rect('[data-mode-toggle="gl"]')` has width > 0.
    5. `setMode('gl')`, then press `e` and wait 900 ms. `rect('part:lantern')` is inside the stage box.
- [ ] **Step 2:** Run the tests. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests (PASS), then the whole `e2e/bench.spec.ts`.
- [ ] **Step 5:** Commit: `Let the film drive and measure the bench`.

### Task 7: Timeline and camera maths for the film (pure)

Runs in parallel with Tasks 3–6. It needs only the contract above.

**Files:**
- Create: `docs/design/film/timeline.mjs`, `docs/design/film/timeline.test.mjs`
- Modify: `.gitignore` (add `docs/design/film/out/`)

**Interfaces:**
- Produces:
  - `FPS = 30`, `TOTAL = 870`.
  - `BEATS`: an array of `{ id, from, to, actions, cam }`. Frames are taken from the spec's shot list: 0–105, 105–180,
    180–285, 285–435, 435–525, 525–630, 630–705, 705–870.
  - `glide(t)`: eases in over the first quarter, then holds a constant speed, and is continuous in value and slope.
  - `land(t)`: easeInOutCubic, used only where a beat ends on a hold.
  - `cameraAt(keys, frame)`: interpolates `{ zoom, cx, cy }` in window px. It clamps so the visible rect stays inside
    the 1920×1080 composition once `zoom ≥ 1`.
  - `cursorAt(path, frame)`: follows a quadratic Bézier between points (control point offset 12% perpendicular), with
    `land` timing. Returns `{ x, y, down }`.

Steps:

- [ ] **Step 1: Write the tests.**
  - `glide(0) === 0`, `glide(1) === 1`.
  - `glide` is monotonic over 1000 samples.
  - The slope over t ∈ [0.3, 1] is constant within 1e-9.
  - `cameraAt` at a key's frame equals that key.
  - Between keys, no frame-to-frame change in zoom exceeds 0.03.
  - The visible rect never leaves 0..1920 × 0..1080.
  - `BEATS` cover 0..870 with no gaps or overlaps.
- [ ] **Step 2:** Run `npx vitest run --config vitest.film.config.ts docs/design/film`. Expect FAIL.
- [ ] **Step 3:** Implement. Beat actions are data, e.g. `{ at: 120, click: '[data-mode-toggle="gl"]' }`,
  `{ at: 190, drag: { from: "stage:center", by: [-260, 90], frames: 70 } }`, `{ at: 440, key: "e" }`. Targets are
  resolved through `rect()` at capture time.
- [ ] **Step 4:** Run the tests (PASS).
- [ ] **Step 5:** Commit: `Add the teaser's timeline and camera maths`.

### Task 8: Deterministic capture against a stub

Runs in parallel with Tasks 3–6.

**Files:**
- Create: `docs/design/film/stub.html`, `docs/design/film/capture.mjs`, `docs/design/film/capture.test.mjs`

**Interfaces:**
- Consumes: Task 7's `BEATS`, `FPS` and `cursorAt`, and the `BenchFilm` contract.
- Produces:
  - `capture({ url, from, to, outDir, scale = 2 }): Promise<{ frames: number }>`. It writes
    `outDir/frames/%05d.png` and `outDir/track.json` (`[{ frame, cursor: {x, y, down}, rects: {...} }]`).
  - CLI: `node docs/design/film/capture.mjs [--url] [--from] [--to]`. The default url is
    `http://localhost:3200/bench?film=1`, and the CLI starts `npm run dev -w web -- --port 3200` itself if nothing
    answers.

**Clock:** `page.clock.install({ time: 0 })` runs before `goto`. Then, per frame:
1. apply the actions due on this frame through `page.mouse` / `page.keyboard`
2. `await page.clock.runFor(1000 / 30)`
3. wait 2 rAFs through `page.evaluate` (the real compositor)
4. take the screenshot

**Stub:** `stub.html` implements `ready` / `rect` / `state` and one button whose click moves a box 300 px over 500 ms
using rAF and `performance.now`.

Steps:

- [ ] **Step 1:** Write `capture.test.mjs` with a 60 s timeout. Capture frames 0–30 of `stub.html` twice, with a
  click at frame 5.
  - The SHA-256 hashes of every frame match between the two runs.
  - The box x at frame 20 (read from `track.json` rects) is within 1 px of `300 * (15 / 15)` clamped, i.e. 300.
- [ ] **Step 2:** Run it. Expect FAIL.
- [ ] **Step 3:** Implement. If `page.clock` doesn't stop rAF or performance from moving between steps (the hashes
  differ), fall back to CDP `Emulation.setVirtualTimePolicy({ policy: "pauseIfNetworkFetchesPending", budget: 33.33 })`
  and note it in the file header.
- [ ] **Step 4:** Run it (PASS).
- [ ] **Step 5:** Commit: `Capture the bench frame by frame under a fake clock`.

### Task 9: Compose, encode and measure

Runs in parallel with Tasks 3–6.

**Files:**
- Create: `docs/design/film/compose.html`, `compose.mjs`, `measure.mjs`, `compose.test.mjs`
- Modify: `package.json` (`"film": "node docs/design/film/capture.mjs && node docs/design/film/compose.mjs && node docs/design/film/measure.mjs"`),
  AGENTS.md (Commands and Layout)

**Interfaces:**
- Consumes: Task 8's `outDir/frames` and `track.json`; Task 7's `cameraAt`, `BEATS` and `TOTAL`.
- Produces:
  - **`compose({ inDir, out, size: [1920, 1080] | [960, 540], crf })`.** A Playwright page loads `compose.html` and,
    for each frame, calls `window.draw(frameDataUrl, cam, cursor, endCard)` on a canvas. It screenshots the canvas
    and pipes JPEGs (quality 0.95) to ffmpeg:
    `-f image2pipe -framerate 30 -c:v mjpeg -i - -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart`.
  - **`compose.html`:**
    - The backdrop is `#FAFAFA`.
    - The window is 1600×900 at (160, 90), with an 8 px radius clip and a 1 px `#EAEAEA` hairline. Its 28 px title
      strip carries three 10 px neutral dots, no logo.
    - The frame is drawn with `imageSmoothingQuality = "high"`, and the camera transform is applied to the whole
      composition.
    - The cursor is a hand-drawn 22 px arrow SVG (black fill, 1.5 px white stroke). It scales to 0.9 for 4 frames on
      `down`.
    - End card: Geist from Google Fonts. "Knock Knock" at 96 px weight 500, tracking -0.06em; the line at 32 px in
      `#4D4D4D`.
  - **`measure(file)`** prints:
    - the ffprobe duration, frame count and rate
    - the luma steps over 3/255 away from beat boundaries
    - the tblend spikes
    - writes `out/contact.png`: each beat's middle frame plus the frames either side of the end-card cut, tiled 3×4
      at 640 px

Steps:

- [ ] **Step 1:** Write `compose.test.mjs`. Compose the stub capture from Task 8 at 960×540.
  - ffprobe reports 31 frames at 30 fps, `yuv420p` and h264.
  - The pixel at (5, 5) of frame 0 is `#FAFAFA` ± 2 when the camera is at zoom 1.
- [ ] **Step 2:** Run it. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it (PASS), then run `measure.mjs` on the stub video and read `contact.png`.
- [ ] **Step 5:** Commit: `Compose the teaser in a window with a camera and cursor, then encode and measure it`.

### Task 10: Integrate, preview, founder checkpoint

**Files:**
- Modify: `docs/design/film/timeline.mjs` (targets, cam keys and swatch picks)

- [ ] **Step 1: Wire the beats to the real bench.**
  - Beat 1: open `riya`, Street (90°, 7°), **Both**, day.
  - Beat 2: click `3D`.
  - Beat 3: drag the stage to about 40°/28°.
  - Beat 4: the inspector picks:
    - Front wall finish `plaster`
    - wall colour: my pick from `DK.SW.wall` that contrasts with the door
    - door colour
    - Door metal `brass`
  - Beat 5: drag the Apart slider to 100.
  - Beat 6: click the `Lantern` label, then `Globe`.
  - Beat 7: drag Apart to 0.
  - Beat 8: end card.
- [ ] **Step 2: Render the preview.** Run `npm run film -- --size 960x540`. Read `contact.png`, and view frames around
  each beat at 100%. Fix aims from what you see.
- [ ] **Step 3: Founder checkpoint.** Show the founder the preview mp4 path and the contact sheet (`open` them). Ask for:
  - approval of the shots and colours
  - the end-card line

  **Stop until they answer.**
- [ ] **Step 4:** Commit: `Wire the teaser to the bench`.

### Task 11: Reviews and fixes

- [ ] **Step 1:** Run `baseline-ui`, `fixing-accessibility` and `web-animation-design` on `web/src/app/bench/**`.
  Apply the fixes, then re-run `e2e/bench.spec.ts` and `npm run check`.
- [ ] **Step 2:** Dispatch a code-review subagent on `git diff design/step-2-handoff...HEAD`, then fix the confirmed
  findings.
- [ ] **Step 3:** Commit each concern separately.

### Task 12: Final render and report

- [ ] **Step 1:** Run `npm run film` at 1920×1080 with the founder's end-card line. Also write the CRF 22 web copy
  (`teaser-web.mp4`).
- [ ] **Step 2:** Check `measure.mjs`:
  - 870 frames, 29.0 s, 30 fps; audio AAC 48 kHz stereo, -18 ±1 LUFS, ≤ -1 dBTP
  - no luma blinks; tblend spikes only at the end-card cut

  Read `contact.png` and watch the mp4 at full size.
- [ ] **Step 3:** Run `npm run check`, `npx vitest run --project unit --project web` and `npm run test:film`. Confirm
  `git log design/step-2-handoff..HEAD --format=%G?` is all `G`.
- [ ] **Step 4:** Report to the founder:
  - the path, size, length and codec
  - the shot list as rendered
  - the approximations: drawn cursor, synthetic window strip, no motion blur

  Then ask how they want the branch brought back into `design/step-2-handoff` (merge vs leave).
