// The teaser's sound (Task S): a cue sheet from the timeline, and one ffmpeg mix of it under a music bed.
//   node docs/design/film/sound.mjs [--out FILE]     writes the film-length mix (29 s) (default out/teaser.wav) and prints the cues
// The sounds are Pixabay files listed in sounds/manifest.json (title, author, page, licence, trim, hit, gain). They are
// local only: `node docs/design/film/sounds/fetch.mjs` downloads them. Swap a sound by editing its manifest entry.
//
// Cues follow the timeline, never hand-placed seconds, so re-timing a beat keeps the sound in sync:
//   - a click action is a press CLICK_PRESS frames before `at` and a release on `at` (capture.mjs clicks the same way);
//     a drag presses on `at` and releases DRAG_HOLD frames after it arrives; a key action is a key tap on `at`
//   - an action's `sfx` puts a sound's hit `offset` frames after `at` (timeline.mjs); a sound-only action has just sfx
//   - the knock's first rap lands KNOCK_AFTER frames into the end card
// A sound with `raps` plays as a run of hits (the knock's "knock, knock, knock"): one cue per rap, `raps[i]` seconds
// after the first, cut from `cuts[i]` (or from the sound's own trim), with `rapGains[i]` dB on top. Distinct cuts of one
// recording keep each rap a little different, and the recording's room tail is spliced onto the earlier raps' cuts (see
// hits()). `node docs/design/film/sounds/tap.mjs` records the knock's timing.
// A cue is { key, file, at, t, hit, trimIn, trimOut, gain, fadeIn?, fadeOut?, duck?, rap?, tail? }: `at` is when its
// hit is heard, `t = at - hit` when it starts, both in seconds of film time.
//
// The mix is one filter graph: each cue cut from its decoded file, faded, gained and delayed to `t`; all of them summed
// by amix with normalize=0, so a cue's level never depends on how many others there are; the music bed faded in from
// 0, playing on under the end card and fading out to silence on the last frame, and ducked by sidechaincompress under
// the cues marked `duck` (the snap and the knock's raps).
// Then loudnorm in two passes to -18 LUFS integrated and -1 dBTP. A first measuring run sets a gain (a lookahead limiter
// at -2 dBFS catches the few peaks it pushes over: the snap's first millisecond by about 3 dB and the knock's raps by
// 1-2 dB at the current gains); loudnorm then measures that and applies its linear mode, a plain gain, so the balance
// and the transients are kept. The integrated loudness is mostly the bed's (the effects are short), so the manifest
// gains really set the effects against the bed.
// -18 rather than -16 is the founder's call after the first listen, with the effects leading the bed by about 4 dB more:
// against the first cut the bed is about 2.3 dB lower and the kept effects (pop, clink, snap, knock) about 1.8 dB louder;
// the clicks are new sounds, set so each leads the bed's drums above 1 kHz by 5 dB or more; the whooshes stay subtle.
// Still a safe level for social video.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BEATS, CLICK_PRESS, DRAG_HOLD, ENDCARD, FPS, TOTAL } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SOUNDS = join(HERE, "sounds");
export const MANIFEST = join(SOUNDS, "manifest.json");
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

/** Frames into the end card that the knock's first rap lands: just after the title shows. */
export const KNOCK_AFTER = 6;
/** The music bed's fade in from frame 0 and its fade out, which ends on the film's last frame (s). */
export const FADE_IN = 0.6;
export const FADE_OUT = 2;
/** Every cue gets at least these fades (s), so a trim never clicks. */
const EDGE_IN = 0.002;
const EDGE_OUT = 0.02;
export const RATE = 48000;
/** Loudness targets: integrated LUFS and true peak (dBTP). */
export const TARGET = { I: -18, TP: -1 };
/** The limiter between the gain and loudnorm, in dBFS sample peak: true peak lands under -1 dBTP after it. */
const LIMIT = -2;
/**
 * The bed's ducking under the `duck` cues (sidechaincompress keyed by them). Measured on the film's snap: the bed dips
 * about 4.5 dB in the 50 ms after it, 3 dB at 200 ms, and is back by 500 ms. The slow attack keeps it a dip, not a pump.
 */
export const DUCK = { threshold: 0.01, ratio: 1.33, attack: 40, release: 400 };
/**
 * The bed is carved a little where the clicks, clinks and snaps live (a 3 dB dip around 3 kHz), so they read over it
 * without being pushed up: the loudness target is mostly the bed's loudness, so every dB the effects gain on it is
 * a dB they don't have to be louder.
 */
