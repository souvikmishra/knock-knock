// Render the bench teaser end to end: capture -> sound -> compose -> measure (`npm run film`).
//   node docs/design/film/film.mjs [--size 1920x1080|960x540] [--from N] [--to N] [--endline "..."] [--out DIR] [--url URL]
//                                  [--no-sound] [--no-capture]
// Writes <out>/teaser.mp4 and teaser-web.mp4 (CRF 22) at 1920x1080, or <out>/teaser-960x540.mp4 for a preview, plus
// <out>/contact.png and, with sound, <out>/teaser.wav and <out>/waveform.png. A range (--from/--to short of the whole
// film) gets its own names, teaser-<from>-<to>[-WxH].mp4 with -contact.png and -waveform.png, so it never overwrites the
// master (see outputs()). <out> defaults to docs/design/film/out (gitignored). Starts `next dev` on :3200 if nothing
// answers there (capture.mjs). Needs ffmpeg with libx264 and ffprobe on PATH: preflight() checks them, and the sound
// files when sound is on, before the capture starts.
//
// A whole-film render fails (exit 1, the files kept) when measure flags a jump away from the planned cuts or the
// loudness is off target (-18 +-1 LUFS, <= -1 dBTP); a range only reports them.
//
// A full run (--from 0) clears <out>/frames and the old track first, so no frame from an earlier run can leak in. Before
// the real capture it captures frames 0-10 into a temp dir to warm the dev server: on a cold server the first compile
// landed mid-capture and left one stray frame. Only frames before ENDCARD.from are captured; the end card is drawn.
// --no-capture skips all of that and composes the frames and track.json already in <out> (to re-mix the sound or
// re-encode without re-shooting).
//
// Sound is on by default (--no-sound turns it off): sound.mjs mixes the whole film (29 s) from the timeline's cues and the
// Pixabay files in sounds/ (run `node docs/design/film/sounds/fetch.mjs` once to download them) into <out>/teaser.wav,
// and compose muxes the range's slice of it into every video it writes.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_OUT, DEFAULT_URL, capture, ensureServer } from "./capture.mjs";
import { compose, parseSize } from "./compose.mjs";
import { loudnessOk, measure, summary } from "./measure.mjs";
import { SOUNDS, bed, checkSounds, cues, mix } from "./sound.mjs";
import { ENDCARD, FPS, FRAME, TOTAL } from "./timeline.mjs";

const secs = (t0) => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE ?? "ffprobe";

/**
 * The files a render of frames [from, to] at `size` writes. The whole film at 1920x1080 is the master (teaser.mp4, and
 * the only one with a -web.mp4); the whole film smaller is teaser-WxH.mp4; a range is teaser-<from>-<to>[-WxH].mp4 with
 * its own contact sheet and waveform, so a range never overwrites the master or its measurements.
 */
export function outputs({ size = FRAME, from = 0, to = TOTAL - 1, outDir = DEFAULT_OUT } = {}) {
  const fullSize = size[0] === FRAME[0] && size[1] === FRAME[1];
  const whole = from === 0 && to === TOTAL - 1;
  const base = ["teaser", ...(whole ? [] : [`${from}-${to}`]), ...(fullSize ? [] : [size.join("x")])].join("-");
  return {
    fullSize, whole, master: fullSize && whole,
    video: join(outDir, `${base}.mp4`),
    contact: join(outDir, whole ? "contact.png" : `${base}-contact.png`),
    wave: join(outDir, whole ? "waveform.png" : `${base}-waveform.png`),
  };
}

/**
 * Check what the render needs before the (minutes-long) capture: ffmpeg with libx264, ffprobe, and with `sound` every
 * file the cue sheet and the bed play. Throws a message that says what to install or run.
 */
export function preflight({ sound = true, ffmpeg = FFMPEG, ffprobe = FFPROBE, dir = SOUNDS } = {}) {
  for (const [name, bin] of [["ffmpeg", ffmpeg], ["ffprobe", ffprobe]]) {
    const p = spawnSync(bin, ["-hide_banner", "-version"], { encoding: "utf8" });
    if (p.error || p.status !== 0) {
      throw new Error(`film: ${name} not found (tried ${bin}): install it (brew install ffmpeg) or set $${name.toUpperCase()}`);
    }
  }
  const enc = spawnSync(ffmpeg, ["-hide_banner", "-encoders"], { encoding: "utf8", maxBuffer: 16 << 20 });
  if (!/\blibx264\b/.test(enc.stdout ?? "")) throw new Error(`film: ${ffmpeg} has no libx264 encoder; install an ffmpeg built with it`);
  if (sound) {
    try {
      checkSounds({ cues: cues(), music: bed(TOTAL / FPS), dir });
    } catch (e) {
      throw new Error(`film: ${e.message.replace(/^mix: /, "")} (or render without sound: --no-sound)`);
    }
  }
}

