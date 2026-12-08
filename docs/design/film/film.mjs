// Render the bench teaser end to end: capture -> compose -> measure (`npm run film`).
//   node docs/design/film/film.mjs [--size 1920x1080|960x540] [--from N] [--to N] [--endline "..."] [--out DIR] [--url URL]
// Writes <out>/teaser.mp4 and teaser-web.mp4 (CRF 22) at 1920x1080, or <out>/teaser-960x540.mp4 for a preview, plus
// <out>/contact.png. <out> defaults to docs/design/film/out (gitignored). Starts `next dev` on :3200 if nothing answers
// there (capture.mjs). Needs ffmpeg with libx264 and ffprobe on PATH.
//
// A full run (--from 0) clears <out>/frames and the old track first, so no frame from an earlier run can leak in. Before
// the real capture it captures frames 0-10 into a temp dir to warm the dev server: on a cold server the first compile
// landed mid-capture and left one stray frame. Only frames before ENDCARD.from are captured; the end card is drawn.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_OUT, DEFAULT_URL, capture, ensureServer } from "./capture.mjs";
import { compose, parseSize } from "./compose.mjs";
import { measure, summary } from "./measure.mjs";
import { ENDCARD, FRAME, TOTAL } from "./timeline.mjs";

const secs = (t0) => `${((Date.now() - t0) / 1000).toFixed(1)} s`;

export async function film({ size = FRAME, from = 0, to = TOTAL - 1, endLine, outDir = DEFAULT_OUT, url = DEFAULT_URL } = {}) {
  if (!(from >= 0 && to >= from && to < TOTAL)) throw new Error(`film: bad range ${from}-${to} (0-${TOTAL - 1})`);
  const full = size[0] === FRAME[0] && size[1] === FRAME[1];
  const out = join(outDir, full ? "teaser.mp4" : `teaser-${size.join("x")}.mp4`);
  if (from === 0) for (const f of ["frames", "track.json", "cam.json"]) rmSync(join(outDir, f), { recursive: true, force: true });

  const last = Math.min(to, ENDCARD.from - 1); // the last frame that needs capturing
  if (from <= last) {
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
  // the master must carry Geist on its end card; a preview may fall back to the system font
  const c = await compose({ inDir: outDir, out, size, from, to, endLine, web: full, strictFonts: full });
  console.log(`film: composed ${c.frames} frames in ${secs(t0)} -> ${c.out}${c.web ? ` and ${c.web}` : ""}`);
  t0 = Date.now();
  const m = measure(c.out, { from, log: {} });
  console.log(`film: measured in ${secs(t0)}\n${summary(m)}`);
  const expected = to - from + 1;
  if (m.frames !== expected) throw new Error(`film: expected ${expected} frames, the video has ${m.frames}`);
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
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
}
