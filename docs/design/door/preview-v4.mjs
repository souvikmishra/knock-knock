// Preview the round 4 door kit in all three views, day and night: node docs/design/door/preview-v4.mjs
// Writes docs/design/door/out/preview-v4.html (gitignored). Open it or screenshot it.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, kitScript } from "./door.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const safe = (v) => v.replace(/<\/(script|body|html)/gi, "<\\/$1");
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Door kit v4</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..600&display=swap">
<style>${k.ISO_CSS}${readFileSync(join(HERE, "door.css"), "utf8")}
body{margin:0;background:#f4f3f0;font:13px Inter,system-ui}.g{display:grid;grid-template-columns:repeat(4,300px);gap:12px;padding:12px}
.c{background:#fff;border-radius:12px;overflow:hidden}.c.n{background:#14151c}.c span{display:block;padding:6px 10px;color:#777}</style></head>
<body><div class="g" id="g"></div><script type="module">${safe(kitScript())}
${safe(readFileSync(join(HERE, "door-kit.js"), "utf8"))}
const T = DK.TEMPLATES, g = document.getElementById("g");
const riya = { ...structuredClone(T.porch), name: "Riya", wall: { style: "brick", color: "terracotta" }, leaf: { style: "panel4", color: "oxblood" } };
const arjun = { ...structuredClone(T.front), name: "Arjun" };
const bright = [["porch", { ...structuredClone(T.front), name: "Meera", roofStyle: "parapet", wall: { style: "plaster", color: "mint" }, leaf: { style: "panel4", color: "coral" } }, { night: false }, "porch parapet day"],
  ["porch", { ...riya, roofStyle: "parapet", leaf: { style: "panel4", color: "emerald" } }, { night: true }, "porch parapet night"],
  ["street", { ...structuredClone(T.bell), name: "Dev", roofStyle: "parapet", wall: { style: "plaster", color: "butter" }, leaf: { style: "glazed", color: "cobalt" } }, { night: false }, "street parapet butter"],
  ["street", { ...structuredClone(T.porch), name: "Zoya", roofStyle: "parapet", wall: { style: "brick", color: "rose" }, leaf: { style: "panel4", color: "teal" } }, { night: true }, "street parapet night"]];
const roofs = ["tiles", "slate", "parapet"].flatMap((r) => [["street", { ...structuredClone(T.front), name: "Meera", roofStyle: r }, { night: false }, "street " + r], ["porch", { ...riya, roofStyle: r }, { night: true }, "porch " + r]]);
const cases = [...bright, ...roofs,
  ["street", riya, { night: true }, "street night"], ["street", { ...structuredClone(T.front), name: "Meera" }, { night: false, letters: 3 }, "street day + letters"],
  ["street", { ...structuredClone(T.bell), name: "Dev" }, { night: true, live: true }, "street night, my knock"], ["street", { ...structuredClone(T.porch), name: "Kabir" }, { night: true, closed: true, backAt: "Back 7 am" }, "street closed"],
  ["porch", riya, { night: true }, "porch night"], ["porch", riya, { night: true, closed: true, backAt: "Back 7 am" }, "porch closed"],
  ["inside", riya, { night: true, visitor: arjun }, "inside night closed"], ["inside", riya, { night: true, visitor: arjun, theta: 1.1 }, "inside night opening"],
  ["inside", riya, { night: true, visitor: arjun, theta: 1.5 }, "inside night open"], ["inside", { ...structuredClone(T.front), name: "Meera" }, { night: false, visitor: arjun, theta: 1.5 }, "inside day open"],
  ["porch", { ...structuredClone(T.bell), name: "Dev" }, { night: false }, "porch day glass"], ["street", { ...structuredClone(T.bell), name: "Sam", prop: "plant" }, { night: false }, "street day plant"],
];
for (const [view, spec, st, label] of cases) {
  const d = document.createElement("div"); d.className = "c" + (st.night ? " n" : ""); g.append(d);
  const f = document.createElement("div"); d.append(f); DK.mount(f, spec, st, view);
  const s = document.createElement("span"); s.textContent = label; d.append(s);
}
</script></body></html>`;
mkdirSync(join(HERE, "out"), { recursive: true });
writeFileSync(join(HERE, "out", "preview-v4.html"), html);
console.log("wrote out/preview-v4.html");
