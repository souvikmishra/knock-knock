import { afterEach, describe, expect, it, vi } from "vitest";
import { makeAssets } from "./bench-data";
import { changesText, diff, loadSaved, type Saved } from "./changes";
import type { DoorKit } from "./kit-types";

const tpl = (label: string) => ({ label, wall: { style: "siding", color: "slate" }, leaf: { style: "panel4", color: "ink" } });
const kit = {
  TEMPLATES: { porch: tpl("Porch light"), front: tpl("Front door"), bell: tpl("Doorbell") },
  SW: {},
  OUTSIDE_PARTS: ["plinth", "walls", "roof", "parapet", "door"],
  INSIDE_PARTS: ["outside", "door"],
} as unknown as DoorKit;

afterEach(() => vi.unstubAllGlobals());

describe("changesText", () => {
  it("lists a changed wall colour under the asset name", () => {
    const { ASSETS } = makeAssets(kit);
    const riya = ASSETS.find((a) => a.id === "riya")!;
    const spec = JSON.parse(JSON.stringify(riya.spec));
    spec.wall.color = "sage";
    const saved: Saved = { specs: { riya: spec }, st: {}, notes: {} };
    const text = changesText(saved, ASSETS);
    expect(text).toContain("Riya (riya)");
    expect(text).toContain('  wall.color: "terracotta" -> "sage"');
  });
  it("is empty when nothing changed", () => {
    expect(changesText({ specs: {}, st: {}, notes: {} }, makeAssets(kit).ASSETS)).toBe("");
  });
});

describe("diff", () => {
  it("recurses into objects", () => {
    expect(diff({ a: { b: 1 } }, { a: { b: 2 } })).toEqual(["  a.b: 1 -> 2"]);
  });
});

describe("loadSaved", () => {
  it("returns empty maps for junk storage", () => {
    vi.stubGlobal("localStorage", { getItem: () => "{not json", setItem: () => {} });
    expect(loadSaved()).toEqual({ specs: {}, st: {}, notes: {} });
  });
});
