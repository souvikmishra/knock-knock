// Capture the bench teaser frame by frame under a fake clock (Task 8):
//   node docs/design/film/capture.mjs [--url URL] [--from N] [--to N] [--out DIR] [--scale 2] [--swiftshader]
// Writes <out>/frames/%05d.png (numbered by absolute frame), <out>/track.json and <out>/cam.json. The default url is
// http://localhost:3200/bench?film=1; if nothing answers there, it starts `npm run dev -w web -- --port 3200` and stops
// it on exit. Frames before --from are played (actions and clock) but not shot, so a range starts in the right state.
//
// The clock. `page.clock.install({ time: 0 })` runs before `goto`, so Date, timers, requestAnimationFrame and
// performance.now are Playwright's fakes from the page's first line. Time flows in real time while the page loads, so
// `__bench.film.ready()` (which awaits two rAFs) resolves on its own. Then `pauseAt(BASE)` stops the clock at a fixed
// tick count: pauseAt fast-forwards by (BASE - now), which lands on the same ticks every run however long the load
// took. From there time only moves when the capture says so. Per frame f:
//   1. apply the actions due on f as real input (page.mouse, page.keyboard) or film calls (page.evaluate)
//   2. wait one real compositor frame (rAF-aligned input such as mousemove is delivered at the next frame) and drain
//      the page's real macrotask queue (React schedules renders on MessageChannel, which the fake clock leaves alone)
//   3. run the clock to BASE + (f + 1) * 32. Playwright's fake rAF only fires on a 16 ms grid (multiples of 16 ticks),
//      so a true 1/30 s step (33.3 ms) samples the page at 32 or 48 ms intervals and motion judders (a 19 px step, then
//      a 29 px one). 32 ms is the grid step nearest 1/30 s: every frame then ends on a rAF at exactly its frame time and
//      every step is the same. The cost: page time runs at 0.96x, so a 500 ms page animation spans 15.6 frames (520 ms
//      of film) instead of 15. Input is per frame, so the timeline's frame counts are unaffected.
//   4. drain macrotasks again, then wait two real compositor frames so the drawing is painted and composited, then
//      screenshot. The real frames are awaited in a CDP isolated world: its requestAnimationFrame is the browser's own
//      (the fake clock only replaces the main world's), so waiting on it never needs the fake clock to move.
// Every timestamp the page can read is a function of the frame number, so the same input gives the same pixels. The
// stub test (capture.test.mjs) proves it with SHA-256 over every frame of two runs. No CDP virtual-time fallback needed.
//
// Pre-roll. Setup and key actions may sit on negative frames: the loop starts on the earliest of them (the clock is paused
// there instead of at BASE), plays those frames exactly like any other and shoots none of them. So the opening setup
// (open, mode, view, day) runs at, say, frame -45 and has 1.5 s of page time to settle before frame 0 is shot. Mouse
// actions can't start before frame 0, where the cursor path begins.
//
// Actions (timeline.mjs documents the schema) are resolved when they start, not before frame 0, so a target that moved
// is aimed at where it is then. Targets go through __bench.film.rect(); "stage:center" is the centre of [data-stage].
//   move   the cursor travels from where it is at `at` to the target's centre over `frames` (default 15)
//   click  the click lands on `at`: the cursor travels in (15 frames, shorter if it's already busy or at the start),
//          presses 3 frames before `at` and releases on `at`, so the page's click fires on frame `at`
//   drag   presses on `from` at `at` (travelling in first if needed), moves by [dx, dy] or to a target over `frames`,
//          holds 2 frames, releases
//   key    page.keyboard.press on `at`        setup  __bench.film[method](...args) on `at`
// The cursor path is cursorAt() from timeline.mjs; page.mouse follows it every frame and presses or releases exactly on
// the frames where `down` flips. A target that doesn't exist (or a film method that doesn't) logs a warning and the
// action is skipped. track.json holds, per captured frame, { frame, cursor: {x, y, down}, rects } for the `track`
// targets (merged with any frames outside the range already in the file); cam.json holds the camera keys in comp px.
import { chromium } from "../../../node_modules/@playwright/test/index.mjs";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BEATS, CLICK_PRESS, CURSOR_START, DRAG_HOLD, FPS, PAGE, TOTAL, cursorAt, pageToComp } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..", "..");
export const DEFAULT_URL = "http://localhost:3200/bench?film=1";
export const DEFAULT_OUT = join(HERE, "out");
/** Fake ms at the start of frame 0: on the 16 ms rAF grid, and far enough out that no page load reaches it first. */
const BASE = 1_000_000;
/** Fake ms per frame: the 16 ms rAF grid step nearest 1000 / FPS (see the header). */
export const FRAME_MS = 16 * Math.round(1000 / FPS / 16);
const TRAVEL = 15; // frames a click or drag takes to reach its target
const PRESS = CLICK_PRESS; // frames a click is held down (shared with sound.mjs, which clicks on the same frames)
const HOLD = DRAG_HOLD; // frames a drag holds still before releasing
const frameTime = (f) => BASE + f * FRAME_MS;
const pad = (f) => String(f).padStart(5, "0");
const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
// WebGL: the real GPU on a Mac, the software renderer elsewhere (as check-move.mjs)
const GPU = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const SWIFTSHADER = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