export const BED_EQ = "equalizer=f=3000:t=o:w=1.5:g=-3";

/** The manifest's sounds. */
export function loadManifest(file = MANIFEST) {
  return JSON.parse(readFileSync(file, "utf8")).sounds;
}

const lookup = (manifest) => {
  const byKey = new Map(manifest.map((s) => [s.key, s]));
  return (key) => {
    const s = byKey.get(key);
    if (!s) throw new Error(`sound: no "${key}" in sounds/manifest.json`);
    return s;
  };
};

/** The crossfade (s) where a rap's cut hands over to the spliced room tail: the cut's own fade out (EDGE_OUT). */
export const TAIL_XFADE = EDGE_OUT;

/**
 * A sound's hits: one at 0 with its own trim, or with `raps` one per rap at its offset (s) from the first, cut from
 * `cuts[i]` (cycled; default the sound's trim) with the cut's and `rapGains[i]` dB added.
 * A cut that ends before the sound's `tail` (an earlier rap, cut off where the recording's next rap starts) gets that
 * tail spliced on: the recording's room tail from `tail.trimIn` to `tail.trimOut`, starting where the cut fades out and
 * fading in over the same TAIL_XFADE, at the rap's gain. So every rap decays naturally to the room's floor, whatever
 * the gap to the next one; a short gap just lets the tail ring on under the next rap, as in a real room.
 * A tail hit has `tail: true` and `hit: 0`, and its `offset` is when it starts.
 */
export function hits(s) {
  if (!s.raps) return [{ offset: 0, trimIn: s.trimIn, trimOut: s.trimOut, gain: 0 }];
  s.raps.forEach((r, i) => {
    if (!(Number.isFinite(r) && (i === 0 ? r === 0 : r > s.raps[i - 1]))) throw new Error(`sound: "${s.key}" raps must start at 0 and rise: ${s.raps}`);
  });
  return s.raps.flatMap((offset, i) => {
    const c = s.cuts?.length ? s.cuts[i % s.cuts.length] : s;
    const gain = (s.cuts?.length ? c.gain ?? 0 : 0) + (s.rapGains?.[i] ?? 0);
    const rap = { offset, rap: i, trimIn: c.trimIn, trimOut: c.trimOut, gain };
    if (!s.tail || c.trimOut >= s.tail.trimOut) return [rap];
    const tail = {
      offset: offset - s.hit + (c.trimOut - c.trimIn) - TAIL_XFADE, rap: i, tail: true, hit: 0,
      trimIn: s.tail.trimIn, trimOut: s.tail.trimOut, gain: (s.tail.gain ?? 0) + (s.rapGains?.[i] ?? 0), fadeIn: TAIL_XFADE,
    };
    return [rap, tail];
  });
}

/** The cue sheet: every sound with its hit on its frame, sorted by start. */
export function cues(beats = BEATS, endcard = ENDCARD, manifest = loadManifest()) {
  const sound = lookup(manifest);
  const out = [];
  const add = (key, frame, gain = 0) => {
    const s = sound(key);
    for (const h of hits(s)) {
      const at = frame / FPS + h.offset;
      const hit = h.hit ?? s.hit;
      const fadeIn = h.fadeIn ?? s.fadeIn;
      out.push({
        key, file: s.file, at, t: at - hit, hit, trimIn: h.trimIn, trimOut: h.trimOut, gain: s.gain + gain + h.gain,
        ...(fadeIn ? { fadeIn } : {}), ...(s.fadeOut ? { fadeOut: s.fadeOut } : {}), ...(s.duck ? { duck: true } : {}),
        ...(h.rap !== undefined ? { rap: h.rap } : {}), ...(h.tail ? { tail: true } : {}),
      });
    }
  };
  for (const a of beats.flatMap((b) => b.actions)) {
    if (a.click) {
      add("click-down", a.at - CLICK_PRESS);
      add("click-up", a.at);
    }
    if (a.drag) {
      add("click-down", a.at);
      add("click-up", a.at + a.drag.frames + DRAG_HOLD);
    }
    if (a.key) add("key", a.at);
    for (const s of a.sfx ?? []) add(s.sound, a.at + (s.offset ?? 0), s.gain ?? 0);
  }
  add("knock", endcard.from + KNOCK_AFTER);
  return out.sort((a, b) => a.t - b.t);
}

