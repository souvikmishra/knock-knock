// Does the street's scenery leave every house visible? (round 6.3)
//   node docs/design/door/check-street.mjs [--page v17]
// In the street camera, every scenery piece in front of the houses must not touch a house's protected parts (door and
// frame, sign, window, lantern, bell, postbox, steps, roofline) and may overlap plain wall by at most 12 px. Back pieces
// stand behind the facade line (the houses hide them). Also screenshots every gap into a contact sheet to read by eye.
import { chromium } from "../../../node_modules/@playwright/test/index.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : d; };
const PAGE = "file://" + join(HERE, "..", `step-2-looks-${opt("--page", "v17")}.html`);
const GPU = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const dir = join(HERE, "out", "street"); mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({ args: GPU });
const page = await browser.newPage({ viewport: { width: 1440, height: 1700 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.stack)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(PAGE);
await page.waitForFunction(() => document.documentElement.dataset.three, null, { timeout: 30000 });
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? "  ok  " : "  FAIL"} ${msg}`); if (!ok) failed++; };

for (const mode of ["day", "dark"]) {
  await page.evaluate((m) => __kk.setUI(m), mode);
  const rep = await page.evaluate(() => __kk.hero.sceneryReport());
  const front = rep.filter((r) => r.layer === "front"), back = rep.filter((r) => r.layer === "back");
  const covering = front.filter((r) => r.hits.length), overWall = front.filter((r) => r.wallPx > 12);
  console.log(`\n${mode}: ${rep.length} pieces (${back.length} back, ${rep.length - back.length - front.length} middle, ${front.length} front) in ${new Set(rep.map((r) => r.gap)).size} gaps`);
  check(!covering.length, `no front piece touches a house's protected parts${covering.length ? ": " + covering.map((r) => `gap ${r.gap} ${r.kind} on ${r.hits.join(", ")}`).join("; ") : ""}`);
  check(!overWall.length, `no front piece covers more than 12 px of plain wall${overWall.length ? ": " + overWall.map((r) => `gap ${r.gap} ${r.kind} ${r.wallPx.toFixed(0)} px`).join("; ") : ` (most: ${Math.max(0, ...front.map((r) => r.wallPx)).toFixed(1)} px)`}`);
  check(front.length >= rep.filter((r) => r.layer === "middle").length / 2, `the front layer isn't empty (${front.length} pieces)`);
}
// a contact sheet of every gap, to read by eye
const gaps = await page.evaluate(() => __kk.hero.order().length - 1), shots = [];
await page.evaluate(() => __kk.setUI("day"));
for (let i = 0; i < gaps; i++) {
  await page.evaluate((i) => { const h = __kk.hero; h.cam = (h.camFor(i) + h.camFor(i + 1)) / 2; }, i); await page.waitForTimeout(120);
  const f = join(dir, `gap-${String(i).padStart(2, "0")}.png`); await page.locator("#s-hero").screenshot({ path: f }); shots.push(f);
}
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-i", join(dir, "gap-%02d.png"), "-vf", "crop=iw:ih*0.62:0:ih*0.12,scale=220:-1,tile=7x2:padding=3:color=white", "-frames:v", "1", join(dir, "sheet.png")]);
console.log(`\n  sheet: ${join(dir, "sheet.png")}`);
check(!errors.length, errors.length ? "console: " + errors.join(" | ") : "console clean");
await browser.close();
process.exit(failed ? 1 : 0);
