import { expect, test, type Page } from "@playwright/test";
import type {} from "../web/src/app/bench/_lib/film-api.js"; // window.__bench
import type {} from "../web/src/app/bench/_lib/kit.js"; // window.__benchKitGlobals

// The asset bench (/bench): a dev tool, checked on desktop Chromium only.
test.skip(({ browserName }) => browserName !== "chromium", "the bench is checked on desktop Chromium");

// Uncaught errors, console errors and console warnings all fail a test: the bench's fallbacks (no 3D, the house didn't
// load) only warn, so a broken house.glb would otherwise pass on the drawing.
// Known noise, matched narrowly:
// - Chrome's GL driver notice when a test reads the canvas back (readPixels): a performance hint, not a fault.
// - Motion's dev-only notice that the OS asks for reduced motion, which "reduced motion jumps" emulates on purpose.
// - Next dev's notice that a navigation bypassed its server caches (seen once, on a slow load).
const BENIGN = [
  /^console\.warning: .*Route \/bench is rendering with server caches disabled\. .*nextjs\.org\/docs\/messages\/cache-bypass-in-dev/,
  /^console\.warning: \[\.WebGL-0x[0-9a-f]+\]GL Driver Message \(OpenGL, Performance, [A-Z_]+, High\): GPU stall due to ReadPixels/,
  /^console\.warning: You have Reduced Motion enabled on your device\. .*motion\.dev\/troubleshooting\/reduced-motion-disabled$/,
];
let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" && m.type() !== "warning") return;
    const line = `console.${m.type()}: ${m.text()}`;
    if (!BENIGN.some((re) => re.test(line))) errors.push(line);
  });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openBench(page: Page) {
  const res = await page.goto("/bench");
  expect(res?.status()).toBe(200);
  await page.waitForFunction(() => !!window.__bench?.film);
  await page.evaluate(() => window.__bench!.film.ready());
}
const box = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!;

test("shows the drawing and the model side by side in Both", async ({ page }) => {
  await openBench(page);
  await page.locator('[data-mode-toggle="both"]').click();
  await expect(page.locator("#v-svg svg.kk-scene")).toBeVisible();
  await expect(page.locator("#v-gl canvas")).toBeVisible();
  await page.waitForTimeout(600); // the split settles
  const s = await box(page, "#v-svg"), g = await box(page, "#v-gl");
  const overlap = Math.min(s.x + s.width, g.x + g.width) - Math.max(s.x, g.x);
  expect(overlap).toBeLessThan(2);
  expect(s.width).toBeGreaterThan(100);
});

test("3D fills the stage", async ({ page }) => {
  await openBench(page);
  await page.locator('[data-mode-toggle="both"]').click();
  await page.locator('[data-mode-toggle="gl"]').click();
  await page.waitForTimeout(600);
  const g = await box(page, "#v-gl"), st = await box(page, "[data-stage]");
  expect(Math.abs(g.width - st.width)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => window.__bench!.film.state.mode)).toBe("gl");
});

test("falls back to the drawing without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof get;
  });
  await openBench(page);
  await expect(page.locator("#v-svg svg.kk-scene")).toBeVisible();
  await expect(page.locator('[data-mode-toggle="gl"]')).toBeDisabled();
  await expect(page.locator('[data-mode-toggle="both"]')).toBeDisabled();
  await expect(page.getByText("3D needs WebGL")).toBeVisible();
});

const lists = (page: Page) => page.getByRole("navigation", { name: "Assets and parts" });
const inspector = (page: Page) => page.getByRole("complementary", { name: "Inspector" });

test("changing the wall colour updates the model and Copy changes", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openBench(page);
  await lists(page).getByRole("button", { name: "Front wall", exact: true }).click();
  const sage = inspector(page).getByRole("button", { name: "sage", exact: true });
  await expect(sage).toHaveCount(1); // the whole-house fields have faded out
  await sage.click();
  expect(await page.evaluate(() => (window.__bench!.film.state.spec as { wall: { color: string } }).wall.color)).toBe("sage");
  await page.getByRole("button", { name: "Copy changes" }).click();
  await expect(page.getByRole("status")).toHaveText(/Copied/);
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('wall.color: "terracotta" -> "sage"');
});

