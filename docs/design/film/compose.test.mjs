import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { capture } from "./capture.mjs";
import { compose } from "./compose.mjs";
import { ENDCARD } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const STUB = pathToFileURL(join(HERE, "stub.html")).href;
const dir = mkdtempSync(join(tmpdir(), "film-compose-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const probe = (file) => JSON.parse(execFileSync("ffprobe", [
  "-v", "error", "-select_streams", "v:0", "-count_frames",
  "-show_entries", "stream=codec_name,pix_fmt,r_frame_rate,nb_read_frames,width,height,color_space,color_primaries,color_transfer,color_range",
  "-of", "json", file,
], { encoding: "utf8" })).streams[0];
/** Frame `n` of a video as raw RGB bytes, decoded with the bt709 matrix (optionally cropped to w x h at x, y). */
const rgb = (file, n, crop) => execFileSync("ffmpeg", [
  "-loglevel", "error", "-i", file,
  "-vf", `select=eq(n\\,${n}),scale=in_color_matrix=bt709:in_range=tv,format=rgb24${crop ? `,crop=${crop}` : ""}`,
  "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
], { maxBuffer: 64 << 20 });

describe("compose (stub capture)", () => {
  it("puts the stub in a window on the backdrop, encodes 31 h264 frames and draws the end card", { timeout: 120_000 }, async () => {
    // the stub actions from capture.test.mjs, with the camera at zoom 1 on frame 0
    await capture({
      url: STUB, from: 0, to: 30, outDir: dir, scale: 2, track: ["#box", "#go"],
      actions: [{ at: 5, click: "#go" }],
      cams: [{ frame: 0, zoom: 1, focus: [720, 405] }, { frame: 20, zoom: 1.5, focus: "#box" }, { frame: 30, zoom: 1, focus: [720, 405], ease: "glide" }],
      log: { warn() {} },
    });
    // a stale frame from an earlier run, outside track.json's range: compose must ignore it
    copyFileSync(join(dir, "frames", "00000.png"), join(dir, "frames", "00040.png"));

    const out = join(dir, "stub.mp4");
    expect(await compose({ inDir: dir, out, size: [960, 540] })).toMatchObject({ frames: 31, from: 0, to: 30 });
    expect(probe(out)).toMatchObject({
      codec_name: "h264", pix_fmt: "yuv420p", r_frame_rate: "30/1", nb_read_frames: "31", width: 960, height: 540,
      color_space: "bt709", color_primaries: "bt709", color_transfer: "bt709", color_range: "tv",
    });

    // the backdrop at (5, 5) of frame 0 is #FAFAFA (250) within 2
    for (const v of rgb(out, 0, "1:1:5:5")) expect(Math.abs(v - 0xfa)).toBeLessThanOrEqual(2);

    // the end card needs no capture: it draws light text on a dark card (#0A0A0A), so the end is no flash of white
    const card = join(dir, "card.mp4");
    expect(await compose({ inDir: dir, out: card, size: [960, 540], from: ENDCARD.from, to: ENDCARD.from + 1, endLine: "Test line" })).toMatchObject({ frames: 2 });
    expect(probe(card)).toMatchObject({ nb_read_frames: "2" });
    for (const v of rgb(card, 0, "1:1:5:5")) expect(Math.abs(v - 0x0a)).toBeLessThanOrEqual(3);
    const px = rgb(card, 0);
    let inked = 0;
    for (let i = 0; i < px.length; i += 3) if (px[i] - 0x0a > 40) inked++;
    expect(inked).toBeGreaterThan(2000); // light text, not a blank dark frame
    // and the line sits below the title: ink in the lower half of the centre band too
    const row = (y) => { let n = 0; for (let x = 0; x < 960; x++) if (px[(y * 960 + x) * 3] - 0x0a > 40) n++; return n; };
    const ink = (y0, y1) => { let n = 0; for (let y = y0; y < y1; y++) n += row(y); return n; };
    expect(ink(200, 270)).toBeGreaterThan(200); // the title, above the middle
    expect(ink(280, 340)).toBeGreaterThan(50); // the line, below it
  });

  it("fails a strictFonts render when Geist can't be fetched, and warns on a preview", { timeout: 60_000 }, async () => {
    // Google Fonts unreachable: no @font-face for Geist exists, so a font check that trusts document.fonts.check() passes
    const offline = (page) => page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    const range = { inDir: dir, size: [480, 270], from: ENDCARD.from, to: ENDCARD.from };
    const out = join(dir, "nofont.mp4");
    await expect(compose({ ...range, out, strictFonts: true, onPage: offline })).rejects.toThrow(/Geist didn't load/);
    expect(existsSync(out)).toBe(false); // no partial master left behind

    const warnings = [];
    const r = await compose({ ...range, out, onPage: offline, log: { warn: (m) => warnings.push(m) } });
    expect(r).toMatchObject({ geist: false, frames: 1 });
    expect(warnings.join("\n")).toMatch(/Geist didn't load/);
  });
});
