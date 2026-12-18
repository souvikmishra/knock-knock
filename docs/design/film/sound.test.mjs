import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { compose } from "./compose.mjs";
import { loudnessOk, measure } from "./measure.mjs";
import { FADE_IN, FADE_OUT, KNOCK_AFTER, TAIL_XFADE, TARGET, bed, cues, loadManifest, mix, mixGraph } from "./sound.mjs";
import { BEATS, CLICK_PRESS, DRAG_HOLD, ENDCARD, FPS, TOTAL } from "./timeline.mjs";

const dir = mkdtempSync(join(tmpdir(), "film-sound-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const DURATION = TOTAL / FPS; // 29 s
const sec = (frame) => frame / FPS;
const manifest = loadManifest();
const all = cues(BEATS, ENDCARD, manifest);
const actions = BEATS.flatMap((b) => b.actions);
const near = (key, t) => all.find((c) => c.key === key && Math.abs(c.at - t) < 0.001);

/** A short synthetic sound, made with ffmpeg so the test never needs the Pixabay files. */
const synth = (name, src, seconds) => {
  const out = join(dir, name);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `${src}:d=${seconds}`, "-ar", "48000", "-ac", "1", out]);
  return out;
};
const probeAudio = (file) => JSON.parse(execFileSync("ffprobe", [
  "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,sample_rate,channels,duration,bit_rate", "-of", "json", file,
], { encoding: "utf8" })).streams[0];
const loudness = (file) => {
  const err = spawnSync("ffmpeg", ["-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const s = err.split("Summary:")[1];
  return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)[1]), TP: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s)[1]) };
};

