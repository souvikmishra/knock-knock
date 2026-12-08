import { expect, test, type Page } from "@playwright/test";
import type {} from "../web/src/app/bench/_lib/film-api.js"; // window.__bench

// The asset bench (/bench): a dev tool, checked on desktop Chromium only.
test.skip(({ browserName }) => browserName !== "chromium", "the bench is checked on desktop Chromium");

let errors: Error[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e));
});
test.afterEach(() => {
  expect(errors.map((e) => e.message)).toEqual([]);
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