test("loads old saved tweaks", async ({ page }) => {
  // the old bench saved the whole spec: build Riya's from the kit's porch template, as bench-data.ts does
  await openBench(page);
  const saved = await page.evaluate(() => {
    const DK = window.__benchKitGlobals!.DK;
    const riya = Object.assign(JSON.parse(JSON.stringify(DK.TEMPLATES.porch)), { roofStyle: "parapet" }, {
      name: "Riya", wall: { style: "brick", color: "terracotta" }, leaf: { style: "panel4", color: "emerald" }, material: "oak", knocker: "none",
      sign: { style: "board", color: "walnut" },
    });
    return JSON.stringify({ specs: { riya: { ...riya, leaf: { style: "glazed", color: "cobalt" }, zzz: 1 } }, st: {}, notes: {} });
  });
  await page.addInitScript((s) => {
    localStorage.setItem("kk-bench-v1", s);
    localStorage.removeItem("kk-bench-v1-open");
  }, saved);
  await openBench(page);
  expect(await page.evaluate(() => (window.__bench!.film.state.spec as { leaf: { style: string } }).leaf.style)).toBe("glazed");
  await expect(lists(page).getByRole("button", { name: /^Riya/ })).toContainText("edited");
});

const state = (page: Page) => page.evaluate(() => window.__bench!.film.state);
// the film state, read on the next animation frame
const nextFrame = (page: Page) =>
  page.evaluate(() => new Promise<{ az: number; apart: number }>((r) => requestAnimationFrame(() => r(window.__bench!.film.state))));

test("taking it apart shows labels", async ({ page }) => {
  await openBench(page);
  await page.keyboard.press("e");
  await page.waitForTimeout(900);
  const labels = page.locator("[data-label]");
  expect(await labels.count()).toBeGreaterThanOrEqual(8);
  for (const l of await labels.all()) await expect(l).toBeVisible();
  expect((await state(page)).apart).toBe(1);
});

test("picking a lantern style changes the model", async ({ page }) => {
  await openBench(page);
  await page.keyboard.press("e");
  await page.locator('[data-label="lantern"]').click();
  await inspector(page).getByRole("button", { name: "Globe", exact: true }).click();
  expect(((await state(page)).spec as { lantern: string }).lantern).toBe("globe");
});

test("reduced motion jumps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBench(page);
  await page.keyboard.press("e");
  expect((await nextFrame(page)).apart).toBe(1);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  expect((await nextFrame(page)).az).toBe(270);
});

test("a drag interrupts a preset", async ({ page }) => {
  await openBench(page);
  const s = await box(page, "[data-stage]"), x = s.x + s.width / 2, y = s.y + s.height / 2;
  await page.getByRole("button", { name: "Three-quarter", exact: true }).click();
  await page.mouse.move(x, y);
  await page.mouse.down(); // stops the spring: the drag starts from wherever it had got to
  const from = (await state(page)).az;
  for (let i = 1; i <= 10; i++) await page.mouse.move(x - 20 * i, y);
  await page.mouse.up();
  await page.waitForTimeout(800);
  const want = (((from + 70) % 360) + 360) % 360, az = (await state(page)).az;
  expect(Math.abs(((az - want + 540) % 360) - 180)).toBeLessThan(3);
  expect(Math.abs(az - 45)).toBeGreaterThan(3);
});

