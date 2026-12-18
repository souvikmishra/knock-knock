import { describe, expect, it } from "vitest";
import { BOTTOM, GAP, layoutLabels, TOP } from "./label-layout";

describe("layoutLabels", () => {
  it("puts labels on the side of their part, at least GAP apart and clear of the top", () => {
    const out = layoutLabels([{ name: "a", x: 100, y: 50 }, { name: "b", x: 120, y: 60 }, { name: "c", x: 700, y: 300 }], 800, 600);
    expect(out.map((p) => [p.name, p.side, p.ly])).toEqual([["a", "l", TOP], ["b", "l", TOP + GAP], ["c", "r", 300]]);
  });
  it("keeps a column clear of the bottom", () => {
    const out = layoutLabels([{ name: "a", x: 10, y: 590 }, { name: "b", x: 10, y: 595 }], 800, 600);
    expect(out.map((p) => p.ly)).toEqual([600 - BOTTOM - GAP, 600 - BOTTOM]);
  });
  it("only changes side once the part is clearly across the middle", () => {
    const prev = new Map([["a", "l" as const]]);
    expect(layoutLabels([{ name: "a", x: 410, y: 300 }], 800, 600, prev)[0].side).toBe("l");
    expect(layoutLabels([{ name: "a", x: 450, y: 300 }], 800, 600, prev)[0].side).toBe("r");
    expect(layoutLabels([{ name: "a", x: 410, y: 300 }], 800, 600)[0].side).toBe("r");
  });
});
