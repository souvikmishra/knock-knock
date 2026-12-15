// Check the street <-> door camera move frame by frame (round 5.7):
//   node docs/design/door/check-move.mjs [key ...] [--mode day|dark] [--steps 61]
// For each house it scrubs the move from t = 0 to 1 with no clock, screenshots the phone at every step, and with ffmpeg
// writes a 60 fps video and a contact sheet to docs/design/door/out/move-<key>-<mode>/. It scores both ends against
// the real thing (SSIM of the house region: street before the tap vs t = 0, live door view vs t = 1), checks the door
// path is smooth, then plays the real move (tap, Back) measuring frame gaps and checking nothing is left behind.
// Needs ffmpeg on PATH and the built page (node docs/design/looks/build.mjs).
import { chromium } from "../../../node_modules/@playwright/test/index.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : d; };
// the latest round (v19) by default; --page v14 / v13 check earlier ones (v13: round 5.7 pre-drawn frames)
const PAGE = "file://" + join(HERE, "..", `step-2-looks-${opt("--page", "v19")}.html`);
const mode = opt("--mode", "day"), steps = Number(opt("--steps", 61));
const keys = args.length ? args : ["nisha"];
const SCALE = 2; // screenshot pixels per phone pixel
const ff = (...a) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// How well a frame lines up with the live drawing: MSE of the house region at offsets of a quarter of a screen pixel,
// against a control (the live picture against itself moved one whole screen pixel). The browser snaps layers to the
// pixel grid, which a page can't read, so a sub-pixel offset is allowed; a whole pixel, or any part that differs, isn't.
const alignOf = (a, b, region) => page.evaluate(async ([A, C, R]) => {
  const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
  const [ia, ic] = await Promise.all([load(A), load(C)]);
  const { x: X, y: Y, w: W, h: H } = R;
  const px = (img, dx, dy) => { const cv = new OffscreenCanvas(W, H), x = cv.getContext("2d"); x.drawImage(img, -X + dx, -Y + dy); return x.getImageData(0, 0, W, H).data; };
  const mse = (p, q) => { let e = 0; for (let i = 0; i < p.length; i += 4) e += (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2; return e / (W * H * 3); };
  const ref = px(ia, 0, 0); let best = [0, 0, Infinity];
  for (let dx = -1.5; dx <= 1.501; dx += 0.25) for (let dy = -1.5; dy <= 1.501; dy += 0.25) { const e = mse(ref, px(ic, dx, dy)); if (e < best[2]) best = [dx, dy, e]; }
  return { best, at0: mse(ref, px(ic, 0, 0)), control: mse(ref, px(ia, 1, 0)) };
}, [a, b, region]);
const dataUrl = (f) => "data:image/png;base64," + readFileSync(f).toString("base64");
const ssimScore = (a, b, crop) => {
  try {
    const r = execFileSync("sh", ["-c", `ffmpeg -i "${a}" -i "${b}" -lavfi "[0]crop=${crop}[x];[1]crop=${crop}[y];[x][y]ssim" -f null - 2>&1`], { encoding: "utf8" });
    return Number(r.match(/All:([\d.]+)/)[1]);
  } catch (e) { return NaN; }
};

// WebGL: the real GPU on a Mac (honest frame times), the software renderer elsewhere
const GPU = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ args: GPU });
const page = await browser.newPage({ viewport: { width: 1440, height: 1700 }, deviceScaleFactor: SCALE });
const errors = []; page.on("pageerror", (e) => errors.push(e.stack)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(PAGE); await page.waitForTimeout(1500);
await page.waitForFunction(() => !document.querySelector('script[type="importmap"]') || document.documentElement.dataset.three, null, { timeout: 30000 });
await page.evaluate((m) => __kk.setUI(m), mode); await page.waitForTimeout(300);
const hero = page.locator("#s-hero");
// the phone's screen, so crops are in phone pixels x SCALE
const box = await page.evaluate(() => { const s = document.getElementById("s-hero"), r = s.getBoundingClientRect(); const z = parseFloat(getComputedStyle(s.parentElement).zoom) || 1; return { w: r.width, h: r.height, z }; });
const px = (v) => Math.round(v * box.z * SCALE);
// the house region: below the header, above the door view's words (phone pixels)
const crop = `${px(390)}:${px(540)}:0:${px(150)}`;
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); if (!ok) failed++; };

