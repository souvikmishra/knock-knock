// Screenshots of the looks page for review: node docs/design/looks/shoot.mjs [outdir]
import { chromium } from "@playwright/test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(HERE, "..", "door", "out");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 1.5 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto("file://" + join(HERE, "..", "step-2-looks.html"));
await page.waitForTimeout(1500);
for (const dir of ["a", "b", "c"]) {
  await page.evaluate((d) => window.__kk.setDir(d), dir);
  await page.evaluate(() => window.__kk.resetDoor());
  await page.waitForTimeout(200);
  await page.locator("#phones").screenshot({ path: join(out, `looks-${dir}.png`) });
  await page.evaluate(() => window.__kk.openDoor());
  await page.waitForTimeout(1200);
  await page.locator("#s-in").screenshot({ path: join(out, `looks-${dir}-open.png`) });
}
console.log(errors.length ? errors.join("\n") : "console clean");
await browser.close();
