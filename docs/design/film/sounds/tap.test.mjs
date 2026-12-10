import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MANIFEST, MAX_KNOCK, MIN_GAP, checkTake, describe as gaps, offsetsFromTaps, setRaps } from "./tap.mjs";

const text = readFileSync(MANIFEST, "utf8");
const knock = (t) => JSON.parse(t).sounds.find((s) => s.key === "knock");

describe("a take", () => {
  it("turns tap times (ms) into rap offsets: seconds after the first, to the ms", () => {
    expect(offsetsFromTaps([5000.2, 5215.6, 5404.9])).toEqual([0, 0.215, 0.405]);
    expect(gaps([0, 0.215, 0.405])).toBe("215 ms, 190 ms");
  });

  it("keeps three raps inside 1.2 s with gaps of at least 80 ms, and says why it refuses the rest", () => {
    expect(MAX_KNOCK).toBe(1.2);
    expect(MIN_GAP).toBe(0.08);
    expect(checkTake([0, 0.215, 0.405])).toBeNull();
    expect(checkTake([0, 0.6, 1.2])).toBeNull();
    expect(checkTake([0, 0.08, 0.2])).toBeNull();
    expect(checkTake([0.3, 0.38, 0.46])).toBeNull(); // 80 ms gaps that are 0.07999... in floating point
    expect(checkTake([0, 0.7, 1.2])).toBeNull();
    expect(checkTake([0, 0.7, 1.201])).toMatch(/1201 ms/);
    expect(checkTake([0, 0.079, 0.2])).toMatch(/under 80 ms/);
    expect(checkTake([0, 0.7, 1.3])).toMatch(/1300 ms/);
    expect(checkTake([0, 0.05, 0.3])).toMatch(/under 80 ms/);
    expect(checkTake([0, 0.2])).toMatch(/2 taps/);
    expect(checkTake([0, 0.2, 0.4, 0.6])).toMatch(/4 taps/);
  });
});

describe("setRaps", () => {
  it("rewrites only the knock's raps in the real manifest", () => {
    const out = setRaps(text, [0, 0.231, 0.47]);
    expect(knock(out).raps).toEqual([0, 0.231, 0.47]);
    // everything else is as it was, byte for byte, apart from that one array (other sounds may have raps too)
    const strip = (t) => t.replace(/"raps": \[[^\]]*\]/g, "RAPS");
    expect(strip(out)).toBe(strip(text));
    const others = (t) => JSON.parse(t).sounds.map((s) => (s.key === "knock" ? { ...s, raps: undefined } : s));
    expect(others(out)).toEqual(others(text));
  });

  it("adds raps to an entry without them, on a line of its own, and refuses an unknown key", () => {
    const small = `{
  "sounds": [
    {
      "key": "knock", "file": "k.mp3",
      "trimIn": 0, "trimOut": 1, "hit": 0, "gain": 0
    },
    { "key": "music", "file": "m.mp3", "trimIn": 0, "trimOut": 1, "hit": 0, "gain": 0 }
  ]
}
`;
    const out = setRaps(small, [0, 0.2, 0.41]);
    expect(knock(out).raps).toEqual([0, 0.2, 0.41]);
    expect(out).toContain(`"hit": 0, "gain": 0,\n      "raps": [0, 0.2, 0.41]\n    },`);
    expect(JSON.parse(out).sounds[1]).toEqual(JSON.parse(small).sounds[1]);
    expect(() => setRaps(small, [0, 0.2, 0.4], "nope")).toThrow(/nope/);
  });
});
