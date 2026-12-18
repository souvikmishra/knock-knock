// Compose the bench teaser and encode it (Task 9):
//   node docs/design/film/compose.mjs [--in DIR] [--out FILE] [--size 1920x1080|960x540] [--crf 16] [--from N] [--to N]
//                                     [--endline "..."] [--web] [--strict-fonts] [--audio FILE]
// Reads <in>/frames/%05d.png, <in>/track.json and <in>/cam.json (capture.mjs) and writes <out> (default
// <in>/teaser.mp4); with --web also <out>-web.mp4 at CRF 22. Needs ffmpeg with libx264 on PATH (or $FFMPEG).
// --audio is the film's whole mix (sound.mjs): the composed range's slice of it is muxed as AAC 192k, 48 kHz stereo, so
// the audio runs exactly as long as the frames; without it the video has no audio stream.
//
// compose.html draws each frame on a canvas in 1920x1080 composition units scaled to the output size: the #FAFAFA
// backdrop, a clean window (title strip, hairline, soft shadow) holding the captured page in CONTENT, and the cursor,
// all under the camera from cam.json (cameraAt); from ENDCARD.from on, a hard cut to the end card. The page hands back
// each frame as a lossless PNG, which goes straight into ffmpeg's stdin.
//
// The range is [from, to], by default the frames listed in track.json: PNGs outside it are leftovers from earlier runs
// and are never read. Frames at or after ENDCARD.from are end-card frames and need no capture.
import { chromium } from "../../../node_modules/@playwright/test/index.mjs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONTENT, ENDCARD, FPS, FRAME, WINDOW, cameraAt, pageToComp } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_IN = join(HERE, "out");
export const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const HTML = pathToFileURL(join(HERE, "compose.html")).href;
const IDENTITY = [{ frame: 0, zoom: 1, cx: FRAME[0] / 2, cy: FRAME[1] / 2 }];
const PRESS = 0.9; // cursor scale while the button is down
const PRESS_FRAMES = 2; // frames to get there, and back
const pad = (f) => String(f).padStart(5, "0");
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

/**
 * The cursor's press scale per frame: on a press it eases to PRESS over PRESS_FRAMES frames, and back on release.
 * Walks the whole track from its start so a range that begins mid-press still gets the right scale.
 */
export function pressScales(track) {
  const out = new Map();
  let p = 0;
  for (const row of [...track].sort((a, b) => a.frame - b.frame)) {
    const target = row.cursor?.down ? 1 : 0;
    p = target > p ? Math.min(target, p + 1 / PRESS_FRAMES) : Math.max(target, p - 1 / PRESS_FRAMES);
    const eased = 1 - (1 - p) ** 2; // ease-out
    out.set(row.frame, 1 - (1 - PRESS) * eased);
  }
  return out;
}

/**
 * An ffmpeg libx264 encoder reading PNGs on stdin. `end()` resolves when the file is written; `abort()` kills ffmpeg
 * and deletes the partial file, so a failed run never leaves a truncated mp4 that looks valid.
 * The RGB frames are converted with the bt709 matrix to limited range and tagged bt709: swscale's default is bt601 and
 * untagged, while players assume bt709 for HD, which would shift every colour slightly.
 */
