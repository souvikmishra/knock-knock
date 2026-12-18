// Tap the end-card knock's timing (`node docs/design/film/sounds/tap.mjs`). Press space three times, as if knocking on
// a door; each take shows its gaps in ms. Enter keeps the take and writes it into manifest.json as the knock's `raps`
// (seconds after the first rap, to the ms); r retries; q or Ctrl-C quits without writing. A take longer than 1.2 s from
// first to last rap, or with a gap under 80 ms, is refused. Then re-render: `npm run film -- --no-capture`.
// Any accepted gap sounds continuous: the recording's raps are only ~0.24 s apart, so sound.mjs splices the recording's
// room tail onto each earlier rap (the manifest's `tail`) and every rap rings down to the room's floor, under the next
// rap if it comes sooner, into quiet if it comes later.
// No dependencies; needs a terminal (stdin in raw mode).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const MANIFEST = join(HERE, "manifest.json");
/** Raps in a knock, the longest knock from first to last rap (s), and the shortest gap between raps (s). */
export const RAPS = 3;
export const MAX_KNOCK = 1.2;
export const MIN_GAP = 0.08;

/** Tap times (ms, any origin) to rap offsets: seconds after the first tap, rounded to the ms. */
export function offsetsFromTaps(times) {
  return times.map((t) => Math.round(t - times[0]) / 1000);
}

/** Why a take can't be kept, or null if it can. */
export function checkTake(offsets) {
  if (offsets.length !== RAPS) return `${offsets.length} taps; a knock here is ${RAPS}`;
  const ms = offsets.map((o) => Math.round(o * 1000)); // whole ms, so 0.08 s is 80 ms, not 79.999...
  const gaps = ms.slice(1).map((o, i) => o - ms[i]);
  if (gaps.some((g) => g < Math.round(MIN_GAP * 1000))) return `a gap under ${MIN_GAP * 1000} ms (a double tap?)`;
  const total = ms[ms.length - 1] - ms[0];
  if (total > Math.round(MAX_KNOCK * 1000)) return `${total} ms from first to last; keep it under ${MAX_KNOCK * 1000} ms`;
  return null;
}

/** The gaps of a take in ms, for display: "215 ms, 190 ms". */
export function describe(offsets) {
  return offsets.slice(1).map((o, i) => `${Math.round((o - offsets[i]) * 1000)} ms`).join(", ");
}

/** Index of the brace that closes the object opening at `open`, skipping strings. */
function closing(text, open) {
  let depth = 0;
  let inString = false;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i;
  }
  throw new Error("tap: unbalanced manifest");
}

/**
 * The manifest text with sound `key`'s `raps` set to `offsets`. Only that array changes (or, if the entry has none,
 * one line is added at its end), so the hand-kept layout of the rest of the file stays as it is.
 */
export function setRaps(text, offsets, key = "knock") {
  const at = text.search(new RegExp(`"key":\\s*"${key}"`));
  if (at < 0) throw new Error(`tap: no "${key}" in the manifest`);
  const open = text.lastIndexOf("{", at);
  const close = closing(text, open);
  const entry = text.slice(open, close + 1);
  const raps = `"raps": [${offsets.join(", ")}]`;
  let next;
  if (/"raps":\s*\[[^\]]*\]/.test(entry)) {
    next = entry.replace(/"raps":\s*\[[^\]]*\]/, raps);
  } else {
    const indent = /\n([ \t]*)\S/.exec(entry)?.[1] ?? "  "; // the indent of the entry's first line
    const body = entry.slice(0, -1).replace(/\s*$/, "");
    next = `${body},\n${indent}${raps}${entry.slice(body.length, -1)}}`;
  }
  const out = text.slice(0, open) + next + text.slice(close + 1);
  const check = JSON.parse(out).sounds.find((s) => s.key === key);
  if (JSON.stringify(check.raps) !== JSON.stringify(offsets)) throw new Error("tap: the manifest didn't take the raps");
  return out;
}

function main() {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    console.error("tap: needs a terminal (it reads single key presses)");
    process.exit(1);
  }
  let taps = [];
  let take = null;
  const prompt = () => stdout.write("\nKnock three times on space, as slow or quick as you like within 1.2 s"
    + " (Enter keeps a take, r retries, q quits).\n");
  const quit = (code, msg) => {
    stdin.setRawMode(false);
    stdin.pause();
    if (msg) console.log(msg);
    process.exit(code);
  };
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  prompt();
  stdin.on("data", (key) => {
    const now = performance.now();
    if (key === "\u0003" || key === "q") quit(0, "tap: quit, manifest unchanged");
    else if (key === "r") {
      taps = [];
      take = null;
      prompt();
    } else if (key === " ") {
      if (taps.length >= RAPS) { taps = []; take = null; } // a fresh take
      taps.push(now);
      stdout.write("knock ");
      if (taps.length === RAPS) {
        take = offsetsFromTaps(taps);
        const why = checkTake(take);
        stdout.write(`\n  gaps ${describe(take)}  ->  raps [${take.join(", ")}]${why ? `  (can't keep: ${why})` : ""}\n`);
        if (why) take = null;
        else stdout.write("  Enter keeps it, r or space tries again.\n");
      }
    } else if ((key === "\r" || key === "\n") && take) {
      writeFileSync(MANIFEST, setRaps(readFileSync(MANIFEST, "utf8"), take));
      quit(0, `tap: wrote raps [${take.join(", ")}] to ${MANIFEST}\n  re-render: npm run film -- --no-capture`);
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
