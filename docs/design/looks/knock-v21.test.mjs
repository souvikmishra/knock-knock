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

async function load({ noThree = false, motion = false } = {}) {
  page = await browser.newPage({ viewport: { width: 1440, height: 1700 }, reducedMotion: motion ? "no-preference" : "reduce" });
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
    const said = await page.evaluate(() => [...document.querySelectorAll(".phone .screen")].map((s) => [s.textContent, ...[...s.querySelectorAll("[aria-label]")].map((e) => e.ariaLabel)].join("\n")).join("\n"));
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

describe("the person at home", () => {
  beforeEach(() => load(), 60_000);
  afterEach(async () => { expect(errors).toEqual([]); await page.close(); });
  const hall = () => page.locator("#s-incoming");
  const tap = (name) => hall().getByRole("button", { name, exact: true }).click();
  const laterTimes = (min) => page.evaluate((m) => window.__kk.laterTimes(m), min);

  it("offers the next half-hours left today", async () => {
    expect(await laterTimes(21 * 60 + 41)).toEqual([1320, 1350, 1380]); // 9:41 pm: 10:00, 10:30, 11:00 pm
    expect(await laterTimes(23 * 60 + 10)).toEqual([1410]); // 11:10 pm: 11:30 pm
    expect(await laterTimes(23 * 60 + 50)).toEqual([]); // 11:50 pm: nothing left today
  });

  it("no times left today hides Come back later", async () => {
    expect(await hall().getByRole("button", { name: "Come back later" }).isVisible()).toBe(true);
    await page.evaluate(() => window.__kk.setHomeTime(1430));
    expect(await hall().getByRole("button", { name: "Come back later" }).isVisible()).toBe(false);
    expect(await hall().getByRole("button", { name: "Open", exact: true }).isVisible()).toBe(true);
  });

  it("suggesting a time reaches the visitor", async () => {
    await tap("Come back later");
    await hall().getByRole("radio", { name: "10:30 pm" }).click();
    await tap("Ask Arjun to come back");
    await expect.poll(() => hall().locator("[data-view=incoming]").innerText()).toContain("You asked Arjun to come back at 10:30 pm");
    expect(await page.locator("#s-opened .doorcard").innerText()).toContain("Can you come back at 10:30 pm?");
  });

  it("picking another time only offers what's left today", async () => {
    await tap("Come back later");
    await hall().getByRole("radio", { name: "Pick a time" }).click();
    const times = await hall().locator("[data-later-wheel] [data-min]").evaluateAll((els) => els.map((e) => Number(e.dataset.min)));
    expect(times).toEqual([1320, 1335, 1350, 1365, 1380, 1395, 1410, 1425]);
    await hall().locator("[data-min='1395']").click();
    await tap("Ask Arjun to come back");
    await expect.poll(() => page.locator("#s-opened .doorcard").innerText()).toContain("Can you come back at 11:15 pm?");
  });

  it("staying silent is always there", async () => {
    const text = await hall().locator("[data-view=incoming]").innerText();
    expect(text).toContain("Arjun can't tell you're here");
    expect(await hall().getByRole("button", { name: "Back to street" }).isVisible()).toBe(true);
  });

  it("the lock screen never names the knocker", async () => {
    const names = await page.evaluate(() => window.__kk.ORDER().map((k) => window.__kk.who(k).name));
    const text = (n) => page.locator(`#s-lock [data-n=${n}]`).innerText();
    expect(await text("knock")).toContain("There's a knock at the door");
    expect(await text("passed")).toContain("The knock has passed");
    for (const n of ["knock", "passed"]) for (const name of names) expect(await text(n)).not.toContain(name);
  });
});

describe("settings and the whole page", () => {
  afterEach(async () => { expect(errors).toEqual([]); await page.close(); });
  const timers = () => page.locator("#s-timers [data-timer]").evaluateAll((rows) => rows.map((r) => [r.dataset.timer, r.querySelector("output").textContent]));

  it("shows the default timers", async () => {
    await load();
    expect(await timers()).toEqual([["First visit", "5 min"], ["Neighbour", "10 min"], ["Close friend", "15 min"], ["Expecting", "20 min"]]);
    expect(await page.locator("#s-timers").innerText()).toContain("Visitors never see this.");
  }, 60_000);

  it("timers stop at 60 minutes and at 5", async () => {
    await load();
    const longer = page.getByRole("button", { name: "Close friend: longer" }), shorter = page.getByRole("button", { name: "Close friend: shorter" });
    for (let i = 0; i < 30 && await longer.isEnabled(); i++) await longer.click();
    expect((await timers())[2]).toEqual(["Close friend", "60 min"]);
    expect(await longer.isEnabled()).toBe(false);
    for (let i = 0; i < 30 && await shorter.isEnabled(); i++) await shorter.click();
    expect((await timers())[2]).toEqual(["Close friend", "5 min"]);
    expect(await shorter.isEnabled()).toBe(false);
  }, 60_000);

  it("a neighbour can be marked as a close friend or expected today", async () => {
    await load();
    const phone = page.locator("#s-neighbour");
    await phone.getByRole("radio", { name: "Close friend" }).click();
    expect(await phone.getByRole("radio", { name: "Close friend" }).getAttribute("aria-checked")).toBe("true");
    expect(await phone.getByRole("radio", { name: "Neighbour" }).getAttribute("aria-checked")).toBe("false");
    await phone.getByRole("switch", { name: "Expecting them today" }).click();
    expect(await phone.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect(await phone.innerText()).toContain("Riya sees where you talk, not the rest.");
  }, 60_000);

  it("the away door offers nothing to press but the way back", async () => {
    await load();
    const visible = await page.locator("#s-away .doorcard button").evaluateAll((els) => els.filter((e) => getComputedStyle(e).visibility === "visible").map((e) => e.textContent));
    expect(visible).toEqual(["Back to street"]);
    expect(await page.locator("#s-away .doorcard").innerText()).toContain("Away");
  }, 60_000);

  it("the page's own words match the new rules", async () => {
    await load();
    expect(await page.locator("h1").innerText()).toBe("Round 6.7: a knock that leaves no trace");
    expect(await page.locator(".wrap").innerText()).not.toMatch(/min(utes)? left|not in\b|not now|maybe later today/i);
  }, 60_000);

  it("works without three.js", async () => {
    await load({ noThree: true });
    expect(await page.evaluate(() => document.documentElement.dataset.three)).toBe("off");
    for (const id of ["s-hero", "s-closed", "s-away", "s-incoming", "s-opened", "s-lock", "s-timers", "s-neighbour", "s-myknock"]) expect((await page.locator(`#${id}`).innerText()).trim().length, id).toBeGreaterThan(10);
    await goTo("riya");
    await button("Knock").click();
    await settled("knocked");
  }, 60_000);
});

describe("movement and keyboard", () => {
  afterEach(async () => { expect(errors).toEqual([]); await page.close(); });
  const focused = () => page.evaluate(() => document.activeElement?.textContent.trim());

  it("answering while the door is still moving leaves one swing, ending shut", async () => {
    await load({ motion: true });
    const path = await page.evaluate(async () => {
      const visit = window.__kk.openedPhone(), out = [];
      visit.set("idle"); visit.door.st.theta = 0; visit.later("10:30 pm");
      await new Promise((r) => setTimeout(r, 30)); // before the first swing has got far, so the second would finish first
      document.querySelector("#s-opened [data-accept]").click();
      for (let i = 0; i < 90; i++) { await new Promise(requestAnimationFrame); out.push(visit.door.st.theta); }
      return out;
    });
    const peak = path.indexOf(Math.max(...path));
    expect(path.at(-1)).toBe(0);
    // once it turns back it only closes: two swings at once would make it jump open again
    for (let i = peak + 1; i < path.length; i++) expect(path[i]).toBeLessThanOrEqual(path[i - 1] + 1e-6);
  }, 60_000);

  it("focus follows to the new state's first button", async () => {
    await load(); await goTo("riya");
    await button("Knock").focus(); await page.keyboard.press("Enter");
    await settled("knocked");
    expect(await focused()).toBe("Back to street");
  }, 60_000);

  it("the later sheet takes focus, closes on Escape and gives focus back", async () => {
    await load();
    const hall = page.locator("#s-incoming");
    await hall.getByRole("button", { name: "Come back later" }).focus(); await page.keyboard.press("Enter");
    await expect.poll(focused).toBe("10:00 pm");
    await page.keyboard.press("Escape");
    expect(await hall.locator(".tray.open").count()).toBe(0);
    expect(await focused()).toBe("Come back later");
  }, 60_000);
});

describe("without WebGL", () => {
  it("falls back to the drawn houses, and the door can still be knocked", async () => {
    const plain = await chromium.launch({ args: ["--disable-webgl", "--disable-webgl2"] });
    try {
      page = await plain.newPage({ viewport: { width: 1440, height: 1700 }, reducedMotion: "reduce" });
      errors = []; page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(PAGE);
      await page.waitForFunction(() => document.documentElement.dataset.three, null, { timeout: 30_000 });
      expect(await page.evaluate(() => document.documentElement.dataset.three)).toBe("off");
      await goTo("riya");
      await button("Knock").click();
      await settled("knocked");
      expect(errors).toEqual([]);
    } finally { await plain.close(); }
  }, 90_000);
});