/** What a whole-film render's measurements fail on: jumps away from the planned cuts, loudness off target. */
export function failures(m, { sound = true } = {}) {
  const out = [];
  if (m.flagged.length) out.push(`${m.flagged.length} jump(s) away from the planned cuts (${m.flagged.map((c) => `${c.kind} at ${c.frame}`).join(", ")})`);
  if (sound && !m.audio) out.push("no audio stream");
  if (m.audio && !loudnessOk(m.audio)) out.push(`loudness ${m.audio.lufs} LUFS, ${m.audio.tp} dBTP is off target`);
  return out;
}

export async function film({
  size = FRAME, from = 0, to = TOTAL - 1, endLine, outDir = DEFAULT_OUT, url = DEFAULT_URL, sound = true, shoot = true,
} = {}) {
  if (!(from >= 0 && to >= from && to < TOTAL)) throw new Error(`film: bad range ${from}-${to} (0-${TOTAL - 1})`);
  const o = outputs({ size, from, to, outDir });
  preflight({ sound });
  if (shoot && from === 0) for (const f of ["frames", "track.json", "cam.json"]) rmSync(join(outDir, f), { recursive: true, force: true });

  const last = Math.min(to, ENDCARD.from - 1); // the last frame that needs capturing
  if (shoot && from <= last) {
    const stop = await ensureServer(url);
    try {
      let t0 = Date.now();
      const warm = mkdtempSync(join(tmpdir(), "film-warm-"));
      try {
        await capture({ url, from: 0, to: 10, outDir: warm, log: { warn() {} } });
      } finally {
        rmSync(warm, { recursive: true, force: true });
      }
      console.log(`film: warmed the server in ${secs(t0)}`);
      t0 = Date.now();
      const { frames, warnings } = await capture({ url, from, to: last, outDir });
      console.log(`film: captured ${frames} frames (${from}-${last}) in ${secs(t0)}${warnings.length ? `, ${warnings.length} warning(s) above` : ""}`);
    } finally {
      stop();
    }
  }

  let t0 = Date.now();
  const sheet = sound ? cues() : [];
  let audio;
  if (sound) {
    const s = await mix({ cues: sheet, music: bed(TOTAL / FPS), out: join(outDir, "teaser.wav"), duration: TOTAL / FPS });
    if (!s.linear) console.warn("film: loudnorm fell back to its dynamic mode; the mix's balance may pump");
    console.log(`film: mixed ${sheet.length} cues and the bed in ${secs(t0)} -> ${s.out} (${s.I} LUFS, ${s.TP} dBTP)`);
    audio = s.out;
  }
  t0 = Date.now();
  // a full-size render must carry Geist on its end card; a preview may fall back to the system font
  const c = await compose({ inDir: outDir, out: o.video, size, from, to, endLine, web: o.master, strictFonts: o.fullSize, audio });
  console.log(`film: composed ${c.frames} frames in ${secs(t0)} -> ${c.out}${c.web ? ` and ${c.web}` : ""}`);
  t0 = Date.now();
  const marks = sheet.map((q) => Math.round(q.at * FPS));
  const m = measure(c.out, { from, marks, contact: o.contact, wave: o.wave, log: {} });
  console.log(`film: measured in ${secs(t0)}\n${summary(m)}`);
  const expected = to - from + 1;
  if (m.frames !== expected) throw new Error(`film: expected ${expected} frames, the video has ${m.frames}`);
  const failed = o.whole ? failures(m, { sound }) : [];
  if (failed.length) throw new Error(`film: FAILED CHECKS: ${failed.join("; ")}. The files are kept for a look.`);
  return { ...c, measure: m };
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
  await film({
    size: parseSize(opt("--size", "1920x1080")),
    from: Number(opt("--from", 0)),
    to: Number(opt("--to", TOTAL - 1)),
    endLine: opt("--endline"),
    outDir: resolve(opt("--out", DEFAULT_OUT)),
    url: opt("--url", DEFAULT_URL),
    sound: !args.includes("--no-sound"),
    shoot: !args.includes("--no-capture"),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
}