/** Camera keys in comp px, one per frame (the later key wins where beats share a boundary). */
function camKeys(cams) {
  const byFrame = new Map();
  for (const k of [...cams].sort((a, b) => a.frame - b.frame)) byFrame.set(k.frame, k);
  return [...byFrame.values()];
}

/**
 * Capture frames `from`..`to` (inclusive) of `url` under a fake clock. Returns { frames, warnings }.
 * `actions` default to every beat's actions, `cams` to every beat's camera keys.
 */
export async function capture({
  url = DEFAULT_URL, from = 0, to = TOTAL - 1, outDir = DEFAULT_OUT, scale = 2, track = [],
  actions = BEATS.flatMap((b) => b.actions), cams = BEATS.flatMap((b) => b.cam),
  cursorStart = CURSOR_START, swiftshader = false, log = console,
} = {}) {
  const warnings = [];
  const warn = (msg) => { warnings.push(msg); log.warn(`capture: ${msg}`); };
  mkdirSync(join(outDir, "frames"), { recursive: true });

  const browser = await chromium.launch({ args: swiftshader ? SWIFTSHADER : GPU });
  try {
    const context = await browser.newContext({ viewport: { width: PAGE[0], height: PAGE[1] }, deviceScaleFactor: scale });
    const page = await context.newPage();
    page.on("pageerror", (e) => warn(`page error: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && warn(`console error: ${m.text()}`));

    await page.clock.install({ time: 0 });
    await page.goto(url, { waitUntil: "load", timeout: 180_000 });
    for (let t0 = Date.now(); !(await page.evaluate(() => !!window.__bench?.film)); ) {
      if (Date.now() - t0 > 120_000) throw new Error(`no window.__bench.film on ${url} after 120 s`);
      await new Promise((r) => setTimeout(r, 100));
    }
    await page.evaluate(() => window.__bench.film.ready());
    const loadedAt = await page.evaluate(() => performance.now());
    const sorted = [...actions].sort((a, b) => a.at - b.at);
    for (const a of sorted) if (a.at < 0 && !a.setup && !a.key) throw new Error(`a mouse action can't start before frame 0 (at ${a.at})`);
    const first = Math.min(0, ...sorted.map((a) => a.at)); // the pre-roll's first frame
    if (loadedAt >= frameTime(first)) throw new Error(`the page took ${loadedAt} fake ms to load, past the first frame (${frameTime(first)})`);
    await page.clock.pauseAt(frameTime(first));
    let ticks = frameTime(first);

    // real compositor frames, awaited where the fake clock can't reach
    const cdp = await context.newCDPSession(page);
    const { frameTree } = await cdp.send("Page.getFrameTree");
    const { executionContextId } = await cdp.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id, worldName: "film-capture" });
    const realFrames = (n) => cdp.send("Runtime.evaluate", {
      contextId: executionContextId, awaitPromise: true,
      expression: `new Promise((r) => { let n = ${n}; const f = () => (--n ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); })`,
    });
    // let the page's real macrotasks (React's MessageChannel scheduler) run to the end
    const drain = () => page.evaluate(() => new Promise((r) => {
      const c = new MessageChannel();
      let n = 3;
      c.port1.onmessage = () => (--n ? c.port2.postMessage(0) : (c.port1.close(), r()));
      c.port2.postMessage(0);
    }));
    const rects = (targets) => page.evaluate((ts) => {
      const film = window.__bench.film;
      const rect = (t) => {
        try { return film.rect(t.startsWith("stage:") ? "[data-stage]" : t); } catch { return null; } // e.g. a bad selector
      };
      return Object.fromEntries(ts.map((t) => [t, rect(t)]));
    }, targets);
    const point = async (target, f, what, instead = "skipping it") => {
      const r = (await rects([target]))[target];
      if (!r) warn(`frame ${f}: ${what} target ${target} isn't on the page; ${instead}`);
      return r && centre(r);
    };

    // the cursor path grows as actions start; points only ever go after the frame being played
    const path = [{ frame: 0, x: cursorStart[0], y: cursorStart[1], down: false }];
    const add = (frame, { x, y }, down = false) => path.push({ frame: Math.max(frame, path.at(-1).frame), x, y, down });
    const startOf = (a) => (a.click ? a.at - PRESS - TRAVEL : a.drag ? a.at - TRAVEL : a.at);
    const mouse = sorted.filter((a) => a.move || a.click || a.drag);
    let next = 0;
    // a point where the cursor sets off for `to` (unless it is there already); returns the frame it arrives on
    const travel = (f, to, arrive) => {
      const last = path.at(-1);
      const start = Math.max(f, last.frame);
      if (Math.hypot(to.x - last.x, to.y - last.y) > 0.5) add(start, last);
      return Math.max(arrive, start);
    };
    const startMouse = async (a, f) => {
      if (a.move) {
        const p = await point(a.move, f, "move");
        if (!p) return;
        const last = path.at(-1);
        const start = Math.max(f, last.frame);
        add(start, last);
        add(start + (a.frames ?? TRAVEL), p);
      } else if (a.click) {
        const p = await point(a.click, f, "click");
        if (!p) return;
        const press = travel(f, p, a.at - PRESS);
        const release = Math.max(a.at, press + 1);
        if (release !== a.at) warn(`frame ${a.at}: click on ${a.click} lands late, on frame ${release} (the cursor was busy)`);
        add(press, p, true);
        add(release, p, false);
      } else {
        const d = a.drag;
        const p = await point(d.from, f, "drag");
        const q = d.to ? await point(d.to, f, "drag to") : p && { x: p.x + d.by[0], y: p.y + d.by[1] };
        if (!p || !q) return;
        const press = travel(f, p, a.at);
        if (press !== a.at) warn(`frame ${a.at}: drag from ${d.from} starts late, on frame ${press} (the cursor was busy)`);
        add(press, p, true);
        add(press + d.frames, q, true);
        add(press + d.frames + HOLD, q, false);
      }
    };

    const keys = camKeys(cams);
    const camOut = new Map();
    const resolveCams = async (f, pending) => {
      for (const k of pending) {
        let [x, y] = Array.isArray(k.focus) ? k.focus : [PAGE[0] / 2, PAGE[1] / 2];
        if (!Array.isArray(k.focus)) {
          const p = await point(k.focus, f, `camera key ${k.frame}`, "aiming at the page centre");
          if (p) ({ x, y } = p);
        }
        const [cx, cy] = pageToComp([x, y]);
        camOut.set(k, { frame: k.frame, zoom: k.zoom, cx, cy, ...(k.ease ? { ease: k.ease } : {}) });
      }
    };

    const rows = [];
    let mx = NaN;
    let my = NaN;
    let mdown = false;
    for (let f = first; f <= to; f++) {
      while (next < mouse.length && startOf(mouse[next]) <= f) await startMouse(mouse[next++], f);
      for (const a of sorted) {
        if (a.at !== f || !a.setup) continue;
        const [method, ...args] = a.setup;
        const err = await page.evaluate(([m, as]) => {
          const film = window.__bench.film;
          if (typeof film[m] !== "function") return `__bench.film.${m} isn't a function`;
          try { film[m](...as); } catch (e) { return String(e); }
          return null;
        }, [method, args]);
        if (err) warn(`frame ${f}: setup ${method} skipped: ${err}`);
      }
      const c = cursorAt(path, f);
      if (c.x !== mx || c.y !== my) await page.mouse.move(c.x, c.y);
      [mx, my] = [c.x, c.y];
      if (c.down !== mdown) await (c.down ? page.mouse.down() : page.mouse.up());
      mdown = c.down;
      for (const a of sorted) if (a.at === f && a.key) await page.keyboard.press(a.key);

      await realFrames(1);
      await drain();
      const t = frameTime(f + 1);
      await page.clock.runFor(t - ticks);
      ticks = t;
      await drain();
      await realFrames(2);

      if (f >= from) {
        await page.screenshot({ path: join(outDir, "frames", `${pad(f)}.png`), caret: "hide" });
        rows.push({ frame: f, cursor: { x: c.x, y: c.y, down: c.down }, rects: track.length ? await rects(track) : {} });
      }
      await resolveCams(f, keys.filter((k) => k.frame === f));
    }
    const late = keys.filter((k) => k.frame > to);
    if (late.length) warn(`camera keys after frame ${to} (${late.map((k) => k.frame).join(", ")}) are aimed at frame ${to}`);
    await resolveCams(to, late);

    const trackFile = join(outDir, "track.json");
    const kept = existsSync(trackFile) ? JSON.parse(readFileSync(trackFile, "utf8")).filter((r) => r.frame < from || r.frame > to) : [];
    writeFileSync(trackFile, JSON.stringify([...kept, ...rows].sort((a, b) => a.frame - b.frame), null, 1));
    writeFileSync(join(outDir, "cam.json"), JSON.stringify(keys.map((k) => camOut.get(k)), null, 1));
    return { frames: rows.length, warnings };
  } finally {
    await browser.close();
  }
}

