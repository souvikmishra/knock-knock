// Builds the looks pages from their templates, the anatomy kit and the door figure.
//   node docs/design/looks/build.mjs [--out extra/path.html ...]   (extra outs get the v13 page)
// v2: docs/design/step-2-looks.html (round 2, three directions; built from template.html + door.mjs)
// v3: docs/design/step-2-looks-v3.html (round 3, built from template-v3.html + door-kit-v3.js)
// v4: docs/design/step-2-looks-v4.html (round 4, built from template-v4.html + door-kit-v4.js + door-v4.css)
// v5: docs/design/step-2-looks-v5.html (round 4.1, built from template-v5.html + door-kit-v5.js + door-v5.css)
// v6, v7: built from door-kit-v7.js + door-v7.css (frozen when round 5.2 changed the kit)
// v8: docs/design/step-2-looks-v8.html (round 5.2, built from template-v8.html + door-kit-v8.js + door-v8.css)
// v9: docs/design/step-2-looks-v9.html (round 5.3, built from template-v9.html + door-kit-v9.js + door-v9.css)
// v10: docs/design/step-2-looks-v10.html (round 5.4, built from template-v10.html + door-kit-v10.js + door-v10.css)
// v11: docs/design/step-2-looks-v11.html (round 5.5, built from template-v11.html + door-kit-v11.js + door-v11.css)
// v12: docs/design/step-2-looks-v12.html (round 5.6, built from template-v12.html + door-kit-v12.js + door-v12.css)
// v13: docs/design/step-2-looks-v13.html (round 5.7, built from template-v13.html + door-kit-v13.js + door-v13.css)
// v14: docs/design/step-2-looks-v14.html (round 6, 3D houses: template-v14.html + door-kit.js + door.css + three/kk3d.js
//      + models/house.glb; three.js comes from a CDN)
// v15: docs/design/step-2-looks-v15.html (round 6.1: the sky from the house you stop on, day and night crossfading; built
//      like v14 from template-v15.html)
// v16: docs/design/step-2-looks-v16.html (round 6.2: one world, one camera: no parallax, street pieces on the pavement at
//      the houses' scale; template-v16.html + the live kit)
// v17: docs/design/step-2-looks-v17.html (round 6.3: one light fixed in the world; layered street scenery in 3D that never
//      hides a house; template-v17.html + the live kit, 3D module and models)
// v18: docs/design/step-2-looks-v18.html (round 6.4: answering a knock in 3D: someone's at your door, seen from your hall,
//      and the door opening for the knocker; template-v18.html + kk3d-v18.js, house-v18.glb, street-v18.glb)
// v19: docs/design/step-2-looks-v19.html (round 6.5: the door view keeps the street around the house, 3D ground, the street
//      sign and building plot in 3D, 3D thumbnails, tile and slate roofs; template-v19.html + kk3d-v19.js, house-v19.glb,
//      street-v19.glb)
// v20: docs/design/step-2-looks-v20.html (round 6.6: fences and benches stay at the door, one legible name sign, notes
//      show the sender's 3D door; template-v20.html + the live module and models)
// v21: docs/design/step-2-looks-v21.html (round 6.7: the knock protocol, decisions 0025-0030; template-v21.html + the
//      live module and models, unchanged from v20)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, P, WIDTH, HEIGHT, APERTURE, staticLayers, leafSvg, spillSvg, LEAF_OPTS, kitScript } from "../door/door.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const json = (value) => JSON.stringify(value);
// Inside <script>, "</script", "</body" and "</html" are escaped as "<\/…" (the same string at runtime; a blanket
// "</" escape would break regex literals like /</g in the kit). Otherwise a "</body>" inside the kit's own page
// template is where a server that injects scripts before "</body>" will inject them, which cuts the script in half.
const safe = (value) => value.replace(/<\/(script|body|html)/gi, "<\\/$1");
function render(template, fill, scriptKeys) {
  let html = readFileSync(join(HERE, template), "utf8");
  for (const [key, value] of Object.entries(fill)) html = html.split(key).join(scriptKeys.includes(key) ? safe(value) : value);
  const inScript = html.slice(html.indexOf('<script type="module">'));
  if ((inScript.match(/<\/body>/g) ?? []).length !== 1) throw new Error(`${template}: a literal </body> is still inside the inline script`);
  return html;
}

