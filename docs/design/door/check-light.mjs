// Is a house lit the same on the street and in the door view? (round 6.3)
//   node docs/design/door/check-light.mjs [key ...] [--page v17]
// For each house it reads the same points on the model (a wall, the door, the sign, the plinth) on the street and in the
// door view, twice: straight from the WebGL canvas (what the shader drew) and from the page screenshot (what you see,
// after everything over the canvas). Prints both, and fails if a point's colour differs between the two views.
import { chromium } from "../../../node_modules/@playwright/test/index.mjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : d; };
const PAGE = "file://" + join(HERE, "..", `step-2-looks-${opt("--page", "v19")}.html`);
const keys = args.length ? args : ["ishaan", "nisha"];
const GPU = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
// points on the model, in the house's own (kit) coordinates: x right, y toward the street, z up
// (the sign point is on the sign's own face, in its left margin clear of the lettering; round 6.6 signs grow with the
// name, and every style but a plate is a board)
const POINTS = { wall: [68, 0.2, 70], door: [12, -10.4, 80], sign: [4, 1.85, 119], plinth: [70, 24, 0.1] };

const browser = await chromium.launch({ args: GPU });
const page = await browser.newPage({ viewport: { width: 1440, height: 1700 }, deviceScaleFactor: 2 });
const errors = []; page.on("pageerror", (e) => errors.push(e.stack));
await page.goto(PAGE);
await page.waitForFunction(() => document.documentElement.dataset.three, null, { timeout: 30000 });

// what the canvas holds at each point (render, then read in the same task) and where that point is on the page
const sample = (where) => page.evaluate(([where, POINTS]) => {
  const s = document.getElementById("s-hero"), h = __kk.hero, key = h.order()[h.idx()];
  // on a street phone the door view is the street's own picture (round 6.5); elsewhere it's the door page's
  const onStreet = where === "street" || !!s.querySelector(".street-view.at-door");
  const v = onStreet ? h.three() : s._s3d.v, house = onStreet ? h.homes.get(key) : s._s3d.house;
  const canvas = v.renderer.domElement, gl = v.renderer.getContext(), x0 = house.root.position.x;
  v.render();
  const out = {}, cr = canvas.getBoundingClientRect();
  // the sign stretches with the name (kk3d's signWidth): sample its left margin, clear of the lettering, on its own face
  const spec = __kk.who(key).spec, sc = Math.min(58, Math.max(26, (spec.name || "Home").slice(0, 10).length * 5 + 14)) / 24;
  const st = spec.sign.style, sy = st === "plate" ? 0.74 : st === "painted" ? 0.54 : 1.44;
  const here = { ...POINTS, sign: [22 - 9.2 * sc, sy, 119.7] };
  for (const [name, [x, y, z]] of Object.entries(here)) {
    const p = v.point(new (v.camera.position.constructor)(x + x0, z, y)); // a kit point (x, y, z) is (x, z, y) in three.js
    const px = new Uint8Array(4), dpr = canvas.width / canvas.clientWidth;
    gl.readPixels(Math.round(p.x * dpr), Math.round(canvas.height - p.y * dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    out[name] = { canvas: [...px.slice(0, 3)], at: [cr.left + (p.x / canvas.clientWidth) * cr.width, cr.top + (p.y / canvas.clientHeight) * cr.height] };
  }
  return out;
}, [where, POINTS]);
// the same points on the page screenshot
async function onPage(points) {
  const shot = (await page.screenshot()).toString("base64");
  return page.evaluate(async ([b64, pts]) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = new OffscreenCanvas(img.width, img.height), x = c.getContext("2d"); x.drawImage(img, 0, 0);
    const k = img.width / innerWidth, out = {};
    for (const [name, [px, py]] of Object.entries(pts)) out[name] = [...x.getImageData(Math.round(px * k), Math.round(py * k), 1, 1).data.slice(0, 3)];
    return out;
  }, [shot, Object.fromEntries(Object.entries(points).map(([n, p]) => [n, p.at]))]);
}
const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
let failed = 0;
for (const key of keys) {
  await page.evaluate((k) => __kk.hero.travelTo(__kk.hero.order().indexOf(k)), key); await page.waitForTimeout(2200);
  const st = await sample("street"), stPage = await onPage(st);
  const db = await page.locator(`#s-hero [data-door][data-key="${key}"]`).boundingBox();
  await page.mouse.click(db.x + db.width / 2, db.y + db.height / 2); await page.waitForTimeout(1500);
  const dv = await sample("door"), dvPage = await onPage(dv);
  console.log(`\n${key}`);
  for (const name of Object.keys(POINTS)) {
    const dc = diff(st[name].canvas, dv[name].canvas), dp = diff(stPage[name], dvPage[name]);
    const ok = dc <= 6 && dp <= 6; if (!ok) failed++;
    console.log(`  ${ok ? "ok  " : "FAIL"} ${name.padEnd(6)} canvas street ${st[name].canvas.join(",").padEnd(12)} door ${dv[name].canvas.join(",").padEnd(12)} | page street ${stPage[name].join(",").padEnd(12)} door ${dvPage[name].join(",")}`);
  }
  await page.locator('#s-hero [data-view="door"] [data-s="idle"] [data-back]').click(); await page.waitForTimeout(1000);
}
console.log(errors.length ? "console: " + errors.join(" | ") : "\nconsole clean");
await browser.close();
process.exit(failed ? 1 : 0);