/**
 * The music bed: from 0, fading in over FADE_IN, playing on under the end card (ducked under the knock) and fading out
 * over FADE_OUT to silence at `end`, the film's last frame.
 */
export function bed(end = TOTAL / FPS, manifest = loadManifest()) {
  const s = lookup(manifest)("music");
  return { key: s.key, file: s.file, t: 0, trimIn: s.trimIn, gain: s.gain, fadeIn: FADE_IN, fadeOut: FADE_OUT, end };
}

const num = (x) => Number(x.toFixed(6));
const fades = (len, fadeIn = 0, fadeOut = 0) =>
  `afade=t=in:st=0:d=${num(Math.max(fadeIn, EDGE_IN))},afade=t=out:st=${num(len - Math.max(fadeOut, EDGE_OUT))}:d=${num(Math.max(fadeOut, EDGE_OUT))}`;
const FORMAT = `aresample=${RATE},aformat=sample_fmts=fltp:sample_rates=${RATE}:channel_layouts=stereo`;
/**
 * A cue's slice of its file, cut from the decoded audio. Never `-ss` on the input: an mp3 seek lands on a frame and
 * the first frame or so after it decodes without its bit reservoir, so a transient a few ms after trimIn comes out
 * damaged or silent (a click 10 ms in came out 46 dB down in a test). Decoding from 0 costs nothing at these lengths.
 */
const cut = (trimIn, len) => `atrim=start=${num(trimIn)}:duration=${num(len)},asetpts=PTS-STARTPTS`;
/**
 * Timestamps from the sample count. adelay pads with silence but leaves the delayed audio's timestamps where they were,
 * so a later timestamp-based filter (the final atrim) would put a lone cue back at its undelayed time. amix's output
 * timestamps can run ahead of its samples the same way (seen with a knock rap and its spliced tail: apad thought the
 * film was done and the fx bus came out 24.24 s of 26 s long), so its output is restamped too.
 */
const RESTAMP = "asetpts=N/SR/TB";

/**
 * The premix as ffmpeg input args and one filter graph ending in [pre]: `duration` seconds of 48 kHz stereo.
 * Relative cue files resolve against `dir`.
 */
export function mixGraph({ cues: list, music, duration, dir = SOUNDS }) {
  const path = (f) => (isAbsolute(f) ? f : join(dir, f));
  const args = [];
  const chains = [];
  const fx = [];
  const keys = [];
  const ducking = !!music && list.some((c) => c.duck); // the duck cues key the bed's compressor; no bed, no key
  list.forEach((c, i) => {
    const len = c.trimOut - c.trimIn;
    args.push("-i", path(c.file));
    const delay = `adelay=delays=${Math.round(c.t * RATE)}S:all=1,${RESTAMP}`;
    const key = ducking && c.duck;
    chains.push(`[${i}:a]${cut(c.trimIn, len)},${FORMAT},volume=${num(c.gain)}dB,${fades(len, c.fadeIn, c.fadeOut)},${delay}${key ? `,asplit=2[c${i}][k${i}]` : `[c${i}]`}`);
    fx.push(`[c${i}]`);
    if (key) keys.push(`[k${i}]`);
  });
  const D = num(duration);
  const sum = (ins, label) => (ins.length === 1 ? `${ins[0]}apad=whole_dur=${D}[${label}]` : `${ins.join("")}amix=inputs=${ins.length}:normalize=0:duration=longest,${RESTAMP},apad=whole_dur=${D}[${label}]`);
  if (fx.length) chains.push(sum(fx, "fx"));
  if (keys.length) chains.push(sum(keys, "key"));
  const parts = fx.length ? ["[fx]"] : [];
  if (music) {
    const m = list.length;
    const len = music.end - music.t;
    args.push("-i", path(music.file));
    const delay = music.t > 0 ? `,adelay=delays=${Math.round(music.t * RATE)}S:all=1,${RESTAMP}` : "";
    const raw = `[${m}:a]${cut(music.trimIn, len)},${FORMAT},${BED_EQ},volume=${num(music.gain)}dB,${fades(len, music.fadeIn, music.fadeOut)}${delay},apad=whole_dur=${D}`;
    if (keys.length) {
      const d = DUCK;
      chains.push(`${raw}[bedraw]`);
      chains.push(`[bedraw][key]sidechaincompress=threshold=${d.threshold}:ratio=${d.ratio}:attack=${d.attack}:release=${d.release}:makeup=1[bed]`);
    } else {
      chains.push(`${raw}[bed]`);
    }
    parts.push("[bed]");
  }
  if (!parts.length) throw new Error("mix: nothing to mix");
  chains.push(parts.length === 1
    ? `${parts[0]}apad=whole_dur=${D},atrim=end=${D}[pre]`
    : `${parts.join("")}amix=inputs=2:normalize=0:duration=longest,${RESTAMP},apad=whole_dur=${D},atrim=end=${D}[pre]`);
  return { args, graph: chains.join(";\n") };
}

