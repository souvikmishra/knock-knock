// The asset bench: turn, take apart and tweak the real Knock Knock assets (the same kit the mockups draw with).
//   node docs/design/bench/bench.mjs   -> docs/design/asset-bench.html (open it as a file)
// Every picture on the page is DK.scene / DK.furniture from docs/design/door/door-kit.js, drawn by a fixed-scale camera
// at the angle you drag to. Taking a house apart moves its parts through the world (st.explode), so each part keeps its
// exact drawing. Tweaks and notes stay in the browser; "Copy changes" gives one block to paste back into the chat.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, kitScript } from "../door/door.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DOOR = join(HERE, "..", "door");
const safe = (v) => v.replace(/<\/(script|body|html)/gi, "<\\/$1");
const read = (f) => readFileSync(join(DOOR, f), "utf8");
// the Blender house (docs/design/blender/house.py -> docs/design/models/house.glb), embedded so the page opens as a file
const HOUSE_GLB = readFileSync(join(HERE, "..", "models", "house.glb")).toString("base64");
// the street pieces (docs/design/blender/street.py -> docs/design/models/street.glb), round 6.3
const STREET_GLB = readFileSync(join(HERE, "..", "models", "street.glb")).toString("base64");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Knock Knock asset bench</title>
<meta name="description" content="Turn, take apart and tweak the Knock Knock house and street assets.">
<script>/* page theme: apply a saved Light/Dark pick before first paint; no pick follows the system */
try { const t = localStorage.getItem("kk-bench-v1-theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch {}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..600&display=swap">
<script type="importmap">{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/" } }</script>
<style>/* anatomy kit */${k.ISO_CSS}</style>
<style>/* door kit */${read("door.css")}</style>
<style>
:root { --bg: #f4f2ee; --panel: #fbfaf8; --line: #e4e0d9; --text: #1d1a17; --text2: #6f6a63; --text3: #77716a; --accent: #2f5fc4;
  --chip: #efece6; --chip-on: #1d1a17; --chip-on-text: #fbfaf8; --stage: radial-gradient(120% 90% at 50% 40%, #ffffff 0%, #efece6 70%);
  --focus: #2f5fc4; --sel: #2f5fc4; --edge: #88827a; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #111214; --panel: #18191c; --line: #2a2b30; --text: #ecebe8; --text2: #a3a19c;
  --text3: #8f8c87; --accent: #8fb0ff; --chip: #222328; --chip-on: #ecebe8; --chip-on-text: #111214; --stage: radial-gradient(120% 90% at 50% 40%, #23252c 0%, #141518 70%);
  --focus: #8fb0ff; --sel: #8fb0ff; --edge: #767470; color-scheme: dark; } }
:root[data-theme="dark"] { --bg: #111214; --panel: #18191c; --line: #2a2b30; --text: #ecebe8; --text2: #a3a19c; --text3: #8f8c87; --accent: #8fb0ff;
  --chip: #222328; --chip-on: #ecebe8; --chip-on-text: #111214; --stage: radial-gradient(120% 90% at 50% 40%, #23252c 0%, #141518 70%); --focus: #8fb0ff; --sel: #8fb0ff; --edge: #767470; color-scheme: dark; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; height: 100%; }
body { background: var(--bg); color: var(--text); font: 14px/1.4 Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
button, input, select, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.app { display: grid; grid-template-columns: 232px minmax(0, 1fr) 300px; grid-template-rows: 56px minmax(0, 1fr); height: 100vh; }
.top { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid var(--line); background: var(--panel); }
.top h1 { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: -0.01em; white-space: nowrap; }
.top .sub { color: var(--text2); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.top .seg, .top .btn { flex: none; white-space: nowrap; } /* the controls never wrap; the subtitle gives way first */
.top .grow { flex: 1; }
.seg { display: inline-flex; background: var(--chip); border-radius: 999px; padding: 3px; gap: 2px; }
.seg button { border: 0; background: transparent; border-radius: 999px; padding: 5px 12px; color: var(--text2); font-weight: 500; transition: background-color 150ms ease, color 150ms ease; }
.seg button[aria-pressed="true"] { background: var(--panel); color: var(--text); box-shadow: inset 0 0 0 1px var(--edge), 0 1px 2px rgba(0,0,0,.08); } /* the edge, not just the fill, marks the pick (3:1) */
.seg button[aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.btn { border: 1px solid var(--line); background: var(--panel); border-radius: 999px; padding: 7px 14px; font-weight: 500; transition: background-color 150ms ease, transform 100ms ease; }
.btn:hover { background: var(--chip); }
.btn:active { transform: scale(0.97); }
.btn.primary { background: var(--chip-on); color: var(--chip-on-text); border-color: transparent; }
.btn.primary:hover { opacity: .9; }
.side { overflow-y: auto; padding: 16px 12px 24px; background: var(--panel); }
.side.left { border-right: 1px solid var(--line); }
.side.right { border-left: 1px solid var(--line); padding: 20px 18px 24px; }
.side h2 { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--text3); margin: 18px 8px 6px; }
.side h2:first-child { margin-top: 2px; }
.list { display: flex; flex-direction: column; gap: 1px; }
.item { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; border: 0; background: transparent; border-radius: 10px; padding: 6px 8px; color: var(--text); transition: background-color 150ms ease; }
.item:hover { background: var(--chip); }
.item[aria-current="true"] { background: var(--chip); font-weight: 600; }
.item .dot { width: 14px; height: 14px; border-radius: 5px; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
.item .meta { margin-left: auto; color: var(--text3); font-size: 12px; font-weight: 400; }
.item.off { color: var(--text3); }
.item .noted { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); flex: none; }
.stagewrap { position: relative; min-width: 0; min-height: 0; background: var(--stage); overflow: hidden; }
.stage { position: absolute; inset: 0; touch-action: none; cursor: grab; }
.stage.dragging { cursor: grabbing; }
.stage .pic { position: absolute; inset: 0; }
.stage .view { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; }
.stage[data-mode="svg"] #v-gl, .stage[data-mode="gl"] #v-svg { display: none; }
.stage[data-mode="both"] .view { width: 50%; }
.stage[data-mode="both"] #v-gl { left: 50%; border-left: 1px solid var(--line); }
.stage .cap { position: absolute; top: 40px; left: 16px; font-size: 12px; font-weight: 600; color: var(--text2); pointer-events: none; display: none; }
.stage[data-mode="both"] .cap { display: block; }
#v-gl canvas { display: block; width: 100%; height: 100%; }
.glnote { position: absolute; inset: 0; display: grid; place-items: center; color: var(--text2); pointer-events: none; text-align: center; padding: 24px; }
.stage svg.kk-scene, .stage svg.kk-furniture { width: 100%; height: 100%; display: block; overflow: visible; }
.stage [data-part] { cursor: pointer; transition: opacity 150ms ease; }
.stage svg.has-sel [data-part]:not(.sel) { opacity: .18; }
.stage svg.isolate [data-part]:not(.sel) { display: none; }
.stage svg [data-part].hover:not(.sel) { filter: drop-shadow(0 0 1.2px var(--sel)) drop-shadow(0 0 1.2px var(--sel)); }
.stage svg [data-part].sel { filter: drop-shadow(0 0 1.2px var(--sel)) drop-shadow(0 0 1.2px var(--sel)); }
.leaders { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.leaders path { fill: none; stroke: var(--text3); stroke-width: 1; }
.leaders circle { fill: var(--text2); }
.labels { position: absolute; inset: 0; pointer-events: none; }
.tag { position: absolute; pointer-events: auto; border: 1px solid var(--line); background: color-mix(in oklab, var(--panel), transparent 8%); backdrop-filter: blur(8px);
  border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 500; white-space: nowrap; color: var(--text); transform: translateY(-50%); transition: background-color 150ms ease, color 150ms ease; }
.tag:hover, .tag[aria-pressed="true"] { background: var(--chip-on); color: var(--chip-on-text); border-color: transparent; }
.hud { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); width: max-content; display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 999px;
  background: color-mix(in oklab, var(--panel), transparent 10%); backdrop-filter: blur(14px); border: 1px solid var(--line); box-shadow: 0 8px 24px rgba(0,0,0,.08); max-width: calc(100% - 32px); flex-wrap: wrap; justify-content: center; }
.hud .views button { padding: 5px 10px; }
.hud label { display: flex; align-items: center; gap: 8px; padding: 0 6px 0 10px; color: var(--text2); font-weight: 500; }
.hud input[type="range"] { width: 120px; accent-color: var(--text); }
.readout { position: absolute; top: 14px; left: 16px; color: var(--text3); font-size: 12px; font-variant-numeric: tabular-nums; pointer-events: none; }
.hint { position: absolute; top: 14px; right: 16px; color: var(--text3); font-size: 12px; pointer-events: none; text-align: right; }
.insp h3 { font-size: 20px; font-weight: 600; letter-spacing: -0.015em; margin: 0 0 4px; }
.insp .about { color: var(--text2); margin: 0 0 18px; text-wrap: pretty; }
.field { margin: 0 0 16px; }
.field > .name { display: block; font-size: 12px; font-weight: 600; color: var(--text2); margin-bottom: 8px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { border: 0; background: var(--chip); border-radius: 999px; padding: 5px 11px; font-size: 13px; font-weight: 500; color: var(--text); transition: background-color 150ms ease, color 150ms ease; }
.chip[aria-pressed="true"] { background: var(--chip-on); color: var(--chip-on-text); }
.swatches { display: grid; grid-template-columns: repeat(auto-fill, 28px); gap: 8px; }
.sw { width: 28px; height: 28px; border-radius: 50%; border: 0; padding: 0; box-shadow: inset 0 0 0 1px rgba(0,0,0,.14); position: relative; }
.sw[aria-pressed="true"]::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--text); }
.text { width: 100%; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); padding: 8px 10px; }
textarea.text { min-height: 84px; resize: vertical; }
.muted { color: var(--text3); font-size: 12px; }
.empty { color: var(--text2); }
.empty kbd, .hint kbd { font: 500 11px/1 Inter, system-ui; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 5px; padding: 2px 5px; background: var(--panel); color: var(--text2); }
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.sep { height: 1px; background: var(--line); margin: 18px 0; }
.toast { position: fixed; left: 50%; top: 68px; transform: translate(-50%, -8px); opacity: 0; background: var(--chip-on); color: var(--chip-on-text); padding: 8px 14px; border-radius: 999px;
  font-weight: 500; transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1); pointer-events: none; z-index: 9; }
.toast.on { opacity: 1; transform: translate(-50%, 0); }
.copybox { position: fixed; inset: auto 16px 16px auto; width: min(460px, calc(100% - 32px)); background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 14px; box-shadow: 0 16px 40px rgba(0,0,0,.18); z-index: 9; }
.copybox textarea { min-height: 220px; font: 12px/1.5 ui-monospace, Menlo, monospace; }
@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); grid-template-rows: 56px auto 60vh auto; height: auto; }
  .top { overflow-x: auto; } /* the controls scroll inside the bar instead of widening the page */
  .side.left { border-right: 0; border-bottom: 1px solid var(--line); max-height: 40vh; }
  .side.right { border-left: 0; border-top: 1px solid var(--line); }
  .top .sub { display: none; }
}
@media (prefers-reduced-motion: reduce) { .tag, .chip, .btn, .item, .seg button, .toast, .stage [data-part] { transition: none; } }
</style>
</head>
<body>
<div class="app">
  <header class="top">
    <h1>Asset bench</h1><span class="sub">Knock Knock · drag to turn, take it apart, pick a part to tweak it</span>
    <span class="grow"></span>
    <div class="seg" role="group" aria-label="How it's drawn"><button type="button" data-mode="svg">Drawing</button><button type="button" data-mode="gl">3D</button><button type="button" data-mode="both">Both</button></div>
    <div class="seg" role="group" aria-label="Time of day"><button type="button" data-time="day">Day</button><button type="button" data-time="night">Night</button></div>
    <div class="seg" role="group" aria-label="Door state"><button type="button" data-closed="0">Open</button><button type="button" data-closed="1">Closed</button></div>
    <span id="why-mode" hidden></span><span id="why-door" hidden></span>
    <div class="seg" role="group" aria-label="Page theme"><button type="button" data-theme-pick="system">System</button><button type="button" data-theme-pick="light">Light</button><button type="button" data-theme-pick="dark">Dark</button></div>
    <button class="btn" type="button" id="reset-asset">Reset asset</button>
    <button class="btn primary" type="button" id="copy">Copy changes</button>
  </header>
  <nav class="side left" aria-label="Assets and parts">
    <div id="assets"></div>
    <h2 id="parts-h">Parts</h2>
    <div class="list" id="parts" aria-labelledby="parts-h"></div>
  </nav>
  <main class="stagewrap" aria-label="Model">
    <div class="stage" id="stage" tabindex="0" data-mode="svg" aria-label="Model. Drag or use the arrow keys to turn it, plus and minus to zoom, E to take it apart, I to isolate the selected part.">
      <div class="view" id="v-svg"><span class="cap">Drawing (SVG kit)</span><div class="pic"></div></div>
      <div class="view" id="v-gl"><span class="cap">3D (Blender model)</span></div>
    </div>
    <svg class="leaders" id="leaders" aria-hidden="true"></svg>
    <div class="labels" id="labels"></div>
    <div class="readout" id="readout"></div>
    <div class="hint" aria-hidden="true">drag to turn · scroll to zoom · <kbd>E</kbd> apart · <kbd>I</kbd> isolate · double-click to reset</div>
    <div class="hud">
      <div class="seg views" role="group" aria-label="Camera" id="views"></div>
      <label for="explode">Apart <input id="explode" type="range" min="0" max="100" value="0"></label>
      <button class="btn" type="button" id="isolate" aria-pressed="false">Isolate</button>
    </div>
  </main>
  <aside class="side right insp" id="insp" aria-label="Inspector"></aside>
</div>
<div class="toast" id="toast" role="status"></div>
<script>${safe(kitScript())}
${safe(read("door-kit.js"))}
${safe(readFileSync(join(HERE, "..", "three", "kk3d.js"), "utf8"))}
(() => {
const T = DK.TEMPLATES, SW = DK.SW, still = matchMedia("(prefers-reduced-motion: reduce)");
const clone = (o) => JSON.parse(JSON.stringify(o));
const spec = (tpl, over) => Object.assign(clone(T[tpl]), { roofStyle: "parapet" }, over);
// the neighbours on the street (round 5.7 specs and colours), the three templates, the inside of a door, the street pieces
const HOUSES = [
  ["riya", "Riya", spec("porch", { name: "Riya", wall: { style: "brick", color: "terracotta" }, leaf: { style: "panel4", color: "emerald" }, material: "oak", knocker: "none", sign: { style: "board", color: "walnut" } }), { night: true }],
  ["meera", "Meera", spec("front", { name: "Meera", wall: { style: "siding", color: "mint" }, leaf: { style: "panel4", color: "coral" } }), { night: true }],
  ["dev", "Dev", spec("bell", { name: "Dev", wall: { style: "plaster", color: "butter" }, leaf: { style: "glazed", color: "cobalt" }, sign: { style: "painted", color: "ink" } }), { night: true }],
  ["kabir", "Kabir", spec("porch", { name: "Kabir", wall: { style: "siding", color: "charcoal" }, leaf: { style: "plank", color: "sage" }, sign: { style: "plate", color: "brass" } }), { night: true, closed: true, backAt: "Back 7 am" }],
  ["sam", "Sam", spec("front", { name: "Sam", wall: { style: "plaster", color: "sky" }, leaf: { style: "panel4", color: "oxblood" }, frame: { style: "plain", color: "white" }, sign: { style: "painted", color: "sage" } }), { night: false, letters: 3 }],
  ["nisha", "Nisha", spec("porch", { name: "Nisha", wall: { style: "plaster", color: "peach" }, leaf: { style: "panel4", color: "ink" }, sign: { style: "painted", color: "cream" } }), { night: true }],
  ["ishaan", "Ishaan", spec("front", { name: "Ishaan", wall: { style: "siding", color: "cream" }, leaf: { style: "plank", color: "plum" }, sign: { style: "plate", color: "brass" } }), { night: false }],
  ["arjun", "Arjun (you)", spec("front", { name: "Arjun", wall: { style: "siding", color: "peach" }, leaf: { style: "panel4", color: "ink" }, sign: { style: "board", color: "red" } }), { night: true }],
];
const ASSETS = [
  ...HOUSES.map(([id, name, s, st]) => ({ id, name, group: "Houses", kind: "house", spec: s, st })),
  ...["porch", "front", "bell"].map((tpl) => ({ id: "tpl-" + tpl, name: T[tpl].label, group: "Templates", kind: "house", spec: spec(tpl, { name: "" }), st: { night: false } })),
  { id: "inside", name: "Arjun's door, from the hall", group: "Inside", kind: "inside", spec: HOUSES[7][2], st: { night: true, visitor: HOUSES[0][2], theta: 0 } },
  ...[["lamp", "Street lamp"], ["tree", "Tree"], ["bench", "Bench"], ["pillarbox", "Pillar box"], ["bollards", "Bollards"], ["bike", "Bicycle"], ["garden", "Garden gap"],
    ["pilaster", "Pilaster"], ["scaffold", "Plot being built"], ["signpost", "Street sign"]].map(([id, name]) => ({ id, name, group: "Street", kind: "furniture", st: { night: false } })),
  // the 3D street pieces that dress the gaps between houses (round 6.3)
  ...[["tree-round-l", "Big round tree"], ["tree-round-m", "Street tree"], ["tree-round-s", "Small tree"], ["tree-column-l", "Tall columnar tree"],
    ["tree-column-m", "Columnar tree"], ["tree-conifer", "Conifer"], ["shrub", "Shrubs"], ["planter", "Planter"], ["hedge-low", "Low hedge"], ["hedge-tall", "Tall hedge"],
    ["fence-picket", "Picket fence"], ["railing", "Railing"], ["gate", "Gate"], ["lamp", "Lamp (3D)"], ["bench", "Bench (3D)"], ["bike", "Bicycle (3D)"],
    ["bollard", "Bollard"], ["pillarbox", "Pillar box (3D)"]].map(([id, name]) => ({ id: "piece-" + id, piece: id, name, group: "Street in 3D", kind: "piece", st: { night: false } })),
];
const byId = Object.fromEntries(ASSETS.map((a) => [a.id, a]));

// what each part is and which parts of the spec change it
const opts = (...p) => ({ type: "opts", options: p.map((x) => (Array.isArray(x) ? x : [x, x[0].toUpperCase() + x.slice(1)])) });
const sw = (set) => ({ type: "swatch", set });
const ROOF = ["roofStyle", "Roof", opts(["parapet", "Flat (parapet)"], ["tiles", "Clay tiles"], ["slate", "Slate"])];
const WALL = [["wall.style", "Finish", opts("brick", "siding", "plaster")], ["wall.color", "Colour", sw("wall")]];
const PART = {
  plinth: ["Plinth", "The stone apron the house stands on. On the street it sits flush with the pavement.", []],
  hall: ["Hallway", "Seen through the doorway: the hall behind the door and its light.", [["glow", "Light", sw("glow")], ["rug", "Runner", sw("rug")]]],
  threshold: ["Threshold", "The stone sill inside the door frame.", [["porch.color", "Stone", sw("stone")]]],
  door: ["Door", "The leaf, with its knocker, letterbox and handle. It swings into the hall.", [["leaf.style", "Style", opts(["panel4", "Panelled"], ["glazed", "Glazed"], ["plank", "Plank"], ["flush", "Flush"])],
    ["leaf.color", "Colour", sw("door")], ["knocker", "Knocker", opts(["ring", "Ring"], ["none", "None"])], ["handle.style", "Handle", opts("knob", "lever")], ["finish", "Metal", sw("finish")]]],
  hinges: ["Hinges", "On the inner right of the leaf.", [["finish", "Metal", sw("finish")]]],
  walls: ["Front wall", "The facade around the door, with its texture.", WALL],
  "side wall": ["Right wall", "The right side of the house, from the facade back to the back wall.", WALL],
  "left wall": ["Left wall", "The left side of the house.", WALL],
  "back wall": ["Back wall", "The back of the house.", WALL],
  "back parapet": ["Back parapet", "The low wall along the back of the roof deck.", WALL],
  "left parapet": ["Left parapet", "The low wall along the left of the roof deck.", WALL],
  "right parapet": ["Right parapet", "The low wall along the right of the roof deck.", WALL],
  parapet: ["Parapet", "The front of the flat roof, above the cornice.", [ROOF, WALL[1]]],
  cornice: ["Cornice", "The stone band and coping along the roofline.", [ROOF]],
  "roof deck": ["Roof deck", "The flat roof behind the parapet.", [ROOF]],
  chimney: ["Chimney", "The stack with two pots.", [ROOF]],
  skylight: ["Skylight", "Glass on the roof deck; it glows at night.", [ROOF, ["glow", "Light", sw("glow")]]],
  "roof planters": ["Roof planters", "Two planters on the deck.", [ROOF]],
  roof: ["Roof", "A pitched roof of tile or slate courses.", [ROOF, ["roof", "Colour", sw("roof")]]],
  window: ["Window", "Sash window with a window box and curtains.", [["details.window", "Show", opts([true, "On"], [false, "Off"])], ["rug", "Curtains", sw("rug")]]],
  postbox: ["Postbox", "Wall-mounted, right of the door.", [["details.postbox", "Show", opts([true, "On"], [false, "Off"])]]],
  steps: ["Steps", "Up to the door.", [["porch.steps", "Steps", opts([1, "1"], [2, "2"], [3, "3"])], ["porch.color", "Stone", sw("stone")]]],
  mat: ["Mat", "On the top step.", [["mat", "Colour", sw("mat")]]],
  letters: ["Notes on the step", "Notes left while they were out (never a count).", [["@letters", "Notes", opts([0, "None"], [1, "1"], [2, "2"], [3, "3"])]]],
  light: ["Light spill", "Light from the hall on the step when the door opens.", [["glow", "Light", sw("glow")]]],
  architrave: ["Door frame", "The architrave round the door.", [["frame.style", "Style", opts(["classic", "Classic"], ["plain", "Plain"])], ["frame.color", "Colour", sw("frame")]]],
  sign: ["Name sign", "Above the door: their name, never a number.", [["sign.style", "Style", opts(["board", "Board"], ["plate", "Plate"], ["painted", "Painted"])], ["sign.color", "Colour", sw("sign")], ["name", "Name", { type: "text" }]]],
  bell: ["Bell push", "Right of the door frame.", [["bell", "Bell", opts(["round", "On"], ["none", "None"])], ["finish", "Metal", sw("finish")]]],
  lantern: ["Lantern", "Wall light beside the door.", [["lantern", "Style", opts(["hex", "Hexagonal"], ["globe", "Globe"], ["none", "None"])], ["glow", "Light", sw("glow")]]],
  pots: ["Pots", "Plants on the steps.", [["details.pots", "Pots", opts([0, "None"], [1, "1"], [2, "2"])]]],
  prop: ["Doorstep friend", "Something that lives by the door.", [["prop", "What", opts(["cat", "Cat"], ["plant", "Plant"], ["none", "None"])]]],
  outside: ["Outside", "The street, seen through the open door.", []],
  "inside wall": ["Inside wall", "The hall side of the front wall, with the window.", []],
  "hall side": ["Hall side wall", "The hall's side wall.", []],
  "hall floor": ["Hall floor", "Boards and the runner.", [["rug", "Runner", sw("rug")]]],
  "hall furniture": ["Hall furniture", "Coats, a bench, the bits by the door.", []],
};
const label = (p) => PART[p]?.[0] ?? p;

// how far each part moves when the house is taken apart (world units: x right, y toward the street, z up)
const APART = {
  house: { plinth: [0, 0, -40], threshold: [0, 12, -18], steps: [0, 44, -26], mat: [0, 30, -8], letters: [0, 40, 2], prop: [-20, 52, -6], pots: [0, 50, -4],
    door: [0, 54, 0], hinges: [16, 40, 0], architrave: [0, 28, 0], sign: [0, 36, 18], bell: [16, 36, 0], lantern: [26, 40, 6], postbox: [16, 32, -6], window: [-14, 30, 0],
    "side wall": [46, 0, 0], "left wall": [-46, 0, 0], "back wall": [0, -52, 0], "back parapet": [0, -44, 60], "left parapet": [-36, 0, 58], "right parapet": [36, 0, 58], "roof deck": [0, 0, 40], chimney: [0, -10, 104], skylight: [0, 0, 76], "roof planters": [0, 0, 62],
    parapet: [0, 10, 30], cornice: [0, 18, 16], roof: [0, 0, 50] },
  inside: { door: [0, -56, 0], hinges: [-14, -44, 0], "hall floor": [0, 0, -34], "hall furniture": [0, -38, 0], threshold: [0, 0, -18], "hall side": [-40, 0, 0] },
};
const VIEWS = {
  house: [["Street", 90, 7], ["Door view", 62, 22], ["Three-quarter", 45, 30], ["Right", 0, 12], ["Left", 180, 12], ["Back", 270, 22], ["Top", 90, 88]],
  inside: [["From the hall", 242, 16], ["Low", 250, 4], ["High", 230, 42], ["Street side", 62, 22]],
  furniture: [["Street", 90, 7], ["Three-quarter", 45, 30], ["Back", 270, 22], ["Top", 90, 88]],
  piece: [["Street", 90, 7], ["Three-quarter", 45, 30], ["Back", 270, 22], ["Top", 90, 88]],
};
// turn all the way round; look from level with the ground up to straight down
const wrap360 = (a) => ((a % 360) + 360) % 360;
const FOCUS = { house: [28, -16, 74], inside: [28, -30, 58], furniture: [22, 22, 48], piece: [0, 0, 48] };

// ---- saved tweaks and notes (only in this browser; Copy changes takes them back) ----
const KEY = "kk-bench-v1";
let saved = { specs: {}, st: {}, notes: {} };
try { saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

// ---- state ----
let apartAnim = 0, asset = null, aspec = null, ast = null, sel = null, hover = null, isolate = false;
let az = 62, el = 22, zoom = 1, apart = 0;
const $ = (id) => document.getElementById(id);
const stage = $("stage"), labels = $("labels"), leaders = $("leaders");
const getp = (o, path) => path.split(".").reduce((v, k) => v?.[k], o);
const setp = (o, path, val) => { const ks = path.split("."), last = ks.pop(); ks.reduce((v, k) => (v[k] ??= {}), o)[last] = val; };

function open(id) {
  asset = byId[id] ?? ASSETS[0];
  aspec = asset.spec ? clone(saved.specs[asset.id] ?? asset.spec) : null;
  ast = { ...clone(asset.st), ...(saved.st[asset.id] ?? {}) };
  sel = null; hover = null; isolate = false; $("isolate").setAttribute("aria-pressed", "false");
  cancelAnimationFrame(apartAnim); apart = 0; $("explode").value = 0; $("explode").parentElement.hidden = !parted(); $("isolate").hidden = !parted(); // street pieces aren't split into parts yet
  const v = VIEWS[asset.kind][0]; az = v[1]; el = v[2]; zoom = 1;
  try { localStorage.setItem(KEY + "-open", id); } catch {}
  drawAssets(); drawViews(); syncTop(); draw(); drawParts(); drawInspector();
}

// ---- drawing: the SVG kit, the Blender model in WebGL, or both side by side at the same camera ----
let svg = null, raf = 0, mode = "gl";
try { mode = localStorage.getItem(KEY + "-mode") || mode; } catch {}
const parted = () => asset.kind === "house" || asset.kind === "inside"; // street pieces aren't split into parts
const has3d = () => asset.kind === "house" || asset.kind === "piece"; // the house and the 3D street pieces are built in Blender
const shownMode = () => (asset.kind === "piece" ? "gl" : has3d() ? mode : "svg"); // street pieces have no drawing
const request = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
const vSvg = $("v-svg"), vGl = $("v-gl"), pic = vSvg.querySelector(".pic");
function camFor(w, h) {
  const f = FOCUS[asset.kind], focus = asset.kind === "house" ? [f[0], f[1], f[2] + 18 * apart] : f;
  // taking it apart needs more room: pull back and look a little higher up
  return { az: Math.round(az * 2) / 2, el: Math.round(el * 2) / 2, scale: (Math.min(w, h) / 330) * zoom * (1 - 0.36 * apart), size: [w, h], focus };
}
// a choice this asset can't show stays focusable and says why: on hover (title), to screen readers (aria-describedby) and,
// when pressed, in the toast (role="status")
function unavailable(b, whyId, reason) {
  b.setAttribute("aria-disabled", String(!!reason)); b.title = reason;
  if (reason) { $(whyId).textContent = reason; b.setAttribute("aria-describedby", whyId); } else b.removeAttribute("aria-describedby");
}
const isUnavailable = (b) => b.getAttribute("aria-disabled") === "true" && (toast(b.title), true);
function modeWhy(m) {
  if (asset.kind === "piece") return m === "gl" ? "" : "Street pieces have no drawing yet, only the 3D model";
  return has3d() || m === "svg" ? "" : "No 3D model for this yet: only the houses and street pieces have one";
}
function draw() {
  const m = shownMode(); stage.dataset.mode = m;
  document.querySelectorAll("button[data-mode]").forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); unavailable(b, "why-mode", modeWhy(b.dataset.mode)); });
  if (m !== "gl") drawSvg(); else svg = null;
  if (m !== "svg") GL.draw(); else GL.hide();
  $("readout").textContent = \`\${Math.round(wrap360(az)) % 360}° round · \${Math.round(el)}° up · \${zoom.toFixed(1)}×\` + (apart > 0 ? \` · apart \${Math.round(apart * 100)}%\` : "") + (has3d() ? "" : " · 3D: houses only so far");
  drawLabels(m === "svg" ? svgItems() : m === "gl" ? GL.items() : []);
}
function drawSvg() {
  const r = vSvg.getBoundingClientRect(), w = Math.max(200, Math.round(r.width)), h = Math.max(200, Math.round(r.height)), over = camFor(w, h);
  if (asset.kind === "furniture") pic.innerHTML = DK.furniture(asset.id, { night: ast.night, label: "Knock Lane" }, { ...over, labelled: true });
  else {
    const offs = APART[asset.kind], explode = {};
    if (apart > 0) for (const [p, o] of Object.entries(offs)) explode[p] = o.map((v) => v * apart);
    pic.innerHTML = DK.scene(aspec, { ...ast, explode: apart > 0 ? explode : undefined }, asset.kind === "inside" ? "inside" : "porch", "bench", over);
  }
  svg = pic.firstElementChild;
  svg.classList.toggle("has-sel", !!sel); svg.classList.toggle("isolate", isolate && !!sel);
  svg.querySelectorAll("[data-part]").forEach((g) => { g.classList.toggle("sel", g.dataset.part === sel); g.classList.toggle("hover", g.dataset.part === hover); });
  if (isolate && sel) fitTo(sel);
}
// isolate: frame the selected part
function fitTo(name) {
  const g = svg.querySelector(\`[data-part="\${CSS.escape(name)}"]\`); if (!g) return;
  const b = g.getBBox(); if (!b.width) return;
  const r = vSvg.getBoundingClientRect(), pad = Math.max(b.width, b.height) * 0.35 + 12;
  const s = Math.max((b.width + pad * 2) / r.width, (b.height + pad * 2) / r.height), vw = r.width * s, vh = r.height * s;
  svg.setAttribute("viewBox", \`\${b.x + b.width / 2 - vw / 2} \${b.y + b.height / 2 - vh / 2} \${vw} \${vh}\`);
}
function svgItems() {
  if (!svg) return [];
  const sr = stage.getBoundingClientRect(), out = [];
  for (const g of svg.querySelectorAll("[data-part]")) {
    const name = g.dataset.part; if (!PART[name] || !g.firstElementChild) continue;
    const b = g.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
    out.push({ name, x: b.left - sr.left + b.width / 2, y: b.top - sr.top + b.height / 2 });
  }
  return out;
}
// labels with leader lines when the house is apart
function drawLabels(items) {
  labels.textContent = ""; leaders.innerHTML = "";
  if (apart < 0.55 || isolate || !parted() || !items.length) return;
  const sr = stage.getBoundingClientRect(), cx = sr.width / 2;
  items.forEach((i) => (i.side = i.x < cx ? "l" : "r"));
  const placed = [];
  for (const side of ["l", "r"]) {
    const col = items.filter((i) => i.side === side).sort((a, b) => a.y - b.y);
    let last = -Infinity;
    // clear of the readout at the top and the camera controls at the bottom
    for (const i of col) { i.ly = Math.max(i.y, last + 26, 104); last = i.ly; }
    const over = last - (sr.height - 128); if (over > 0) col.forEach((i) => (i.ly = Math.max(104, i.ly - over)));
    placed.push(...col);
  }
  const frag = document.createDocumentFragment(); let paths = "";
  for (const i of placed) {
    const b = document.createElement("button"); b.type = "button"; b.className = "tag"; b.textContent = label(i.name); b.dataset.part = i.name;
    b.setAttribute("aria-pressed", String(i.name === sel)); frag.append(b);
    b.style.top = i.ly + "px";
    if (i.side === "l") b.style.left = "20px"; else b.style.right = "20px";
    i.el = b;
  }
  labels.append(frag);
  for (const i of placed) {
    const w = i.el.offsetWidth, lx = i.side === "l" ? 20 + w : sr.width - 20 - w;
    const kx = i.side === "l" ? lx + 18 : lx - 18;
    paths += \`<path d="M\${lx.toFixed(1)} \${i.ly.toFixed(1)}H\${kx.toFixed(1)}L\${i.x.toFixed(1)} \${i.y.toFixed(1)}"/><circle cx="\${i.x.toFixed(1)}" cy="\${i.y.toFixed(1)}" r="2"/>\`;
  }
  leaders.innerHTML = paths;
}

// ---- the Blender house in WebGL (three.js), through the shared KK3D module (docs/design/three/kk3d.js) ----
const GL = (() => {
  let view = null, house = null, piece = null, ready = null, failed = false, note = null;
  async function init() {
    const THREE = await import("three"), { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    await KK3D.init(THREE, GLTFLoader, "${HOUSE_GLB}", SW);
    await KK3D.initStreet(GLTFLoader, "${STREET_GLB}");
    const canvas = document.createElement("canvas"); vGl.append(canvas);
    view = KK3D.makeView(canvas); house = view.add(KK3D.makeHouse());
  }
  function draw() {
    if (failed) return;
    if (!ready) { ready = init().then(() => request()).catch((e) => { failed = true; showNote("The 3D view needs the internet the first time (it loads three.js). " + e.message); }); return; }
    if (!view) return;
    vGl.style.visibility = "";
    const r = vGl.getBoundingClientRect(), w = Math.max(200, Math.round(r.width)), h = Math.max(200, Math.round(r.height)), cam = camFor(w, h);
    // a street piece instead of the house
    if (asset.kind === "piece") {
      if (piece?.kind !== asset.piece) { if (piece) view.remove(piece); piece = view.add(KK3D.makePiece(asset.piece).update({ night: ast.night })); }
      piece.update({ night: ast.night }); house.root.visible = false; piece.root.visible = true;
      const b = piece.bounds(), c = b.getCenter(b.min.clone()), s = b.getSize(b.min.clone());
      view.place({ az: cam.az, el: cam.el, k: (Math.min(w, h) * 0.55 * zoom) / Math.max(40, s.length()), w, h, focus: [c.x, c.z, c.y] }); view.render(); return;
    }
    if (piece) piece.root.visible = false; house.root.visible = true;
    house.update(aspec, ast).set({ explode: apart, sel, hover, isolate, accent: getComputedStyle(document.documentElement).getPropertyValue("--sel").trim() || "#2f5fc4" });
    let focus = cam.focus, k = cam.scale * Math.sqrt(1.6);
    if (isolate && sel) {
      const b = house.bounds(sel);
      if (!b.isEmpty()) { const c = b.getCenter(b.min.clone()); focus = [c.x, c.z, c.y]; k = (Math.min(w, h) * 0.6) / Math.max(1, b.getSize(b.min.clone()).length()); }
    }
    view.place({ az: cam.az, el: cam.el, k, w, h, focus });
    view.render();
  }
  function showNote(msg) { if (!note) { note = document.createElement("div"); note.className = "glnote"; vGl.append(note); } note.textContent = msg; }
  function hide() { vGl.style.visibility = "hidden"; }
  // where each part is on screen, for labels
  function items() {
    if (!view || !parted()) return [];
    const sr = stage.getBoundingClientRect(), vr = vGl.getBoundingClientRect();
    return house.centres(view).filter((c) => PART[c.part]).map((c) => ({ name: c.part, x: vr.left - sr.left + c.x, y: vr.top - sr.top + c.y }));
  }
  function pick(clientX, clientY) { if (!view) return null; const r = vGl.getBoundingClientRect(); return view.pick(clientX - r.left, clientY - r.top)?.part ?? null; }
  const visibleParts = () => (asset.kind === "piece" ? new Set() : house?.parts() ?? null);
  return { draw, hide, items, pick, visibleParts };
})();

// ---- lists ----
function drawAssets() {
  const groups = [...new Set(ASSETS.map((a) => a.group))];
  $("assets").innerHTML = groups.map((g) => \`<h2>\${g}</h2><div class="list">\${ASSETS.filter((a) => a.group === g).map((a) => {
    const s = saved.specs[a.id] ?? a.spec, colour = s ? (SW.wall[s.wall.color] ?? "#ccc") : "transparent", door = s ? (SW.door[s.leaf.color] ?? "#888") : "transparent";
    const changed = saved.specs[a.id] || Object.keys(saved.notes[a.id] ?? {}).length;
    return \`<button class="item" type="button" data-asset="\${a.id}" aria-current="\${a === asset}">\${s ? \`<span class="dot" style="background:linear-gradient(90deg,\${colour} 55%,\${door} 55%)"></span>\` : ""}\${a.name}\${changed ? '<span class="meta">edited</span>' : ""}</button>\`;
  }).join("")}</div>\`).join("");
}
function partsHere() {
  if (!parted()) return [];
  if (asset.kind === "inside") return DK.INSIDE_PARTS.filter((p) => PART[p]);
  const flat = (aspec.roofStyle ?? "tiles") === "parapet";
  return DK.OUTSIDE_PARTS.filter((p) => PART[p] && (flat ? p !== "roof" : !["side wall", "left wall", "back wall", "roof deck", "back parapet", "left parapet", "right parapet", "skylight", "roof planters", "parapet", "cornice"].includes(p)));
}
function drawParts() {
  const list = partsHere(), shown = svg ? new Set([...svg.querySelectorAll("[data-part]")].filter((g) => g.firstElementChild).map((g) => g.dataset.part)) : GL.visibleParts() ?? new Set(list);
  $("parts-h").hidden = !list.length;
  $("parts").innerHTML = list.map((p) => \`<button class="item\${shown.has(p) ? "" : " off"}" type="button" data-part="\${p}" aria-current="\${p === sel}">\${label(p)}\${saved.notes[asset.id]?.[p] ? '<span class="noted" aria-hidden="true"></span><span class="vh"> (has a note)</span>' : ""}\${shown.has(p) ? "" : '<span class="meta">off</span>'}</button>\`).join("");
}
function drawViews() {
  $("views").innerHTML = VIEWS[asset.kind].map(([n, a, e]) => \`<button type="button" data-az="\${a}" data-el="\${e}">\${n}</button>\`).join("");
  syncViews();
}
const syncViews = () => $("views").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.az === Math.round(wrap360(az)) % 360 && +b.dataset.el === Math.round(el))));
function syncTop() {
  document.querySelectorAll("[data-time]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.time === "night") === !!ast.night)));
  document.querySelectorAll("[data-closed]").forEach((b) => { b.setAttribute("aria-pressed", String((b.dataset.closed === "1") === !!ast.closed)); unavailable(b, "why-door", asset.kind === "house" ? "" : "Open and closed are for the houses only"); });
}

// ---- inspector ----
function drawInspector() {
  const el2 = $("insp");
  if (asset.kind === "furniture" || asset.kind === "piece") {
    el2.innerHTML = \`<h3>\${asset.name}</h3><p class="about">A street piece. Its parts and colours aren't adjustable yet; leave a note and I'll change it.</p>\${noteField("whole")}\`;
    return wireInspector();
  }
  if (!sel) {
    el2.innerHTML = \`<h3>\${asset.name}</h3><p class="about">Pick a part on the model or in the list to see and change it.</p>
      <p class="empty">Try <kbd>E</kbd> to take it apart, then click a label. <kbd>I</kbd> isolates the selected part.</p>
      \${asset.kind === "house" ? \`<div class="sep"></div><div class="field"><span class="name">Whole house</span></div>\${fields([ROOF, ...WALL, ["leaf.color", "Door colour", sw("door")]])}\` : ""}
      <div class="sep"></div>\${noteField("whole")}\`;
    return wireInspector();
  }
  const [name, about, ctl] = PART[sel] ?? [sel, "", []];
  el2.innerHTML = \`<h3>\${name}</h3><p class="about">\${about}</p>\${fields(ctl)}<div class="sep"></div>\${noteField(sel)}
    <button class="btn" type="button" data-clear-sel>Done</button>\`;
  wireInspector();
}
function valueOf(path) { return path.startsWith("@") ? ast[path.slice(1)] ?? 0 : getp(aspec, path); }
function fields(ctl) {
  return ctl.map(([path, name, c], i) => {
    const v = valueOf(path), id = "f" + i;
    if (c.type === "swatch") return \`<div class="field" role="group" aria-label="\${name}"><span class="name">\${name}</span><div class="swatches">\${Object.entries(SW[c.set]).map(([k2, hex]) =>
      \`<button class="sw" type="button" data-path="\${path}" data-val='\${JSON.stringify(k2)}' style="background:\${hex}" aria-label="\${k2}" title="\${k2}" aria-pressed="\${v === k2}"></button>\`).join("")}</div></div>\`;
    if (c.type === "text") return \`<div class="field"><label class="name" for="\${id}">\${name}</label><input class="text" id="\${id}" data-path="\${path}" value="\${String(v ?? "").replace(/"/g, "&quot;")}" maxlength="10" autocomplete="off" spellcheck="false"></div>\`;
    return \`<div class="field" role="group" aria-label="\${name}"><span class="name">\${name}</span><div class="chips">\${c.options.map(([val, lab]) =>
      \`<button class="chip" type="button" data-path="\${path}" data-val='\${JSON.stringify(val)}' aria-pressed="\${(v ?? (val === false ? false : undefined)) === val}">\${lab}</button>\`).join("")}</div></div>\`;
  }).join("");
}
function noteField(part) {
  const v = saved.notes[asset.id]?.[part] ?? "";
  return \`<div class="field"><label class="name" for="note">Note\${part === "whole" ? " on the whole " + (asset.kind === "furniture" ? "piece" : "asset") : ""}</label>
    <textarea class="text" id="note" data-note="\${part}" placeholder="What should change? e.g. chimney too tall, cat reads as a blob">\${v.replace(/</g, "&lt;")}</textarea>
    <span class="muted">Saved as you type. Copy changes takes every note.</span></div>\`;
}
function wireInspector() {
  const el2 = $("insp");
  el2.querySelectorAll("[data-path][data-val]").forEach((b) => b.addEventListener("click", () => change(b.dataset.path, JSON.parse(b.dataset.val))));
  el2.querySelectorAll("input[data-path]").forEach((i) => i.addEventListener("input", () => change(i.dataset.path, i.value, false)));
  el2.querySelector("[data-note]")?.addEventListener("input", (e) => {
    const part = e.target.dataset.note, v = e.target.value.trim();
    saved.notes[asset.id] ??= {}; if (v) saved.notes[asset.id][part] = e.target.value; else delete saved.notes[asset.id][part];
    if (!Object.keys(saved.notes[asset.id]).length) delete saved.notes[asset.id];
    save(); drawParts(); drawAssets();
  });
  el2.querySelector("[data-clear-sel]")?.addEventListener("click", () => select(null));
}
function change(path, val, redrawInspector = true) {
  if (path.startsWith("@")) { ast[path.slice(1)] = val; saved.st[asset.id] = { ...(saved.st[asset.id] ?? {}), [path.slice(1)]: val }; }
  else { setp(aspec, path, val); saved.specs[asset.id] = aspec; }
  save(); draw(); drawParts(); drawAssets(); if (redrawInspector) drawInspector();
}
function select(p) {
  sel = p && sel === p && !isolate ? sel : p;
  if (!sel) { isolate = false; $("isolate").setAttribute("aria-pressed", "false"); }
  draw(); drawParts(); drawInspector();
}

// ---- taking it apart ----
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function setApart(target) {
  cancelAnimationFrame(apartAnim);
  // from straight on, parts that move toward you can't be seen apart: turn to a three-quarter view as it comes apart
  const turn = target > 0 && asset.kind === "house" && el < 15 && Math.abs(az - 90) < 25;
  const a0 = apart, z0 = az, e0 = el, z1 = turn ? 40 : az, e1 = turn ? 28 : el;
  if (still.matches) { apart = target; az = z1; el = e1; $("explode").value = target * 100; syncViews(); return draw(); }
  const t0 = performance.now(), ms = 300 + Math.abs(target - a0) * 200 + (turn ? 150 : 0);
  const tick = (now) => { const k2 = Math.max(0, Math.min(1, (now - t0) / ms)), e = ease(k2); apart = a0 + (target - a0) * e; az = z0 + (z1 - z0) * e; el = e0 + (e1 - e0) * e;
    $("explode").value = apart * 100; draw(); if (k2 < 1) apartAnim = requestAnimationFrame(tick); else syncViews(); };
  apartAnim = requestAnimationFrame(tick);
}

// ---- input ----
let drag = null;
const partAt = (e) => e.target.closest?.("[data-part]")?.dataset.part ?? (vGl.contains(e.target) ? GL.pick(e.clientX, e.clientY) : null);
const setHover = (p) => { if (p === hover) return; hover = p; svg?.querySelectorAll("[data-part]").forEach((g) => g.classList.toggle("hover", g.dataset.part === hover)); if (shownMode() !== "svg") request(); };
stage.addEventListener("pointerdown", (e) => { stage.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, az, el, moved: 0, part: partAt(e) }; });
stage.addEventListener("pointermove", (e) => {
  if (!drag) { if (parted()) setHover(partAt(e)); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  if (drag.moved < 4) return;
  stage.classList.add("dragging");
  az = wrap360(drag.az - dx * 0.35); el = Math.max(0, Math.min(89, drag.el + dy * 0.3)); syncViews(); request();
});
const up = () => { if (!drag) return; const d = drag; drag = null; stage.classList.remove("dragging"); if (d.moved < 4 && parted()) select(d.part ?? null); };
stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
stage.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(0.5, Math.min(3.5, zoom * Math.exp(-e.deltaY * 0.0015))); request(); }, { passive: false });
stage.addEventListener("dblclick", () => { const v = VIEWS[asset.kind][0]; az = v[1]; el = v[2]; zoom = 1; syncViews(); draw(); });
let tabbed = false; // did the last move to a control come from Tab (true) or a click (false)?
document.addEventListener("pointerdown", () => { tabbed = false; }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Tab") tabbed = true; }, true);
const keys = (e) => {
  if (e.target.closest("input, textarea")) return;
  // Tabbed onto a control (not clicked): leave the arrows their usual job, like scrolling the top bar or a list.
  // The model turns from the stage, or after a click, as before. (Not :focus-visible: Chrome turns that on at any keypress.)
  if (e.key.startsWith("Arrow") && tabbed && e.target !== stage && e.target.closest("button, a, select")) return;
  const step = e.shiftKey ? 15 : 5;
  if (e.key === "ArrowLeft") az = wrap360(az + step); else if (e.key === "ArrowRight") az = wrap360(az - step);
  else if (e.key === "ArrowUp") el = Math.min(89, el + step); else if (e.key === "ArrowDown") el = Math.max(0, el - step);
  else if (e.key === "+" || e.key === "=") zoom = Math.min(3.5, zoom * 1.15); else if (e.key === "-") zoom = Math.max(0.5, zoom / 1.15);
  else if (e.key === "e" || e.key === "E") { if (parted()) setApart(apart > 0.5 ? 0 : 1); return; }
  else if (e.key === "i" || e.key === "I") { $("isolate").click(); return; }
  else if (e.key === "Escape") { select(null); return; }
  else return;
  e.preventDefault(); syncViews(); request();
};
document.addEventListener("keydown", keys);
labels.addEventListener("click", (e) => { const b = e.target.closest("[data-part]"); if (b) select(b.dataset.part); });
$("parts").addEventListener("click", (e) => { const b = e.target.closest("[data-part]"); if (b) select(b.dataset.part); });
$("parts").addEventListener("pointerover", (e) => setHover(e.target.closest("[data-part]")?.dataset.part ?? null));
document.querySelectorAll("button[data-mode]").forEach((b) => b.addEventListener("click", () => { if (isUnavailable(b)) return; mode = b.dataset.mode; try { localStorage.setItem(KEY + "-mode", mode); } catch {} draw(); drawParts(); }));
$("assets").addEventListener("click", (e) => { const b = e.target.closest("[data-asset]"); if (b) open(b.dataset.asset); });
$("views").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; az = +b.dataset.az; el = +b.dataset.el; syncViews(); draw(); });
$("explode").addEventListener("input", (e) => { cancelAnimationFrame(apartAnim); apart = e.target.value / 100; request(); });
$("isolate").addEventListener("click", () => {
  if (!sel) { toast("Pick a part first"); return; }
  isolate = !isolate; $("isolate").setAttribute("aria-pressed", String(isolate)); draw();
});
document.querySelectorAll("[data-time]").forEach((b) => b.addEventListener("click", () => { ast.night = b.dataset.time === "night"; saved.st[asset.id] = { ...(saved.st[asset.id] ?? {}), night: ast.night }; save(); syncTop(); draw(); }));
document.querySelectorAll("[data-closed]").forEach((b) => b.addEventListener("click", () => { if (isUnavailable(b)) return; ast.closed = b.dataset.closed === "1"; ast.backAt = ast.closed ? "Back 7 am" : undefined; saved.st[asset.id] = { ...(saved.st[asset.id] ?? {}), closed: ast.closed, backAt: ast.backAt }; save(); syncTop(); draw(); }));
$("reset-asset").addEventListener("click", () => { delete saved.specs[asset.id]; delete saved.st[asset.id]; save(); open(asset.id); toast("Back to how it's drawn on the street"); });
new ResizeObserver(() => request()).observe(stage);
// page theme (the chrome only; Day / Night is the scene). System = no data-theme, so the CSS follows the OS.
// Redraw on every change: the 3D highlight reads --sel when it draws.
const themeBtns = document.querySelectorAll("button[data-theme-pick]");
const syncTheme = () => { const t = document.documentElement.dataset.theme || "system"; themeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themePick === t))); };
themeBtns.forEach((b) => b.addEventListener("click", () => {
  const t = b.dataset.themePick;
  if (t === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { if (t === "system") localStorage.removeItem(KEY + "-theme"); else localStorage.setItem(KEY + "-theme", t); } catch {}
  syncTheme(); draw();
}));
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!document.documentElement.dataset.theme) draw(); });
syncTheme();

// ---- copy changes ----
function diff(a, b, path = "", out = []) {
  for (const k2 of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const p = path ? path + "." + k2 : k2, x = a?.[k2], y = b?.[k2];
    if (x && y && typeof x === "object" && typeof y === "object") diff(x, y, p, out);
    else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(\`  \${p}: \${JSON.stringify(x)} -> \${JSON.stringify(y)}\`);
  }
  return out;
}
function changesText() {
  const lines = ["Asset bench changes (Knock Knock)", ""];
  for (const a of ASSETS) {
    const d = a.spec && saved.specs[a.id] ? diff(a.spec, saved.specs[a.id]) : [];
    const st = saved.st[a.id] ? diff(a.st, { ...a.st, ...saved.st[a.id] }).map((l) => l.replace("  ", "  state.")) : [];
    const notes = Object.entries(saved.notes[a.id] ?? {}).map(([p, n]) => \`  note on \${p === "whole" ? "the whole thing" : label(p)}: \${n.trim().replace(/\\s+/g, " ")}\`);
    if (d.length || st.length || notes.length) lines.push(\`\${a.name} (\${a.id})\`, ...d, ...st, ...notes, "");
  }
  return lines.length > 2 ? lines.join("\\n") : "";
}
$("copy").addEventListener("click", async () => {
  const text = changesText();
  if (!text) { toast("No changes or notes yet"); return; }
  try { await navigator.clipboard.writeText(text); toast("Copied. Paste it into the chat"); }
  catch {
    const box = document.createElement("div"); box.className = "copybox"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "Changes to copy");
    box.innerHTML = '<p class="muted" style="margin:0 0 8px">Copy this and paste it into the chat:</p><textarea class="text" readonly aria-label="Changes and notes"></textarea><p style="margin:10px 0 0;text-align:right"><button class="btn" type="button">Close</button></p>';
    const close = () => { box.remove(); $("copy").focus(); };
    box.querySelector("textarea").value = text; box.querySelector("button").addEventListener("click", close);
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
    document.body.append(box); box.querySelector("textarea").focus(); box.querySelector("textarea").select();
  }
});
let toastT = 0;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }

let first = "riya"; try { first = localStorage.getItem(KEY + "-open") || first; } catch {}
open(byId[first] ? first : "riya");
window.__bench = { open, select, setApart, changesText, get state() { return { asset: asset.id, az, el, zoom, apart, sel, isolate }; }, set view(v) { ({ az, el } = v); syncViews(); draw(); } };
})();
</script>
</body>
</html>`;

writeFileSync(join(HERE, "..", "asset-bench.html"), html);
console.log(`wrote docs/design/asset-bench.html (${Math.round(html.length / 1024)} KB)`);
