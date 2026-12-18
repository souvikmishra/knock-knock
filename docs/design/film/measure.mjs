// Measure an encoded teaser (Task 9):
//   node docs/design/film/measure.mjs [FILE] [--from N] [--expect N]
// Prints the ffprobe duration, frame count, frame rate, codec and pix_fmt; flags luma steps over 3/255 and tblend
// difference spikes that aren't at a planned cut; writes contact.png next to the video. FILE defaults to
// docs/design/film/out/teaser.mp4. --from is the film frame the video starts on (default 0), so its frames line up
// with the beats. --expect N exits non-zero unless the video has N frames. Needs ffmpeg and ffprobe on PATH.
//
// The only planned cut is ENDCARD.from, the hard cut to the end card: a step there is reported, not flagged. The beat
// boundaries carry the motion on, so a jump at a beat start is flagged like any other.
//
// Audio, if the video has any: the stream (codec, rate, channels, duration), its loudness (ebur128 integrated LUFS and
// true peak, checked against sound.mjs's TARGET: -18 LUFS +-1, true peak <= -1 dBTP), and waveform.png next to the
// video: showwavespic at 1920x240 (linear peaks, so the transients stand out of the bed) with a full-height tick at each
// beat boundary (grey) and at the end-card cut (red), and short ticks along the top at `marks` (film frames, e.g. the
// cue frames film.mjs passes), so the sync can be checked by eye.
import { execFileSync, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TARGET, cues } from "./sound.mjs";
import { BEATS, ENDCARD, FPS } from "./timeline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE ?? "ffprobe";
export const LUMA_STEP = 3; // /255, frame to frame mean luma
export const SPIKE = 3; // /255, a frame's tblend difference above the median of its neighbours
const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", "pipe"] });

/** YAVG per output frame of a filter chain ending in signalstats. */
function yavg(file, chain) {
  const txt = run(FFMPEG, ["-v", "error", "-i", file, "-vf", `${chain},metadata=print:key=lavfi.signalstats.YAVG:file=-`, "-f", "null", "-"]);
  return [...txt.matchAll(/YAVG=([-+\d.eE]+)/g)].map((m) => Number(m[1])); // tiny values print as 3.47e-05
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
};

/** The planned cuts: frames a step into is expected. Only the end card is a hard cut; the motion carries across beats. */
export const CUTS = [ENDCARD.from];

/** The audio stream of `file` with its loudness, or null if it has none. */
export function audioOf(file) {
  const p = JSON.parse(run(FFPROBE, ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,sample_rate,channels,duration", "-of", "json", file]));
  const s = p.streams?.[0];
  if (!s) return null;
  const err = String(spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 256 << 20 }).stderr);
  const sum = err.split("Summary:")[1] ?? "";
  const val = (re) => { const m = re.exec(sum); return m ? Number(m[1]) : NaN; };
  return {
    codec: s.codec_name, rate: Number(s.sample_rate), channels: s.channels, duration: Number(s.duration),
    lufs: val(/I:\s+(-?[\d.]+|-inf) LUFS/), tp: val(/Peak:\s+(-?[\d.]+|-inf) dBFS/),
  };
}

export const WAVE = [1920, 240];

/** waveform.png: the audio of `file` (film frames [from, from + frames)) with beat, cut and `marks` ticks. */
export function waveform(file, out, { from = 0, frames, marks = [] }) {
  const [W, H] = WAVE;
  const x = (f) => Math.round(((f - from) / frames) * W);
  const inside = (f) => f > from && f < from + frames;
  const box = (f, y, h, color) => `drawbox=x=${Math.min(x(f), W - 2)}:y=${y}:w=2:h=${h}:color=${color}:t=fill`;
  const ticks = [
    ...BEATS.map((b) => b.from).filter((f) => inside(f) && !CUTS.includes(f)).map((f) => box(f, 0, H, "0x8a9bb0")),
    ...CUTS.filter(inside).map((f) => box(f, 0, H, "0xd03030")),
    ...[...new Set(marks)].filter((f) => f >= from && f < from + frames).map((f) => box(f, 0, 14, "0x2f7d4f")),
  ];
  const graph = [
    `[0:a]aformat=channel_layouts=mono,showwavespic=s=${W}x${H}:scale=lin:filter=peak:colors=0x333333[w]`,
    `color=c=0xfafafa:s=${W}x${H}:d=1[bg]`,
    `[bg][w]overlay=format=auto${ticks.length ? `,${ticks.join(",")}` : ""}[out]`,
  ].join(";");
  run(FFMPEG, ["-v", "error", "-y", "-i", file, "-filter_complex", graph, "-map", "[out]", "-frames:v", "1", "-update", "1", out]);
  return out;
}

/**
 * Measure `file`, whose first frame is film frame `from`. Returns { duration, frames, fps, codec, pixFmt, flagged, cuts,
 * contact, audio, waveform }. flagged: [{ frame, kind: "luma" | "spike", value }] with film frame numbers; cuts: the same
 * at planned cuts. audio is audioOf() (null without audio); waveform is the png's path, or null without audio.
 */