const answers = async (url) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return r.status < 500;
  } catch {
    return false;
  }
};

/** Start `next dev` for web on the url's port if nothing answers there. Returns a stop function. */
export async function ensureServer(url) {
  const u = new URL(url);
  if (!u.protocol.startsWith("http") || (await answers(url))) return () => {};
  const port = u.port || "80";
  console.log(`capture: nothing at ${u.origin}; starting next dev on port ${port}`);
  const child = spawn("npm", ["run", "dev", "-w", "web", "--", "--port", port], { cwd: ROOT, detached: true, stdio: "ignore" });
  const stop = () => { try { process.kill(-child.pid, "SIGTERM"); } catch { /* already gone */ } };
  process.on("exit", stop);
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { stop(); process.exit(130); });
  for (let t0 = Date.now(); !(await answers(url)); ) {
    if (child.exitCode !== null) throw new Error(`next dev exited with code ${child.exitCode}`);
    if (Date.now() - t0 > 180_000) { stop(); throw new Error(`next dev didn't answer at ${url} within 180 s`); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return stop;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
  const url = opt("--url", DEFAULT_URL);
  const from = Number(opt("--from", 0));
  const to = Number(opt("--to", TOTAL - 1));
  const outDir = resolve(opt("--out", DEFAULT_OUT));
  const scale = Number(opt("--scale", 2));
  const stop = await ensureServer(url);
  try {
    const t0 = Date.now();
    const { frames, warnings } = await capture({ url, from, to, outDir, scale, swiftshader: args.includes("--swiftshader") });
    console.log(`capture: ${frames} frames (${from}-${to}) in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${join(outDir, "frames")}`);
    if (warnings.length) console.log(`capture: ${warnings.length} warning(s), above`);
  } finally {
    stop();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