for (const key of keys) {
  const dir = join(HERE, "out", `move-${key}-${mode}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  console.log(`\n${key} (${mode})`);
  await page.evaluate((k) => __kk.hero.travelTo(__kk.hero.order().indexOf(k)), key); await page.waitForTimeout(2600);
  await page.waitForFunction((k) => { __kk.hero.flipFor(k, true); return __kk.hero.flipReady(k); }, key, { timeout: 20000 });
  await hero.screenshot({ path: join(dir, "street.png") });
  // scrub
  for (let s = 0; s < steps; s++) {
    await page.evaluate(([k, t]) => __kk.hero.scrub(k, t), [key, s / (steps - 1)]);
    if (s === 0) await page.waitForTimeout(250); // let the street header finish fading
    await hero.screenshot({ path: join(dir, `f${String(s).padStart(3, "0")}.png`) });
  }
  await page.evaluate(() => __kk.hero.scrubEnd());
  ff("-framerate", "60", "-i", join(dir, "f%03d.png"), "-vf", "scale=780:-2", "-pix_fmt", "yuv420p", join(dir, `move-${key}.mp4`));
  ff("-i", join(dir, "f%03d.png"), "-vf", "select='not(mod(n\\,4))',scale=260:-1,tile=8x2:padding=4:color=white", "-frames:v", "1", join(dir, "sheet.png"));
  // the real move
  await page.waitForTimeout(300);
  const db = await page.locator(`#s-hero [data-door][data-key="${key}"]`).boundingBox();
  await page.evaluate(() => { window.__gaps = []; let last = performance.now(); const t0 = last; const tick = (now) => { window.__gaps.push(now - last); last = now; if (now - t0 < 800) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.mouse.click(db.x + db.width / 2, db.y + db.height / 2);
  await page.waitForTimeout(1100);
  const gapsIn = await page.evaluate(() => window.__gaps);
  await hero.screenshot({ path: join(dir, "door.png") });
  // the door view with its words hidden, to compare only the house with t = 1
  await page.evaluate(() => document.querySelectorAll('#s-hero [data-view="door"] > .hdr, #s-hero [data-view="door"] > .who, #s-hero [data-view="door"] > .actions, #s-hero [data-view="door"] > .doorcard').forEach((e) => (e.style.visibility = "hidden")));
  await hero.screenshot({ path: join(dir, "door-bare.png") });
  await page.evaluate(() => document.querySelectorAll('#s-hero [data-view="door"] > *').forEach((e) => (e.style.visibility = "")));
  const last = join(dir, `f${String(steps - 1).padStart(3, "0")}.png`);
  const region = { x: 0, y: px(150), w: px(390), h: px(540) };
  for (const [label, a, b] of [["street vs first frame", "street.png", "f000.png"], ["door view vs last frame", "door-bare.png", last]]) {
    const r = await alignOf(dataUrl(join(dir, a)), dataUrl(b.startsWith("/") ? b : join(dir, b)), region);
    const [bx, by, be] = r.best, off = Math.max(Math.abs(bx), Math.abs(by));
    check(off < 1 && be < r.control * 0.5, `${label}: lines up within ${off} screen px (MSE ${be.toFixed(1)} aligned, ${r.at0.toFixed(1)} as drawn; a 1 px shift of the live picture scores ${r.control.toFixed(1)})`);
  }
  const path = await page.evaluate((k) => { const j = __kk.hero.flipFor(k); return j.frames.map((f) => [f.X, f.Y, f.w]); }, key);
  if (path.length < 2) console.log("  (live camera: no pre-drawn frames; the door's path is the eased camera itself)");
  else {
  const stepsOf = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]));
  const mean = stepsOf.reduce((a, b) => a + b, 0) / stepsOf.length, worstStep = Math.max(...stepsOf);
  const peak = Math.max(...stepsOf.map((v, i) => (i ? Math.abs(v - stepsOf[i - 1]) : 0)));
  check(peak <= mean * 0.6 + 1, `door path changes speed smoothly (mean step ${mean.toFixed(2)} px, largest ${worstStep.toFixed(2)}, largest jump in speed ${peak.toFixed(2)})`);
  }
  const gi = gapsIn.slice(2);
  console.log(`  tap -> door: ${gi.length} frames in 800 ms, worst gap ${Math.max(...gi).toFixed(1)} ms, gaps over 34 ms: ${gi.filter((g) => g > 34).length}`);
  await page.evaluate(() => { window.__gaps = []; let last = performance.now(); const t0 = last; const tick = (now) => { window.__gaps.push(now - last); last = now; if (now - t0 < 700) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.locator('#s-hero [data-view="door"] [data-s="idle"] [data-back]').click();
  await page.waitForTimeout(900);
  const go = (await page.evaluate(() => window.__gaps)).slice(2);
  console.log(`  back -> street: ${go.length} frames in 700 ms, worst gap ${Math.max(...go).toFixed(1)} ms, gaps over 34 ms: ${go.filter((g) => g > 34).length}`);
  const left = await page.evaluate(() => { const s = document.getElementById("s-hero"); return { canvas: s.querySelectorAll("canvas.flipcv").length, entering: s.querySelectorAll(".entering").length, atDoor: s.querySelectorAll(".at-door").length, hiddenTiles: [...s.querySelectorAll(".tile")].filter((t) => t.style.visibility === "hidden").length, doorOpen: !s.querySelector('[data-view="door"]').hidden, layersMoved: [...s.querySelectorAll(".layer")].some((l) => l.style.translate || l.style.opacity) }; });
  check(Object.values(left).every((v) => !v), `nothing left after Back ${JSON.stringify(left)}`);
  await hero.screenshot({ path: join(dir, "after.png") });
  const s2 = ssimScore(join(dir, "street.png"), join(dir, "after.png"), crop);
  check(s2 >= 0.99, `street after Back matches street before, SSIM ${s2.toFixed(4)}`);
  console.log(`  frames in memory: ${(await page.evaluate(() => __kk.hero.flipBytes()) / 1048576).toFixed(1)} MB`);
  console.log(`  sheet: ${join(dir, "sheet.png")}`);
}
// The off-centre tap, filmed in real time: the street is left 140 px short of the house, the door is tapped, the street
// walks over and the camera turns. Every video frame goes into a sheet, to catch a second house, the old glide or a pop.
{
  const key = keys[0], dir = join(HERE, "out", `move-${key}-${mode}`, "video"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  console.log(`\noff-centre tap on ${key}, filmed`);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1700 }, recordVideo: { dir, size: { width: 1440, height: 1700 } } });
  const v = await ctx.newPage(); v.on("pageerror", (e) => errors.push(e.stack));
  await v.goto(PAGE); await v.waitForTimeout(1200);
  await v.waitForFunction(() => !document.querySelector('script[type="importmap"]') || document.documentElement.dataset.three, null, { timeout: 30000 });
  await v.evaluate((m) => __kk.setUI(m), mode);
  const hb = await v.locator("#s-hero").boundingBox();
  await v.evaluate((k) => { const h = __kk.hero, i = h.order().indexOf(k); h.travelTo(i); }, key); await v.waitForTimeout(2400);
  await v.evaluate((k) => { const h = __kk.hero, i = h.order().indexOf(k); h.cam = h.camFor(i) - 140; }, key); await v.waitForTimeout(600);
  const db = await v.locator(`#s-hero [data-door][data-key="${key}"]`).boundingBox();
  const t0 = Date.now();
  await v.mouse.click(db.x + db.width / 2, db.y + db.height / 2);
  let sawCanvas = false, opened = -1;
  for (let k = 0; k < 60; k++) {
    const st = await v.evaluate(() => ({ cv: !!document.querySelector("#s-hero canvas.flipcv") || !!document.querySelector("#s-hero .street-view.at-door"), open: !document.querySelector('#s-hero [data-view="door"]').hidden && !document.querySelector("#s-hero .entering") }));
    sawCanvas ||= st.cv; if (st.open && opened < 0) { opened = Date.now() - t0; break; }
    await v.waitForTimeout(50);
  }
  await v.waitForTimeout(700);
  await v.locator('#s-hero [data-view="door"] [data-s="idle"] [data-back]').click(); await v.waitForTimeout(1000);
  const path = await v.video().path(); await ctx.close();
  check(sawCanvas && opened > 0, `off-centre tap walks over and turns the camera (door view ready ${opened} ms after the tap)`);
  ff("-i", path, "-vf", `crop=${Math.round(hb.width)}:${Math.round(hb.height)}:${Math.round(hb.x)}:${Math.round(hb.y)},scale=180:-1,tile=10x8:padding=2:color=white`, "-frames:v", "1", join(dir, "sheet.png"));
  ff("-i", path, "-vf", `crop=${Math.round(hb.width)}:${Math.round(hb.height)}:${Math.round(hb.x)}:${Math.round(hb.y)}`, "-c:v", "libx264", "-pix_fmt", "yuv420p", join(dir, "tap.mp4"));
  console.log(`  film: ${join(dir, "tap.mp4")}\n  sheet: ${join(dir, "sheet.png")}`);
}
check(!errors.length, errors.length ? "console: " + errors.join(" | ") : "console clean");
await browser.close();
process.exit(failed ? 1 : 0);