export function measure(file, { from = 0, contact = join(dirname(file), "contact.png"), wave = join(dirname(file), "waveform.png"), marks = [], log = console } = {}) {
  const p = JSON.parse(run(FFPROBE, [
    "-v", "error", "-select_streams", "v:0", "-count_frames",
    "-show_entries", "stream=codec_name,pix_fmt,r_frame_rate,nb_read_frames,width,height:format=duration", "-of", "json", file,
  ]));
  const s = p.streams[0];
  const [num, den] = s.r_frame_rate.split("/").map(Number);
  const r = {
    duration: Number(p.format.duration), frames: Number(s.nb_read_frames), fps: num / den,
    codec: s.codec_name, pixFmt: s.pix_fmt, size: [s.width, s.height], flagged: [], cuts: [],
  };

  const planned = (f) => CUTS.includes(f);
  const note = (f, kind, value) => (planned(f) ? r.cuts : r.flagged).push({ frame: f, kind, value: Number(value.toFixed(2)) });
  // luma: the step into each frame
  const y = yavg(file, "signalstats");
  for (let i = 1; i < y.length; i++) if (Math.abs(y[i] - y[i - 1]) > LUMA_STEP) note(from + i, "luma", y[i] - y[i - 1]);
  // spikes: tblend's output i is the difference between frames i and i + 1, so it belongs to frame i + 1
  const d = yavg(file, "tblend=all_mode=difference,signalstats");
  for (let i = 0; i < d.length; i++) {
    const around = [...d.slice(Math.max(0, i - 5), i), ...d.slice(i + 1, i + 6)];
    if (d[i] - median(around) > SPIKE) note(from + i + 1, "spike", d[i]);
  }

  // the contact sheet: each beat's middle frame, and either side of the end-card cut, as far as the video reaches
  const last = from + r.frames - 1;
  let picks = [...BEATS.map((b) => Math.floor((b.from + b.to) / 2)), ENDCARD.from - 1, ENDCARD.from];
  picks = [...new Set(picks)].filter((f) => f >= from && f <= last).sort((a, b) => a - b);
  if (picks.length < 4) picks = [...new Set(Array.from({ length: 12 }, (_, i) => from + Math.round((i * (r.frames - 1)) / 11)))];
  picks = picks.slice(0, 12);
  const select = picks.map((f) => `eq(n\\,${f - from})`).join("+");
  run(FFMPEG, ["-v", "error", "-y", "-i", file, "-vf", `select='${select}',scale=640:-2:flags=lanczos,tile=3x4:padding=8:margin=8:color=white`,
    "-fps_mode", "vfr", "-frames:v", "1", "-update", "1", contact]);
  r.contact = { file: contact, frames: picks };
  r.audio = audioOf(file);
  r.waveform = r.audio ? waveform(file, wave, { from, frames: r.frames, marks }) : null;
  log.log?.(`measure: ${file}`);
  return r;
}

/** Whether audioOf()'s loudness meets sound.mjs's TARGET: integrated within 1 LU, true peak at or under the ceiling. */
export function loudnessOk(a) {
  return Math.abs(a.lufs - TARGET.I) <= 1 && a.tp <= TARGET.TP;
}

/** A readable summary of measure()'s result. */
export function summary(r) {
  const lines = [
    `  ${r.duration.toFixed(3)} s, ${r.frames} frames at ${r.fps} fps, ${r.codec} ${r.pixFmt}, ${r.size.join("x")}`,
    `  planned cuts (${CUTS.join(", ")}): ${r.cuts.length ? r.cuts.map((c) => `${c.kind} ${c.value} at ${c.frame}`).join("; ") : "no steps"}`,
    r.flagged.length
      ? `  FLAGGED ${r.flagged.length}: ${r.flagged.map((c) => `${c.kind} ${c.value} at ${c.frame}`).join("; ")}`
      : `  no luma steps over ${LUMA_STEP}/255 or tblend spikes away from the planned cuts`,
    `  contact sheet (frames ${r.contact.frames.join(", ")}): ${r.contact.file}`,
    r.audio
      ? `  audio: ${r.audio.codec} ${r.audio.rate} Hz, ${r.audio.channels} ch, ${r.audio.duration.toFixed(3)} s, ${r.audio.lufs} LUFS integrated, ${r.audio.tp} dBTP`
        + ` (${loudnessOk(r.audio) ? "on" : "OFF"} target: ${TARGET.I} +-1 LUFS, <= ${TARGET.TP} dBTP)`
      : "  audio: none",
    ...(r.waveform ? [`  waveform: ${r.waveform}`] : []),
  ];
  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const from = Number(opt("--from") ?? 0);
  const expected = opt("--expect");
  const file = resolve(args[0] ?? join(HERE, "out", "teaser.mp4"));
  const marks = cues().map((c) => Math.round(c.at * FPS)); // the cue frames, ticked along the waveform's top
  const r = measure(file, { from, marks, log: {} });
  console.log(`measure: ${file}\n${summary(r)}`);
  if (expected !== undefined && r.frames !== Number(expected)) {
    console.error(`measure: expected ${expected} frames, got ${r.frames}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
