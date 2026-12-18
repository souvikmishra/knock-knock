// Download the teaser's sounds from Pixabay's CDN into this folder (`node docs/design/film/sounds/fetch.mjs [--force]`).
// The mp3s stay out of git (the Pixabay Content License forbids redistributing them as they are), so a fresh checkout
// runs this once before `npm run film`. Each file in manifest.json is fetched from its `cdn` url; files already here are
// kept unless --force. The CDN serves the files without a login; pixabay.com pages themselves block plain clients.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** Fetch every file the manifest names into `dir`. Returns the files written. */
export async function fetchSounds({ dir = HERE, force = false, log = console } = {}) {
  const { sounds } = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const files = new Map(sounds.map((s) => [s.file, s.cdn])); // one download per file, shared by several keys
  const wrote = [];
  for (const [file, cdn] of files) {
    const out = join(dir, file);
    if (existsSync(out) && !force) continue;
    const r = await fetch(cdn, { headers: { "User-Agent": "Mozilla/5.0", Referer: "https://pixabay.com/" } });
    if (!r.ok) throw new Error(`fetch: ${cdn} answered ${r.status} for ${file}`);
    const buf = Buffer.from(await r.arrayBuffer());
    writeFileSync(`${out}.part`, buf);
    renameSync(`${out}.part`, out); // never leave a truncated mp3 under the real name
    log.log(`fetch: ${file} (${(buf.length / 1024).toFixed(0)} KB)`);
    wrote.push(out);
  }
  return wrote;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fetchSounds({ force: process.argv.includes("--force") }).then(
    (w) => console.log(`fetch: ${w.length} file(s) downloaded into ${HERE}`),
    (e) => { console.error(e); process.exit(1); },
  );
}
