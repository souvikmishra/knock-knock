// Round 6.7 (v21): the knock protocol, decisions 0025-0030. Checks how the built mockup page behaves, not how it looks.
//   node docs/design/looks/build.mjs && npx vitest run --config vitest.film.config.ts docs/design/looks/knock-v21.test.mjs
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(join(HERE, "..", "step-2-looks-v21.html")).href;
const GPU = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

let browser, page, errors;
beforeAll(async () => { browser = await chromium.launch({ args: GPU }); });
afterAll(() => browser?.close());

async function load({ noThree = false } = {}) {
  page = await browser.newPage({ viewport: { width: 1440, height: 1700 }, reducedMotion: "reduce" });
  errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (noThree) await page.route(/three/, (r) => (r.request().url().startsWith("http") ? r.abort() : r.continue()));
  await page.clock.install();
  await page.goto(PAGE);
  await page.waitForFunction(() => document.documentElement.dataset.three, null, { timeout: 30_000 });
}

const dock = () => page.locator("#s-hero [data-view=door] .doorcard");
const button = (name) => dock().getByRole("button", { name, exact: true });
// walk up to a neighbour on the street phone, as a tap on their door does
async function goTo(key) {
  await page.evaluate((k) => { const h = window.__kk.hero; h.cam = h.camFor(h.order().indexOf(k)); h.walkUp(h.order().indexOf(k)); }, key);
  await dock().waitFor();
}
const set = (state) => page.evaluate((s) => document.querySelector("#s-hero [data-view=door]")._page.set(s), state);
const later = (time) => page.evaluate((t) => document.querySelector("#s-hero [data-view=door]")._page.later(t), time);
const shownStates = () => dock().evaluate((el) => [...el.querySelectorAll(".actions [data-s]")].filter((s) => getComputedStyle(s).visibility === "visible").map((s) => s.dataset.s));
const settled = (state) => expect.poll(shownStates).toEqual([state]);

describe("the knocker's side", () => {
  beforeEach(async () => { await load(); await goTo("riya"); }, 60_000);
  afterEach(async () => { expect(errors).toEqual([]); await page.close(); });

  it("says nothing about time or outcome", async () => {
    // every phone but the hall, which is the person at home's side
    const said = await page.evaluate(() => [...document.querySelectorAll(".phone .screen:not(#s-incoming)")].map((s) => [s.textContent, ...[...s.querySelectorAll("[aria-label]")].map((e) => e.ariaLabel)].join("\n")).join("\n"));
    expect(said).not.toMatch(/min(utes)? left|not in\b|not now|maybe later today/i);
  });

  it("nothing changes while you wait", async () => {
    await button("Knock").click();
    await settled("knocked");
    const before = await dock().innerText();
    expect(before).toContain("You knocked");
    await page.clock.fastForward("04:00:00");
    await settled("knocked");
    expect(await dock().innerText()).toBe(before);
  });

  it("a double tap doesn't take the knock back", async () => {
    const knock = await button("Knock").boundingBox();
    await button("Knock").click();
    await settled("knocked");
    const take = await button("Take it back").boundingBox();
    expect(take.y >= knock.y + knock.height || take.y + take.height <= knock.y).toBe(true);
  });

  it("shows one state at a time", async () => {
    for (const state of ["idle", "knocked", "resting", "noted", "later", "coming", "opened", "away"]) {
      await set(state);
      await settled(state);
      const focusable = await dock().evaluate((el, s) => [...el.querySelectorAll(".actions [data-s] button")].filter((b) => { b.focus(); const on = document.activeElement === b; b.blur(); return on && b.closest("[data-s]").dataset.s !== s; }).length, state);
      expect(focusable, state).toBe(0);
    }
  });

  it("taking it back starts the wait", async () => {
    await button("Knock").click();
    await button("Take it back").click();
    await settled("resting");
    expect(await dock().innerText()).toContain("You can knock again after 12:41 am");
    expect(await button("Knock").isVisible()).toBe(false);
  });

  it("remembers the wait after going back to the street", async () => {
    await button("Knock").click();
    await button("Take it back").click();
    await settled("resting");
    await dock().locator("[data-s=resting] [data-back]").click();
    await dock().waitFor({ state: "hidden" });
    await goTo("riya");
    await settled("resting");
  });

  it("leaving a note ends the knock", async () => {
    await button("Knock").click();
    await button("Leave a note").click();
    await page.locator("#s-hero").getByRole("button", { name: "Leave it at the door" }).click();
    await settled("noted");
  });

  it("a later time can be accepted", async () => {
    await later("10:30 pm");
    await settled("later");
    expect(await dock().innerText()).toContain("Can you come back at 10:30 pm?");
    await button("I'll come back").click();
    await settled("coming");
    expect(await dock().innerText()).toContain("See you at 10:30 pm");
  });

  it("a later time can be declined", async () => {
    await later("10:30 pm");
    await button("Can't make it").click();
    await settled("opened");
    expect(await button("WhatsApp Riya").isVisible()).toBe(true);
  });

  it("an away neighbour can't be knocked", async () => {
    await page.close(); await load(); await goTo("omar");
    await settled("away");
    expect(await dock().innerText()).toContain("Away");
    expect(await button("Knock").isVisible()).toBe(false);
    expect(await button("Leave a note").isVisible()).toBe(false);
  });
});