function encoder(out, crf, audio) {
  mkdirSync(dirname(out), { recursive: true });
  // the film's audio, cut to the composed frames: [from, from + frames) in film seconds, as AAC 192k 48 kHz stereo
  const aIn = audio ? ["-ss", String(audio.from / FPS), "-t", String(audio.frames / FPS), "-i", audio.file] : [];
  const aOut = audio ? ["-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"] : ["-an"];
  const ff = spawn(FFMPEG, [
    "-loglevel", "error", "-y",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-", ...aIn,
    // setparams too: the PNGs carry sRGB tags that ffmpeg would otherwise pass through over the flags below
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv",
    "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-movflags", "+faststart", "-r", String(FPS), ...aOut, out,
  ], { stdio: ["pipe", "ignore", "pipe"] });
  let err = "";
  ff.stderr.on("data", (d) => (err += d));
  const done = new Promise((res, rej) => {
    ff.on("error", rej);
    ff.on("close", (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code} writing ${out}: ${err.trim()}`))));
  });
  done.catch(() => {}); // surfaced where it's awaited
  ff.stdin.on("error", () => {}); // EPIPE if ffmpeg dies: `done` carries its message
  // events.once rejects on "error" and removes its listeners either way
  const write = async (buf) => { if (!ff.stdin.write(buf)) await Promise.race([once(ff.stdin, "drain"), done]); };
  const abort = async () => {
    if (ff.exitCode === null && ff.signalCode === null) {
      const closed = once(ff, "close");
      ff.kill("SIGKILL");
      await closed;
    }
    rmSync(out, { force: true });
  };
  return { write, end: () => (ff.stdin.end(), done), abort, done };
}

/**
 * Compose frames [from, to] of the capture in `inDir` into `out`. Returns { out, web?, from, to, frames, geist }.
 * `size` is the output size; the frame is the same at any size, only smaller. `endLine` overrides ENDCARD.line.
 * `strictFonts` throws if Geist didn't load (the master render); otherwise the end card falls back with a warning.
 * `audio` is the whole film's mix (sound.mjs, film time 0 at its start): the range's part of it goes in as AAC.
 * `onPage(page)` runs on the compositor page before it loads (tests use it to block the font host).
 */
export async function compose({
  inDir = DEFAULT_IN, out, size = FRAME, crf = 16, from, to, endLine, web = false, strictFonts = false, audio, onPage, log = console,
} = {}) {
  out ??= join(inDir, "teaser.mp4");
  const track = readJson(join(inDir, "track.json"), []);
  const rows = new Map(track.map((r) => [r.frame, r]));
  if (from === undefined || to === undefined) {
    if (!track.length) throw new Error(`compose: no track.json in ${inDir}; pass from and to`);
    from ??= Math.min(...rows.keys());
    to ??= Math.max(...rows.keys());
  }
  if (!(to >= from)) throw new Error(`compose: empty range ${from}-${to}`);
  const camKeys = readJson(join(inDir, "cam.json"), []).filter(Boolean);
  const keys = camKeys.length ? camKeys : IDENTITY;
  const press = pressScales(track);
  const card = { title: ENDCARD.title, line: endLine ?? ENDCARD.line };

  // check the inputs before starting anything
  for (let f = from; f <= Math.min(to, ENDCARD.from - 1); f++) {
    if (!existsSync(join(inDir, "frames", `${pad(f)}.png`))) throw new Error(`compose: frame ${f} wasn't captured (${join(inDir, "frames")})`);
  }
  if (audio && !existsSync(audio)) throw new Error(`compose: no audio at ${audio}`);
  const sound = audio ? { file: audio, from, frames: to - from + 1 } : null;

  const browser = await chromium.launch();
  const encoders = [encoder(out, crf, sound)];
  const webOut = web ? out.replace(/(\.mp4)?$/, "-web.mp4") : null;
  if (webOut) encoders.push(encoder(webOut, 22, sound));
  let finished = false;
  try {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await onPage?.(page);
    await page.goto(HTML, { waitUntil: "load" });
    const { geist } = await page.evaluate((o) => window.setup(o), { size, format: "image/png", layout: { FRAME, WINDOW, CONTENT } });
    if (!geist && strictFonts) throw new Error("compose: Geist didn't load from Google Fonts (strictFonts); is the network up?");
    if (!geist) log.warn("compose: Geist didn't load from Google Fonts; the end card falls back to the system font");

    let next = from < ENDCARD.from ? readFile(join(inDir, "frames", `${pad(from)}.png`)) : null;
    for (let f = from; f <= to; f++) {
      const png = await next; // read the next frame while this one draws
      next = f + 1 <= to && f + 1 < ENDCARD.from ? readFile(join(inDir, "frames", `${pad(f + 1)}.png`)) : null;
      let args;
      if (f >= ENDCARD.from) {
        args = [null, null, null, card];
      } else {
        const c = rows.get(f)?.cursor;
        const [x, y] = c ? pageToComp([c.x, c.y]) : [];
        args = [
          `data:image/png;base64,${png.toString("base64")}`,
          cameraAt(keys, f),
          c ? { x, y, scale: press.get(f) ?? 1 } : null,
          null,
        ];
      }
      const url = await page.evaluate((a) => window.draw(...a), args);
      if (errors.length) throw new Error(`compose: page error on frame ${f}: ${errors.join("; ")}`);
      const buf = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
      await Promise.all(encoders.map((e) => e.write(buf)));
    }
    await Promise.all(encoders.map((e) => e.end()));
    finished = true;
    return { out, ...(webOut ? { web: webOut } : {}), from, to, frames: to - from + 1, geist };
  } finally {
    await browser.close();
    if (!finished) await Promise.allSettled(encoders.map((e) => e.abort()));
  }
}

export const parseSize = (s) => {
  const m = /^(\d+)x(\d+)$/.exec(s ?? "");
  if (!m) throw new Error(`bad --size ${s}; use 1920x1080 or 960x540`);
  return [Number(m[1]), Number(m[2])];
};

async function main() {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
  const num = (name) => (opt(name) === undefined ? undefined : Number(opt(name)));
  const inDir = resolve(opt("--in", DEFAULT_IN));
  const t0 = Date.now();
  const r = await compose({
    inDir, out: opt("--out") && resolve(opt("--out")), size: parseSize(opt("--size", "1920x1080")), crf: num("--crf") ?? 16,
    from: num("--from"), to: num("--to"), endLine: opt("--endline"), web: args.includes("--web"),
    strictFonts: args.includes("--strict-fonts"), audio: opt("--audio") && resolve(opt("--audio")),
  });
  console.log(`compose: ${r.frames} frames (${r.from}-${r.to}) in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${r.out}${r.web ? ` and ${r.web}` : ""}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
