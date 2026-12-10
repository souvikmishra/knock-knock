import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { outputs, preflight } from "./film.mjs";
import { TOTAL } from "./timeline.mjs";

const empty = mkdtempSync(join(tmpdir(), "film-nosounds-"));
afterAll(() => rmSync(empty, { recursive: true, force: true }));

describe("preflight", () => {
  it("names a missing ffmpeg or ffprobe before anything is captured", () => {
    expect(() => preflight({ sound: false, ffmpeg: "/nonexistent/ffmpeg" })).toThrow(/ffmpeg not found \(tried \/nonexistent\/ffmpeg\)/);
    expect(() => preflight({ sound: false, ffprobe: "/nonexistent/ffprobe" })).toThrow(/ffprobe not found/);
  });

  it("names a missing sound file and how to get it, unless sound is off", () => {
    expect(() => preflight({ dir: empty })).toThrow(/is missing; run `node docs\/design\/film\/sounds\/fetch\.mjs`.*--no-sound/);
    expect(() => preflight({ sound: false, dir: empty })).not.toThrow();
  });
});

describe("outputs", () => {
  const at = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v.replace("/o/", "") : v]));
  it("keeps teaser.mp4 for the whole film at 1920x1080 and gives previews and ranges their own names", () => {
    expect(at(outputs({ outDir: "/o" }))).toEqual({
      fullSize: true, whole: true, master: true, video: "teaser.mp4", contact: "contact.png", wave: "waveform.png",
    });
    expect(at(outputs({ outDir: "/o", size: [960, 540] }))).toMatchObject({ master: false, whole: true, video: "teaser-960x540.mp4", contact: "contact.png" });
    // a range at full size must not overwrite the master or its contact sheet and waveform
    expect(at(outputs({ outDir: "/o", from: 435, to: 525 }))).toEqual({
      fullSize: true, whole: false, master: false,
      video: "teaser-435-525.mp4", contact: "teaser-435-525-contact.png", wave: "teaser-435-525-waveform.png",
    });
    expect(at(outputs({ outDir: "/o", from: 0, to: 100, size: [960, 540] }))).toMatchObject({ video: "teaser-0-100-960x540.mp4" });
    expect(outputs({ outDir: "/o", from: 0, to: TOTAL - 1 }).master).toBe(true);
  });
});
