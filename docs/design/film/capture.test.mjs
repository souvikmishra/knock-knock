import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { capture } from "./capture.mjs";
import { pageToComp } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const STUB = pathToFileURL(join(HERE, "stub.html")).href;
const dirs = [mkdtempSync(join(tmpdir(), "film-a-")), mkdtempSync(join(tmpdir(), "film-b-"))];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const hashes = (dir) => readdirSync(join(dir, "frames")).sort().map((n) => [n, sha(join(dir, "frames", n))]);
const read = (dir, name) => JSON.parse(readFileSync(join(dir, name), "utf8"));
const centre = (r) => [r.x + r.w / 2, r.y + r.h / 2];

describe("capture (stub page)", () => {
  it("captures the same frames twice and drives the stub with real input", { timeout: 60_000 }, async () => {
    const opts = {
      url: STUB, from: 0, to: 30, scale: 2,
      track: ["#box", "#go"],
      actions: [{ at: 5, click: "#go" }],
      cams: [{ frame: 20, zoom: 1.5, focus: "#box" }, { frame: 30, zoom: 1, focus: [720, 405], ease: "glide" }],
    };
    for (const outDir of dirs) expect(await capture({ ...opts, outDir })).toMatchObject({ frames: 31 });

    // byte-identical frames
    const [a, b] = dirs.map(hashes);
    expect(a.map(([n]) => n)).toEqual(Array.from({ length: 31 }, (_, i) => `${String(i).padStart(5, "0")}.png`));
    expect(b).toEqual(a);

    // the box moves 300 px over 500 ms (15 frames) after the click at frame 5
    const track = read(dirs[0], "track.json");
    expect(track.map((t) => t.frame)).toEqual(Array.from({ length: 31 }, (_, i) => i));
    expect(read(dirs[1], "track.json")).toEqual(track);
    const x0 = track[0].rects["#box"].x;
    expect(track[4].rects["#box"].x).toBe(x0); // the click fires on frame 5, before its 1/30 s step
    const mid = track[12].rects["#box"].x - x0;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(300);
    expect(Math.abs(track[20].rects["#box"].x - (x0 + 300))).toBeLessThanOrEqual(1);
    // every frame samples the page the same time apart, so a steady move takes steady steps (no judder)
    const steps = track.slice(5, 20).map((t, i) => t.rects["#box"].x - track[4 + i].rects["#box"].x);
    for (const s of steps) expect(s).toBeCloseTo(steps[0], 3);

    // the cursor ends on the button, pressed before the click and released on frame 5
    const go = centre(track[30].rects["#go"]);
    expect(track[30].cursor.x).toBeCloseTo(go[0], 5);
    expect(track[30].cursor.y).toBeCloseTo(go[1], 5);
    expect(track[4].cursor.down).toBe(true);
    expect(track[5].cursor.down).toBe(false);

    // camera keys in composition px: a target focus is its rect centre at the key's frame
    const cam = read(dirs[0], "cam.json");
    const [cx, cy] = pageToComp(centre(track[20].rects["#box"]));
    expect(cam[0]).toMatchObject({ frame: 20, zoom: 1.5 });
    expect(cam[0].cx).toBeCloseTo(cx, 5);
    expect(cam[0].cy).toBeCloseTo(cy, 5);
    const [mx, my] = pageToComp([720, 405]);
    expect(cam[1]).toEqual({ frame: 30, zoom: 1, cx: mx, cy: my, ease: "glide" });
  });

  it("plays a pre-roll: setup on a negative frame has settled by frame 0, which is the first frame shot", { timeout: 60_000 }, async () => {
    const outDir = mkdtempSync(join(tmpdir(), "film-pre-"));
    dirs.push(outDir);
    // the box's 500 ms move fits in the 20-frame (640 ms) pre-roll
    const r = await capture({ url: STUB, from: 0, to: 2, outDir, track: ["#box"], actions: [{ at: -20, setup: ["go"] }], cams: [{ frame: 0, zoom: 1, focus: [720, 405] }] });
    expect(r).toMatchObject({ frames: 3, warnings: [] });
    expect(readdirSync(join(outDir, "frames")).sort()).toEqual(["00000.png", "00001.png", "00002.png"]);
    const track = read(outDir, "track.json");
    expect(track.map((t) => t.rects["#box"].x)).toEqual([500, 500, 500]); // left 200, moved 300
  });
});