test("film mode is still and measurable", async ({ page }) => {
  const res = await page.goto("/bench?film=1");
  expect(res?.status()).toBe(200);
  await page.waitForFunction(() => !!window.__bench?.film);
  await page.evaluate(() => window.__bench!.film.ready());
  await expect(page.locator("[data-film]")).toHaveCount(1);
  expect(await page.locator("button").first().evaluate((b) => getComputedStyle(b).transitionDuration)).toBe("0s");
  for (const h of await page.locator("[data-film-hide]").all()) await expect(h).toBeHidden();
  // Next's dev badge is a custom element; skip when this build doesn't have one
  if (await page.locator("nextjs-portal").count()) {
    const b = await page.locator("nextjs-portal").first().boundingBox();
    expect(b === null || b.width * b.height === 0).toBe(true);
  }
  const toggle = await page.evaluate(() => window.__bench!.film.rect('[data-mode-toggle="gl"]'));
  expect(toggle!.w).toBeGreaterThan(0);
  await page.evaluate(() => window.__bench!.film.setMode("gl"));
  await page.keyboard.press("e");
  await page.waitForTimeout(900);
  const lantern = await page.evaluate(() => window.__bench!.film.rect("part:lantern"));
  const stage = await box(page, "[data-stage]");
  expect(lantern).not.toBeNull();
  expect(lantern!.x).toBeGreaterThanOrEqual(stage.x);
  expect(lantern!.y).toBeGreaterThanOrEqual(stage.y);
  expect(lantern!.x + lantern!.w).toBeLessThanOrEqual(stage.x + stage.width);
  expect(lantern!.y + lantern!.h).toBeLessThanOrEqual(stage.y + stage.height);
  await page.screenshot({ path: "test-results/film-mode.png" });
});

test("setView without animation lands immediately", async ({ page }) => {
  await openBench(page);
  const az = await page.evaluate(() => {
    const f = window.__bench!.film;
    f.setView({ az: 0 }, { animate: false });
    return f.state.az;
  });
  expect(az).toBe(0);
});

test("the film's targets: inspector chips and swatches by path and value, and the Apart thumb", async ({ page }) => {
  await openBench(page);
  await page.locator('[data-field="wall.style"][data-value="plaster"]').click();
  await page.locator('[data-field="leaf.color"][data-value="oxblood"]').click();
  const spec = (await state(page)).spec as { wall: { style: string }; leaf: { color: string } };
  expect([spec.wall.style, spec.leaf.color]).toEqual(["plaster", "oxblood"]);
  // a real drag on the thumb, end to end
  const t = await box(page, '[data-apart] [data-slot="slider-thumb"]'), x = t.x + t.width / 2, y = t.y + t.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + 9 * i, y);
  await page.mouse.up();
  expect((await state(page)).apart).toBe(1);
});

test("the page theme: System follows the OS, a pick is kept, the film stays light", async ({ page }) => {
  const dark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  const theme = page.getByRole("group", { name: "Page theme" });
  await page.emulateMedia({ colorScheme: "dark" });
  await openBench(page);
  await expect(theme.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
  expect(await dark()).toBe(true);
  await theme.getByRole("button", { name: "Light" }).click();
  expect(await dark()).toBe(false);
  await page.reload();
  expect(await dark()).toBe(false); // before hydration too: the <head> script read the pick
  await theme.getByRole("button", { name: "Dark" }).click();
  await page.emulateMedia({ colorScheme: "light" });
  expect(await dark()).toBe(true);
  await page.goto("/bench?film=1");
  expect(await dark()).toBe(false);
  await expect(theme).toHaveCount(0);
});

test("a house has an outside and an inside that share its colours", async ({ page }) => {
  await openBench(page);
  const spec = () => page.evaluate(() => window.__bench!.film.state.spec as { leaf: { color: string } });
  await page.evaluate(() => window.__bench!.film.change("leaf.color", "sage"));
  const id = await page.evaluate(() => window.__bench!.film.state.asset);
  await page.locator('[data-side-toggle="inside"]').click();
  await expect(page.locator('[data-side-toggle="inside"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.__bench!.film.state.asset)).toBe(id);
  expect((await spec()).leaf.color).toBe("sage"); // the green door stays green inside
  await page.locator('[data-mode-toggle="gl"]').click();
  await expect(page.locator("#v-gl canvas")).toBeVisible();
  await page.locator('[data-side-toggle="outside"]').click();
  expect((await spec()).leaf.color).toBe("sage");
  await page.reload();
  await page.waitForFunction(() => !!window.__bench?.film);
  await expect(page.locator('[data-side-toggle="outside"]')).toHaveAttribute("aria-pressed", "true");
});
