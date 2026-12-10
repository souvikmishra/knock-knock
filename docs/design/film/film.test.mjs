import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { preflight } from "./film.mjs";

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
