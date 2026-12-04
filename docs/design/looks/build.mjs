// Builds docs/design/step-2-looks.html from template.html and the door figure.
// node docs/design/looks/build.mjs [--out extra/path.html ...]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, P, WIDTH, HEIGHT, APERTURE, staticLayers, leafSvg, spillSvg, LEAF_OPTS, kitScript } from "../door/door.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const json = (value) => JSON.stringify(value);
const fill = {
  __ISO_CSS__: k.ISO_CSS,
  __DOORS__: "",
  __KIT__: kitScript(),
  __LEAF_FN__: leafSvg.toString(),
  __SPILL_FN__: spillSvg.toString(),
  __P__: json(P),
  __LEAF_OPTS__: json(LEAF_OPTS),
  __STATIC__: json(staticLayers()),
  __APERTURE__: json(APERTURE),
  __W__: String(WIDTH),
  __H__: String(HEIGHT),
};
let html = readFileSync(join(HERE, "template.html"), "utf8");
// Inside <script>, "</script", "</body" and "</html" are escaped as "<\/…" (the same string at runtime; a blanket
// "</" escape would break regex literals like /</g in the kit). Otherwise a
// "</body>" inside the kit's own page template is where a server that injects scripts before "</body>" will
// inject them, which cuts the script in half.
const SCRIPT = new Set(["__KIT__", "__LEAF_FN__", "__SPILL_FN__", "__P__", "__LEAF_OPTS__", "__STATIC__", "__APERTURE__"]);
for (const [key, value] of Object.entries(fill)) html = html.split(key).join(SCRIPT.has(key) ? value.replace(/<\/(script|body|html)/gi, "<\\/$1") : value);
const inScript = html.slice(html.indexOf('<script type="module">'));
if ((inScript.match(/<\/body>/g) ?? []).length !== 1) throw new Error("a literal </body> is still inside the inline script");
const outs = [join(HERE, "..", "step-2-looks.html")];
process.argv.forEach((arg, i) => arg === "--out" && outs.push(process.argv[i + 1]));
for (const out of outs) writeFileSync(out, html);
console.log("wrote", outs.join(", "), `(${Math.round(html.length / 1024)} KB)`);
