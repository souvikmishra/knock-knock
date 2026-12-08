import { describe, expect, it } from "vitest";
import {
  BEATS, CONTENT, ENDCARD, FPS, FRAME, PAGE, TOTAL, WINDOW,
  cameraAt, cursorAt, glide, land, pageToComp,
} from "./timeline.mjs";

const visible = (c) => ({
  x0: c.cx - 960 / c.zoom, x1: c.cx + 960 / c.zoom,
  y0: c.cy - 540 / c.zoom, y1: c.cy + 540 / c.zoom,
});

describe("constants", () => {
  it("has the geometry", () => {
    expect(FPS).toBe(30);
    expect(TOTAL).toBe(780);
    expect(FRAME).toEqual([1920, 1080]);
    expect(WINDOW).toEqual({ x: 160, y: 76, w: 1600, h: 928, strip: 28 });
    expect(CONTENT).toEqual({ x: 160, y: 104, w: 1600, h: 900 });
    expect(PAGE).toEqual([1440, 810]);
    expect(ENDCARD.from).toBe(705);
  });
  it("maps page px to comp px", () => {
    expect(pageToComp([0, 0])).toEqual([160, 104]);
    expect(pageToComp([1440, 810])).toEqual([1760, 1004]);
  });
});

describe("BEATS", () => {
  it("covers 0..780 with no gaps or overlaps", () => {
    expect(BEATS.map((b) => b.id)).toEqual([
      "promise", "into3d", "tilt", "customise", "apart", "onething", "together", "endcard",
    ]);
    expect(BEATS[0].from).toBe(0);
    for (let i = 1; i < BEATS.length; i++) expect(BEATS[i].from).toBe(BEATS[i - 1].to);
    expect(BEATS.at(-1).to).toBe(TOTAL);
    for (const b of BEATS) {
      expect(Array.isArray(b.actions)).toBe(true);
      expect(Array.isArray(b.cam)).toBe(true);
    }
  });
  it("sets the bench up in the pre-roll, so frame 0 is already settled", () => {
    const setups = BEATS.flatMap((b) => b.actions).filter((a) => a.setup);
    expect(setups.length).toBeGreaterThan(0);
    for (const a of setups) expect(a.at).toBeLessThan(0);
    for (const a of BEATS.flatMap((b) => b.actions)) if (a.click || a.drag || a.move) expect(a.at).toBeGreaterThanOrEqual(0);
  });
  it("keeps zooms between 1 and 1.8, and never aims a fixed key where cameraAt would clamp it", () => {
    for (const k of BEATS.flatMap((b) => b.cam)) {
      expect(k.zoom).toBeGreaterThanOrEqual(1);
      expect(k.zoom).toBeLessThanOrEqual(1.8);
      if (!Array.isArray(k.focus)) continue;
      const [cx, cy] = pageToComp(k.focus);
      const c = cameraAt([{ frame: 0, zoom: k.zoom, cx, cy }], 0);
      expect(c.cx).toBeCloseTo(cx, 6);
      expect(c.cy).toBeCloseTo(cy, 6);
    }
  });
});