describe("manifest", () => {
  it("credits every sound and names the licence", () => {
    expect(manifest.length).toBeGreaterThan(5);
    for (const s of manifest) {
      expect(s).toMatchObject({ licence: "Pixabay Content License" });
      for (const k of ["key", "title", "author", "page", "cdn", "file"]) expect(typeof s[k]).toBe("string");
      expect(s.page).toMatch(/^https:\/\/pixabay\.com\//);
      expect(s.cdn).toMatch(/^https:\/\/cdn\.pixabay\.com\/download\/audio\/.+\.mp3$/);
      expect(s.trimOut).toBeGreaterThan(s.trimIn);
      expect(s.hit).toBeLessThan(s.trimOut - s.trimIn);
      expect(Number.isFinite(s.gain)).toBe(true);
    }
    expect(new Set(manifest.map((s) => s.key)).size).toBe(manifest.length);
  });
});

describe("cues", () => {
  it("keeps every cue inside the film", () => {
    expect(all.length).toBeGreaterThan(10);
    for (const c of all) {
      expect(c.t).toBeGreaterThanOrEqual(0);
      expect(c.t + (c.trimOut - c.trimIn)).toBeLessThanOrEqual(DURATION);
    }
  });
  it("lands each sound's hit on its frame", () => {
    for (const c of all) expect(c.t + c.hit).toBeCloseTo(c.at, 9);
  });
  it("puts a click on every click, drag and key action, on the frame capture presses and releases it", () => {
    for (const a of actions) {
      if (a.click) {
        expect(near("click-up", sec(a.at)), `click at ${a.at}`).toBeTruthy(); // the page's click fires on `at`
        expect(near("click-down", sec(a.at - CLICK_PRESS))).toBeTruthy();
      }
      if (a.drag) {
        expect(near("click-down", sec(a.at)), `drag at ${a.at}`).toBeTruthy();
        expect(near("click-up", sec(a.at + a.drag.frames + DRAG_HOLD))).toBeTruthy();
      }
      if (a.key) expect(near("key", sec(a.at)), `key at ${a.at}`).toBeTruthy();
    }
  });
  it("places the timeline's sfx relative to their actions", () => {
    let n = 0;
    for (const a of actions) {
      for (const s of a.sfx ?? []) {
        expect(near(s.sound, sec(a.at + (s.offset ?? 0))), `${s.sound} at ${a.at}+${s.offset ?? 0}`).toBeTruthy();
        n++;
      }
    }
    expect(n).toBeGreaterThan(5);
    for (const key of ["whoosh-long", "swoosh", "rush", "lift", "clink", "snap"]) expect(all.some((c) => c.key === key), key).toBe(true);
  });
  it("knocks three times on the end card, the first rap between frames 705 and 720, in order", () => {
    const knock = all.filter((c) => c.key === "knock" && !c.tail);
    const entry = manifest.find((s) => s.key === "knock");
    expect(knock).toHaveLength(3);
    expect(knock.map((c) => c.rap)).toEqual([0, 1, 2]);
    expect(knock[0].at).toBeCloseTo(sec(ENDCARD.from + KNOCK_AFTER), 9);
    expect(knock[0].at).toBeGreaterThanOrEqual(sec(705));
    expect(knock[0].at).toBeLessThanOrEqual(sec(720));
    for (const [i, c] of knock.entries()) {
      expect(c.at - knock[0].at).toBeCloseTo(entry.raps[i], 9);
      if (i) expect(c.at).toBeGreaterThan(knock[i - 1].at);
      expect(c.t).toBeGreaterThanOrEqual(sec(ENDCARD.from)); // all on the end card, tails included
      expect(c.t + c.trimOut - c.trimIn).toBeLessThanOrEqual(DURATION);
      expect(c.duck).toBe(true);
    }
    // three distinct raps of the recording, evened out, then the take's own accents
    expect(new Set(knock.map((c) => c.trimIn)).size).toBe(3);
    expect(knock.map((c) => c.gain)).toEqual(entry.cuts.map((cut, i) => entry.gain + cut.gain + entry.rapGains[i]));
  });
  it("splices the recording's room tail onto every rap cut short, so each rap rings down to the end of the recording", () => {
    const entry = manifest.find((s) => s.key === "knock");
    for (const raps of [entry.raps, [0, 0.35, 0.7], [0, 0.6, 1.2]]) {
      const list = cues(BEATS, ENDCARD, manifest.map((s) => (s.key === "knock" ? { ...s, raps } : s))).filter((c) => c.key === "knock");
      for (let i = 0; i < raps.length; i++) {
        const parts = list.filter((c) => c.rap === i).sort((a, b) => a.t - b.t);
        const last = parts.at(-1);
        expect(last.trimOut, `rap ${i + 1} of [${raps}]`).toBe(entry.tail.trimOut); // ends on the room's floor
        if (parts.length === 2) {
          const [cut, tail] = parts;
          expect(tail).toMatchObject({ tail: true, hit: 0, fadeIn: TAIL_XFADE, trimIn: entry.tail.trimIn, duck: true });
          expect(tail.t).toBeCloseTo(cut.t + (cut.trimOut - cut.trimIn) - TAIL_XFADE, 9); // over the cut's fade out
          expect(tail.gain).toBeCloseTo(entry.gain + entry.tail.gain + entry.rapGains[i], 9);
        }
      }
    }
  });
  it("plays a sound with raps as one hit per rap, cycling its cuts, and refuses raps that don't rise from 0", () => {
    const s = { key: "k", file: "k.mp3", trimIn: 1, trimOut: 2, hit: 0.01, gain: -3, raps: [0, 0.25, 0.5], cuts: [{ trimIn: 1, trimOut: 1.2, gain: 2 }, { trimIn: 3, trimOut: 3.5 }] };
    const beats = [{ id: "x", from: 0, to: 30, actions: [{ at: 30, sfx: [{ sound: "k" }] }], cam: [] }];
    const out = cues(beats, { from: 60 }, [...manifest, s]).filter((c) => c.key === "k");
    expect(out.map((c) => [c.at, c.trimIn, c.gain])).toEqual([[1, 1, -1], [1.25, 3, -3], [1.5, 1, -1]]);
    const plain = cues(beats, { from: 60 }, [...manifest, { ...s, cuts: undefined, rapGains: [0, -1, -2] }]).filter((c) => c.key === "k");
    expect(plain.map((c) => [c.trimIn, c.gain])).toEqual([[1, -3], [1, -4], [1, -5]]);
    expect(() => cues(beats, { from: 60 }, [...manifest, { ...s, raps: [0.1, 0.3] }])).toThrow(/raps/);
    expect(() => cues(beats, { from: 60 }, [...manifest, { ...s, raps: [0, 0.3, 0.2] }])).toThrow(/raps/);
  });
  it("throws on an sfx naming a sound the manifest doesn't have", () => {
    const beats = [{ id: "x", from: 0, to: 30, actions: [{ at: 5, sfx: [{ sound: "nope" }] }], cam: [] }];
    expect(() => cues(beats, ENDCARD, manifest)).toThrow(/nope/);
  });
});

describe("bed", () => {
  it("fades in over 0.6 s from 0, plays through the end card and fades to silence on the last frame", () => {
    const b = bed(DURATION, manifest);
    expect(bed(undefined, manifest)).toEqual(b); // the film's length by default
    expect(FADE_IN).toBe(0.6);
    expect(FADE_OUT).toBe(2);
    expect(b.t).toBe(0);
    expect(b.fadeIn).toBe(0.6);
    expect(DURATION).toBe(29);
    expect(b.end).toBe(DURATION);
    expect(b.end - b.fadeOut).toBe(27); // full level under the whole knock and well into the end card
    const knock = all.filter((c) => c.key === "knock");
    for (const c of knock) expect(c.t + c.trimOut - c.trimIn).toBeLessThan(b.end - b.fadeOut);
    expect(knock.every((c) => c.duck)).toBe(true); // and ducked under every rap
  });

  it("renders the bed up to its end and to silence on it", { timeout: 60_000 }, () => {
    const pad = synth("bedpad.wav", "anoisesrc=color=pink:amplitude=0.2:sample_rate=48000:seed=3", 4);
    const music = { key: "music", file: pad, t: 0, trimIn: 0, gain: 0, fadeIn: 0.3, fadeOut: 1, end: 3 };
    const { args, graph } = mixGraph({ cues: [], music, duration: 3 });
    const raw = execFileSync("ffmpeg", ["-v", "error", ...args, "-filter_complex", graph, "-map", "[pre]", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 64 << 20 });
    const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    expect(x.length).toBe(3 * 48000);
    const peak = (a, b) => 20 * Math.log10(Math.max(...x.subarray(Math.round(a * 48000), Math.round(b * 48000)).map(Math.abs)) + 1e-9);
    expect(peak(1.5, 2)).toBeGreaterThan(-30); // still playing before the fade
    expect(peak(2.995, 3)).toBeLessThan(-50); // silent on the last frame
  });
});

describe("mix (synthetic cues)", () => {
  const tone = synth("tone.wav", "aevalsrc=0.8*sin(2*PI*880*t):s=48000", 0.3);
  const thump = synth("thump.wav", "aevalsrc=0.8*sin(2*PI*110*t)*exp(-8*t):s=48000", 0.4);
  const pad = synth("pad.wav", "anoisesrc=color=pink:amplitude=0.2:sample_rate=48000:seed=7", 3);
  const cue = (file, t, extra = {}) => ({ key: "x", file, t, at: t, hit: 0, trimIn: 0, trimOut: 0.3, gain: 0, ...extra });
  const set = [cue(tone, 0.2), cue(tone, 0.9, { gain: -6 }), cue(thump, 1.4, { trimOut: 0.4, duck: true })];
  const music = { key: "music", file: pad, t: 0, trimIn: 0, gain: -18, fadeIn: 0.3, fadeOut: 0.3, end: 1.8 };

  it("says ffmpeg couldn't be run when it isn't there, not a TypeError", () => {
    // FFMPEG is read when sound.mjs loads, so a child process imports it with $FFMPEG pointing nowhere
    const script = `import { mix } from ${JSON.stringify(new URL("./sound.mjs", import.meta.url).href)};
      mix(${JSON.stringify({ cues: [cue(tone, 0.2)], music: null, out: join(dir, "none.wav"), duration: 1 })})
        .catch((e) => console.log(e.constructor.name + ": " + e.message));`;
    const p = spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", env: { ...process.env, FFMPEG: "/nonexistent/ffmpeg" } });
    expect(p.stdout).toMatch(/^Error: mix: couldn't run \/nonexistent\/ffmpeg \(ENOENT\); is ffmpeg installed/);
  });

  it("builds one graph: per-cue trim and delay, amix without normalising, the bed ducked under the duck cues", () => {
    const { args, graph } = mixGraph({ cues: set, music, duration: 2 });
    expect(graph).toMatch(/adelay=delays=9600S:all=1/); // 0.2 s, to the sample
    expect(graph).toMatch(/amix=inputs=3:normalize=0/);
    expect(graph).toMatch(/sidechaincompress/);
    expect(graph).toMatch(/afade=t=in:st=0:d=0\.3/);
    expect(graph).toMatch(/afade=t=out:st=1\.5:d=0\.3/);
    expect(args.filter((a) => a === "-i")).toHaveLength(4);
    // without a bed there is nothing to duck, and no dangling key bus
    expect(mixGraph({ cues: set, music: null, duration: 2 }).graph).not.toMatch(/asplit|sidechaincompress|\[key\]/);
  });

  it("writes a 48 kHz stereo wav of exactly the duration at -18 LUFS and under -1 dBTP", { timeout: 60_000 }, async () => {
    const out = join(dir, "mix.wav");
    const r = await mix({ cues: set, music, out, duration: 2 });
    expect(r).toMatchObject({ out, linear: true }); // loudnorm applied a plain gain, not its dynamic mode
    const a = probeAudio(out);
    expect(a).toMatchObject({ sample_rate: "48000", channels: 2 });
    expect(Number(a.duration)).toBeCloseTo(2, 3);
    const { I, TP } = loudness(out);
    expect(TARGET).toEqual({ I: -18, TP: -1 });
    expect(Math.abs(I - TARGET.I)).toBeLessThanOrEqual(1);
    expect(TP).toBeLessThanOrEqual(-1);

    // in sync: the first tone starts at 0.2 s (the limiter and loudnorm add no delay); the bed is quieter before it
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", out, "-af", "highpass=f=600:poles=2,highpass=f=600:poles=2", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 64 << 20 });
    const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const peak = Math.max(...x.subarray(9600, 9600 + 4800).map(Math.abs));
    const onset = x.findIndex((v, i) => i > 4800 && Math.abs(v) > peak / 2);
    expect(Math.abs(onset / 48000 - 0.2)).toBeLessThan(0.003);
  });

  it("keeps a slow knock continuous: a 350 ms take rings on between raps, where the bare cuts fall silent", { timeout: 60_000 }, () => {
    // a stand-in recording: three decaying raps 0.24 s apart, the last ringing on to 2 s, like the real knock
    const rec = synth("knock.wav", "aevalsrc='" + [0.5, 0.74, 0.98].map((o) => `if(gte(t,${o}),0.8*sin(2*PI*180*(t-${o}))*exp(-9*(t-${o})),0)`).join("+") + "':s=48000", 2);
    const knockSound = {
      key: "knock", file: rec, trimIn: 0.97, trimOut: 2, hit: 0.01, gain: 0, duck: true, raps: [0, 0.35, 0.7],
      cuts: [{ trimIn: 0.49, trimOut: 0.735 }, { trimIn: 0.73, trimOut: 0.975 }, { trimIn: 0.97, trimOut: 2 }],
      tail: { trimIn: 0.98 + 0.215, trimOut: 2 },
    };
    const render = (sound) => {
      const list = cues([], { from: 30 }, [...manifest.filter((s) => s.key !== "knock"), sound]); // first rap at 1.2 s
      const { args, graph } = mixGraph({ cues: list, music: null, duration: 3 });
      const raw = execFileSync("ffmpeg", ["-v", "error", ...args, "-filter_complex", graph, "-map", "[pre]", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 64 << 20 });
      const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
      expect(x.length).toBe(3 * 48000);
      // the quietest 10 ms between the first rap and the last, in dB
      let low = 0;
      for (let i = Math.round(1.21 * 48000); i < Math.round(1.89 * 48000); i += 480) {
        let p = 0;
        for (let j = i; j < i + 480; j++) p = Math.max(p, Math.abs(x[j]));
        low = Math.min(low, 20 * Math.log10(p + 1e-9));
      }
      return low;
    };
    expect(render({ ...knockSound, tail: undefined })).toBeLessThan(-120); // the bare cuts leave digital silence
    expect(render(knockSound)).toBeGreaterThan(-50); // with the tail, never quieter than the decay
  });

  it("cuts a cue from the decoded mp3, so a transient just after trimIn survives (an input seek drops it)", { timeout: 60_000 }, () => {
    // a 4 ms click at 1.0 s over low noise, as a 64k mp3: seeking to 0.99 s decodes the click's frame without its bit
    // reservoir and the click comes out near silent
    const mp3 = join(dir, "click.mp3");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "aevalsrc='0.05*(random(0)-0.5)+if(between(t,1.0,1.004),0.9,0)':s=44100:d=2",
      "-c:a", "libmp3lame", "-b:a", "64k", mp3]);
    const c = { key: "x", file: mp3, t: 0.49, at: 0.5, hit: 0.01, trimIn: 0.99, trimOut: 1.09, gain: 0 };
    const { args, graph } = mixGraph({ cues: [c], music: null, duration: 1 });
    expect(args).not.toContain("-ss");
    expect(graph).toMatch(/atrim=start=0\.99:duration=0\.1,asetpts=PTS-STARTPTS/);
    const raw = execFileSync("ffmpeg", ["-v", "error", ...args, "-filter_complex", graph, "-map", "[pre]", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 64 << 20 });
    const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    let peak = 0;
    let at = 0;
    x.forEach((v, i) => { if (Math.abs(v) > peak) { peak = Math.abs(v); at = i; } });
    expect(20 * Math.log10(peak)).toBeGreaterThan(-6); // the click, whole
    expect(Math.abs(at / 48000 - 0.5)).toBeLessThan(0.005); // and on its frame
  });
});

