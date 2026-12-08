// Measure an encoded teaser (Task 9):
//   node docs/design/film/measure.mjs [FILE] [--from N] [--expect N]
// Prints the ffprobe duration, frame count, frame rate, codec and pix_fmt; flags luma steps over 3/255 and tblend
// difference spikes that aren't at a planned cut; writes contact.png next to the video. FILE defaults to
// docs/design/film/out/teaser.mp4. --from is the film frame the video starts on (default 0), so its frames line up
// with the beats. --expect N exits non-zero unless the video has N frames. Needs ffmpeg and ffprobe on PATH.
//
// Planned cuts are the beat boundaries and ENDCARD.from. Only ENDCARD.from is a hard visual cut; the beat boundaries
// carry the motion on, but a step there is still where one is meant to be, so it is reported, not flagged.
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BEATS, ENDCARD } from "./timeline.mjs";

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

/** The planned cuts: frames a step into is expected (each beat's first frame, and the end card's). */
export const CUTS = [...new Set([...BEATS.map((b) => b.from).filter((f) => f > 0), ENDCARD.from])].sort((a, b) => a - b);

/**
 * Measure `file`, whose first frame is film frame `from`. Returns { duration, frames, fps, codec, pixFmt, flagged, cuts,
 * contact }. flagged: [{ frame, kind: "luma" | "spike", value }] with film frame numbers; cuts: the same at planned cuts.
 */
export function measure(file, { from = 0, contact = join(dirname(file), "contact.png"), log = console } = {}) {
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
  log.log?.(`measure: ${file}`);
  return r;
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
  ];
  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const from = Number(opt("--from") ?? 0);
  const expected = opt("--expect");
  const file = resolve(args[0] ?? join(HERE, "out", "teaser.mp4"));
  const r = measure(file, { from, log: {} });
  console.log(`measure: ${file}\n${summary(r)}`);
  if (expected !== undefined && r.frames !== Number(expected)) {
    console.error(`measure: expected ${expected} frames, got ${r.frames}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