describe("easing", () => {
  it("glide hits its ends and is monotonic", () => {
    expect(glide(0)).toBe(0);
    expect(glide(1)).toBe(1);
    let prev = -1;
    for (let i = 0; i <= 1000; i++) {
      const v = glide(i / 1000);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  it("glide has constant slope on [0.3, 1] and is C1 at 0.25", () => {
    const h = 1e-4;
    const slope = (t) => (glide(t + h) - glide(t)) / h;
    const s0 = slope(0.3);
    for (let t = 0.3; t <= 1 - h; t += 0.01) expect(Math.abs(slope(t) - s0)).toBeLessThan(1e-6);
    expect(s0).toBeCloseTo(8 / 7, 6);
    const eps = 1e-6;
    const left = (glide(0.25) - glide(0.25 - eps)) / eps;
    const right = (glide(0.25 + eps) - glide(0.25)) / eps;
    expect(Math.abs(left - right)).toBeLessThan(1e-4);
  });
  it("glide slope is exactly constant (analytic, 1e-9)", () => {
    // exact: equal steps give equal increments on the linear part
    const d = glide(0.5) - glide(0.4);
    expect(Math.abs(glide(0.9) - glide(0.8) - d)).toBeLessThan(1e-9);
    expect(Math.abs(glide(1) - glide(0.9) - d)).toBeLessThan(1e-9);
  });
  it("land is easeInOutCubic", () => {
    expect(land(0)).toBe(0);
    expect(land(1)).toBe(1);
    expect(land(0.5)).toBeCloseTo(0.5, 12);
    expect(land(0.25)).toBeCloseTo(4 * 0.25 ** 3, 12);
  });
});

describe("cameraAt", () => {
  const keys = [
    { frame: 0, zoom: 1.8, cx: 960, cy: 540 },
    { frame: 60, zoom: 1, cx: 960, cy: 540 },
    { frame: 120, zoom: 1.4, cx: 1200, cy: 600, ease: "glide" },
  ];
  it("equals the key at its frame", () => {
    for (const k of keys) {
      const c = cameraAt(keys, k.frame);
      expect(c.zoom).toBeCloseTo(k.zoom, 9);
      expect(c.cx).toBeCloseTo(k.cx, 9);
      expect(c.cy).toBeCloseTo(k.cy, 9);
    }
  });
  it("holds before and after the ends", () => {
    expect(cameraAt(keys, -10).zoom).toBeCloseTo(1.8, 9);
    expect(cameraAt(keys, 999).zoom).toBeCloseTo(1.4, 9);
  });
  it("steps zoom by no more than 0.03 per frame", () => {
    const k = [
      { frame: 0, zoom: 1, cx: 960, cy: 540 },
      { frame: 90, zoom: 1.8, cx: 960, cy: 540 },
    ];
    let prev = cameraAt(k, 0).zoom;
    let moved = false;
    for (let f = 1; f <= 90; f++) {
      const z = cameraAt(k, f).zoom;
      expect(Math.abs(z - prev)).toBeLessThanOrEqual(0.03);
      if (z !== prev) moved = true;
      prev = z;
    }
    expect(moved).toBe(true);
    expect(prev).toBeCloseTo(1.8, 9);
  });
  it("clamps the visible rect inside the frame", () => {
    const k = [
      { frame: 0, zoom: 2, cx: 20, cy: 10 },
      { frame: 30, zoom: 2, cx: 1900, cy: 1070 },
    ];
    for (let f = 0; f <= 30; f++) {
      const v = visible(cameraAt(k, f));
      expect(v.x0).toBeGreaterThanOrEqual(-1e-9);
      expect(v.y0).toBeGreaterThanOrEqual(-1e-9);
      expect(v.x1).toBeLessThanOrEqual(1920 + 1e-9);
      expect(v.y1).toBeLessThanOrEqual(1080 + 1e-9);
    }
  });
  it("interpolates zoom in log space", () => {
    const k = [
      { frame: 0, zoom: 1, cx: 960, cy: 540 },
      { frame: 10, zoom: 4, cx: 960, cy: 540 },
    ];
    expect(cameraAt(k, 5).zoom).toBeCloseTo(2, 9); // sqrt(1 * 4), not the linear 2.5
  });
  it("centres below zoom 1", () => {
    const c = cameraAt([{ frame: 0, zoom: 0.8, cx: 100, cy: 100 }], 0);
    expect(c.cx).toBe(960);
    expect(c.cy).toBe(540);
  });
});

describe("cursorAt", () => {
  const path = [
    { frame: 0, x: 100, y: 100 },
    { frame: 40, x: 500, y: 300, down: true },
    { frame: 70, x: 800, y: 300 },
    { frame: 100, x: 800, y: 300 },
  ];
  it("hits each point at its frame", () => {
    for (const p of path) {
      const c = cursorAt(path, p.frame);
      expect(c.x).toBeCloseTo(p.x, 9);
      expect(c.y).toBeCloseTo(p.y, 9);
    }
  });
  it("arcs off the straight line, to the left of travel", () => {
    const c = cursorAt(path, 20); // land(0.5) = 0.5
    const dx = 400, dy = 200, len = Math.hypot(dx, dy);
    // signed distance from the chord; screen coords (y down), left of travel is (dy, -dx)/len
    const d = ((c.x - 300) * dy + (c.y - 200) * -dx) / len;
    // the curve's midpoint sits at half the control offset: 0.5 * 0.12 * len
    expect(d).toBeCloseTo(0.06 * len, 6);
  });
  it("bends upward on screen for rightward travel", () => {
    const line = [{ frame: 0, x: 0, y: 0 }, { frame: 10, x: 100, y: 0 }];
    expect(cursorAt(line, 5).y).toBeLessThan(0);
    expect(cursorAt(line, 5).y).toBeCloseTo(-6, 9);
  });
  it("flips down exactly at the press and release frames", () => {
    expect(cursorAt(path, 39).down).toBe(false);
    expect(cursorAt(path, 40).down).toBe(true);
    expect(cursorAt(path, 69).down).toBe(true);
    expect(cursorAt(path, 70).down).toBe(false);
  });
  it("down follows the segment's start point", () => {
    expect(cursorAt(path, 10).down).toBe(false);
    expect(cursorAt(path, 50).down).toBe(true);
    expect(cursorAt(path, 90).down).toBe(false);
  });
  it("holds on a zero-length segment and at the ends", () => {
    expect(cursorAt(path, 85)).toEqual({ x: 800, y: 300, down: false });
    expect(cursorAt(path, -5).x).toBe(100);
    expect(cursorAt(path, 500).x).toBe(800);
  });
});