/** Run ffmpeg on the premix with `tail` after [pre]; returns loudnorm's JSON report from stderr. */
function loudnormPass({ args, graph }, tail, out) {
  const p = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-y", ...args, "-filter_complex", `${graph};\n[pre]${tail}[out]`, "-map", "[out]",
    ...(out ? ["-ar", String(RATE), "-ac", "2", "-c:a", "pcm_s24le", out] : ["-f", "null", "-"])], { encoding: "utf8", maxBuffer: 256 << 20 });
  if (p.error) throw new Error(`mix: couldn't run ${FFMPEG} (${p.error.code ?? p.error.message}); is ffmpeg installed and on PATH?`);
  if (p.status !== 0) throw new Error(`mix: ffmpeg exited ${p.status}: ${p.stderr.slice(-2000)}`);
  const json = p.stderr.slice(p.stderr.lastIndexOf("{"), p.stderr.lastIndexOf("}") + 1);
  return JSON.parse(json);
}

/**
 * Mix `cues` and the `music` bed into `out` (a 48 kHz stereo 24-bit wav of exactly `duration` s) at TARGET loudness.
 * Returns { out, gain, I, TP, linear }: the gain the first pass found, loudnorm's final input/output report.
 */
/** Throws, naming the first missing file and how to get it, unless every file the cues and the bed play exists. */
export function checkSounds({ cues: list, music, dir = SOUNDS }) {
  for (const f of new Set([...list.map((c) => c.file), ...(music ? [music.file] : [])])) {
    const p = isAbsolute(f) ? f : join(dir, f);
    if (!existsSync(p)) throw new Error(`mix: ${p} is missing; run \`node docs/design/film/sounds/fetch.mjs\``);
  }
}

export async function mix({ cues: list, music, out, duration = TOTAL / FPS, dir = SOUNDS }) {
  checkSounds({ cues: list, music, dir });
  mkdirSync(dirname(out), { recursive: true });
  const g = mixGraph({ cues: list, music, duration, dir });
  const ln = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=20`;
  // pass 1: the premix's loudness sets the gain that brings it to the target
  const first = loudnormPass(g, `${ln}:print_format=json`);
  const gain = TARGET.I - Number(first.input_i);
  const pre = `volume=${num(gain)}dB,alimiter=limit=${num(10 ** (LIMIT / 20))}:attack=2:release=60:level=0:latency=1`;
  // pass 2: measure the gained, limited premix; pass 3: loudnorm's linear mode with those measurements
  const m = loudnormPass(g, `${pre},${ln}:print_format=json`);
  const N = Math.round(duration * RATE);
  const measured = `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
  const r = loudnormPass(g, `${pre},${ln}:${measured}:linear=true:print_format=json,aresample=${RATE},apad=whole_len=${N},atrim=end_sample=${N}`, out);
  return { out, gain: num(gain), I: Number(r.output_i), TP: Number(r.output_tp), linear: r.normalization_type === "linear" };
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--out");
  const out = resolve(i >= 0 ? args[i + 1] : join(HERE, "out", "teaser.wav"));
  const list = cues();
  for (const c of list) {
    const name = c.rap === undefined ? c.key : `${c.key} ${c.rap + 1}${c.tail ? " tail" : ""}`;
    console.log(`${String(Math.round(c.at * FPS)).padStart(4)}  ${c.at.toFixed(3).padStart(7)} s  ${name.padEnd(12)} ${num(c.gain)} dB`);
  }
  const r = await mix({ cues: list, music: bed(), out });
  console.log(`sound: ${r.out}  gain ${r.gain} dB, ${r.I} LUFS, ${r.TP} dBTP, ${r.linear ? "linear" : "DYNAMIC"}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