const v2 = render(
  "template.html",
  {
    __ISO_CSS__: k.ISO_CSS, __DOORS__: "", __KIT__: kitScript(), __LEAF_FN__: leafSvg.toString(), __SPILL_FN__: spillSvg.toString(),
    __P__: json(P), __LEAF_OPTS__: json(LEAF_OPTS), __STATIC__: json(staticLayers()), __APERTURE__: json(APERTURE), __W__: String(WIDTH), __H__: String(HEIGHT),
  },
  ["__KIT__", "__LEAF_FN__", "__SPILL_FN__", "__P__", "__LEAF_OPTS__", "__STATIC__", "__APERTURE__"],
);
const v3 = render(
  "template-v3.html",
  { __ISO_CSS__: k.ISO_CSS, __KIT__: kitScript(), __DOORKIT__: readFileSync(join(HERE, "..", "door", "door-kit-v3.js"), "utf8") },
  ["__KIT__", "__DOORKIT__"],
);
const door = (f) => readFileSync(join(HERE, "..", "door", f), "utf8");
const v4 = render(
  "template-v4.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v4.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v4.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v5 = render(
  "template-v5.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v5.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v5.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v6 = render(
  "template-v6.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v7.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v7.js") },
  ["__KIT__", "__DOORKIT__"],
);
writeFileSync(join(HERE, "..", "step-2-looks.html"), v2);
writeFileSync(join(HERE, "..", "step-2-looks-v3.html"), v3);
writeFileSync(join(HERE, "..", "step-2-looks-v4.html"), v4);
writeFileSync(join(HERE, "..", "step-2-looks-v5.html"), v5);
const v7 = render(
  "template-v7.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v7.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v7.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v8 = render(
  "template-v8.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v8.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v8.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v9 = render(
  "template-v9.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v9.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v9.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v10 = render(
  "template-v10.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v10.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v10.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v11 = render(
  "template-v11.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v11.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v11.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v12 = render(
  "template-v12.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v12.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v12.js") },
  ["__KIT__", "__DOORKIT__"],
);
const v13 = render(
  "template-v13.html",
  { __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door("door-v13.css"), __KIT__: kitScript(), __DOORKIT__: door("door-kit-v13.js") },
  ["__KIT__", "__DOORKIT__"],
);
writeFileSync(join(HERE, "..", "step-2-looks-v6.html"), v6);
writeFileSync(join(HERE, "..", "step-2-looks-v7.html"), v7);
writeFileSync(join(HERE, "..", "step-2-looks-v8.html"), v8);
writeFileSync(join(HERE, "..", "step-2-looks-v9.html"), v9);
writeFileSync(join(HERE, "..", "step-2-looks-v10.html"), v10);
writeFileSync(join(HERE, "..", "step-2-looks-v11.html"), v11);
// rounds 6 and 6.1 keep the kit as it was (door-kit-v15.js); later rounds use the live kit
const fill3d = (kit = "door-kit.js", css = "door.css", k3 = "kk3d.js", glb = "house.glb", sglb = "street.glb") => ({ __ISO_CSS__: k.ISO_CSS, __DOOR_CSS__: door(css), __KIT__: kitScript(), __DOORKIT__: door(kit),
  __KK3D__: readFileSync(join(HERE, "..", "three", k3), "utf8"), __HOUSE_GLB__: readFileSync(join(HERE, "..", "models", glb)).toString("base64"),
  __STREET_GLB__: readFileSync(join(HERE, "..", "models", sglb)).toString("base64") });
// rounds 6 to 6.3 keep the house model and 3D module they were built with (house-v17.glb, kk3d-v16/v17.js)
const v15 = render("template-v15.html", fill3d("door-kit-v15.js", "door-v15.css", "kk3d-v16.js", "house-v17.glb"), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v16 = render("template-v16.html", fill3d("door-kit.js", "door.css", "kk3d-v16.js", "house-v17.glb"), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v17 = render("template-v17.html", fill3d("door-kit.js", "door.css", "kk3d-v17.js", "house-v17.glb", "street-v18.glb"), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v18 = render("template-v18.html", fill3d("door-kit.js", "door.css", "kk3d-v18.js", "house-v18.glb", "street-v18.glb"), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v19 = render("template-v19.html", fill3d("door-kit.js", "door.css", "kk3d-v19.js", "house-v19.glb", "street-v19.glb"), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v20 = render("template-v20.html", fill3d(), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v21 = render("template-v21.html", fill3d(), ["__KIT__", "__DOORKIT__", "__KK3D__"]);
const v14 = render(
  "template-v14.html",
  fill3d("door-kit-v15.js", "door-v15.css", "kk3d-v16.js", "house-v17.glb"),
  ["__KIT__", "__DOORKIT__", "__KK3D__"],
);
writeFileSync(join(HERE, "..", "step-2-looks-v12.html"), v12);
writeFileSync(join(HERE, "..", "step-2-looks-v13.html"), v13);
writeFileSync(join(HERE, "..", "step-2-looks-v14.html"), v14);
writeFileSync(join(HERE, "..", "step-2-looks-v15.html"), v15);
writeFileSync(join(HERE, "..", "step-2-looks-v16.html"), v16);
writeFileSync(join(HERE, "..", "step-2-looks-v17.html"), v17);
writeFileSync(join(HERE, "..", "step-2-looks-v18.html"), v18);
writeFileSync(join(HERE, "..", "step-2-looks-v19.html"), v19);
writeFileSync(join(HERE, "..", "step-2-looks-v20.html"), v20);
const outs = [join(HERE, "..", "step-2-looks-v21.html")];
process.argv.forEach((arg, i) => arg === "--out" && outs.push(process.argv[i + 1]));
for (const out of outs) writeFileSync(out, v21);
console.log("wrote v2–v20 and", outs.join(", "), `(v21 ${Math.round(v21.length / 1024)} KB)`);