describe("compose and measure with audio", () => {
  it("muxes the film's audio for the composed range as AAC 192k 48 kHz stereo, and measure reports it", { timeout: 120_000 }, async () => {
    // a film-length stand-in for the mix: compose must cut out [705, 734] (1 s) to match the end-card frames. A quiet
    // sine, with a loud 50 ms marker starting on frame 705 (23.5 s), so the slice's offset is checked, not just its length
    const wav = join(dir, "film.wav");
    const mark = sec(ENDCARD.from);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i",
      `aevalsrc='0.1*sin(2*PI*440*t)+if(between(t,${mark},${mark + 0.05}),0.8*sin(2*PI*1000*t),0)':s=48000:d=${DURATION}`, "-ac", "2", wav]);
    const out = join(dir, "card.mp4");
    await compose({ inDir: dir, out, size: [480, 270], from: ENDCARD.from, to: ENDCARD.from + 29, audio: wav, log: { warn() {} } });
    const a = probeAudio(out);
    expect(a).toMatchObject({ codec_name: "aac", sample_rate: "48000", channels: 2 });
    expect(Number(a.duration)).toBeCloseTo(1, 2);
    expect(Number(a.bit_rate)).toBeGreaterThan(100_000);
    // the marker is the slice's first loud sample, at its very start (a wrong -ss would miss it or move it)
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", out, "-map", "0:a:0", "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 64 << 20 });
    const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const first = x.findIndex((v) => Math.abs(v) > 0.4);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first / 48000).toBeLessThan(0.01);

    const m = measure(out, { from: ENDCARD.from, log: {} });
    expect(m.audio).toMatchObject({ codec: "aac", rate: 48000, channels: 2 });
    expect(m.audio.duration).toBeCloseTo(1, 2);
    expect(m.audio.lufs).toBeLessThan(-15);
    expect(m.audio.tp).toBeLessThan(0);
    // the quiet stand-in sine is far under the target, so it reads off target; a mix on target passes
    expect(loudnessOk(m.audio)).toBe(false);
    expect(loudnessOk({ lufs: -18.4, tp: -1.2 })).toBe(true);
    expect(loudnessOk({ lufs: -16, tp: -2 })).toBe(false);
    expect(loudnessOk({ lufs: -18, tp: -0.5 })).toBe(false);
    expect(existsSync(m.waveform)).toBe(true);
  });
});
