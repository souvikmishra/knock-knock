import { describe, expect, it } from "vitest";
import { camFor, shortestTurn } from "./camera";

describe("shortestTurn", () => {
  it("takes the short way round", () => {
    expect(shortestTurn(350, 0)).toBe(360);
    expect(shortestTurn(10, 350)).toBe(-10);
    expect(shortestTurn(90, 45)).toBe(45);
  });
});

describe("camFor", () => {
  it("focuses the house and scales to the stage", () => {
    const c = camFor("house", { az: 62, el: 22, zoom: 1, apart: 1 }, 660, 660);
    expect(c.focus).toEqual([28, -26, 92]); // FOCUS.house, raised 18 for taking it apart
    expect(c.scale).toBeCloseTo(2 * 0.64);
  });
  it("never rounds az or el", () => {
    const c = camFor("inside", { az: 62.3, el: 22.7, zoom: 1, apart: 0 }, 330, 330);
    expect([c.az, c.el]).toEqual([62.3, 22.7]);
    expect(c.focus).toEqual([28, -36, 58]); // FOCUS.inside
  });
});
