import type { DoorKit, Spec } from "./kit-types";

export type Kind = "house" | "inside" | "furniture";
export type Opt = [value: unknown, label: string];
export type Widget = { type: "opts"; options: Opt[] } | { type: "swatch"; set: string } | { type: "text" };
export type Control = [path: string, label: string, widget: Widget];
export interface Asset {
  id: string;
  name: string;
  group: "Houses" | "Templates" | "Inside" | "Street";
  kind: Kind;
  spec?: Spec;
  st: Record<string, unknown>;
}
export type HouseRow = [id: string, name: string, spec: Spec, st: Record<string, unknown>];

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));

// The kit is a plain-JS global that only exists once kit.js has loaded, so the tables that need its
// templates are built by makeAssets(DK) at runtime; everything else below is plain data.
export function makeAssets(DK: DoorKit): { HOUSES: HouseRow[]; ASSETS: Asset[]; byId: Record<string, Asset> } {
  const T = DK.TEMPLATES;
  const spec = (tpl: string, over: Spec): Spec => Object.assign(clone(T[tpl]), { roofStyle: "parapet" }, over);
  // the neighbours on the street (round 5.7 specs and colours), the three templates, the street pieces (every house has an
  // inside too: the bench shows it as the house's Inside side, see insideOf)
  const HOUSES: HouseRow[] = [
    ["riya", "Riya", spec("porch", { name: "Riya", wall: { style: "brick", color: "terracotta" }, leaf: { style: "panel4", color: "emerald" }, material: "oak", knocker: "none", sign: { style: "board", color: "walnut" } }), { night: true }],
    ["meera", "Meera", spec("front", { name: "Meera", wall: { style: "siding", color: "mint" }, leaf: { style: "panel4", color: "coral" } }), { night: true }],
    ["dev", "Dev", spec("bell", { name: "Dev", wall: { style: "plaster", color: "butter" }, leaf: { style: "glazed", color: "cobalt" }, sign: { style: "painted", color: "ink" } }), { night: true }],
    ["kabir", "Kabir", spec("porch", { name: "Kabir", wall: { style: "siding", color: "charcoal" }, leaf: { style: "plank", color: "sage" }, sign: { style: "plate", color: "brass" } }), { night: true, closed: true, backAt: "Back 7 am" }],
    ["sam", "Sam", spec("front", { name: "Sam", wall: { style: "plaster", color: "sky" }, leaf: { style: "panel4", color: "oxblood" }, frame: { style: "plain", color: "white" }, sign: { style: "painted", color: "sage" } }), { night: false, letters: 3 }],
    ["nisha", "Nisha", spec("porch", { name: "Nisha", wall: { style: "plaster", color: "peach" }, leaf: { style: "panel4", color: "ink" }, sign: { style: "painted", color: "cream" } }), { night: true }],
    ["ishaan", "Ishaan", spec("front", { name: "Ishaan", wall: { style: "siding", color: "cream" }, leaf: { style: "plank", color: "plum" }, sign: { style: "plate", color: "brass" } }), { night: false }],
    ["arjun", "Arjun (you)", spec("front", { name: "Arjun", wall: { style: "siding", color: "peach" }, leaf: { style: "panel4", color: "ink" }, sign: { style: "board", color: "red" } }), { night: true }],
  ];
  const furniture: [string, string][] = [["lamp", "Street lamp"], ["tree", "Tree"], ["bench", "Bench"], ["pillarbox", "Pillar box"], ["bollards", "Bollards"], ["bike", "Bicycle"], ["garden", "Garden gap"],
    ["pilaster", "Pilaster"], ["scaffold", "Plot being built"], ["signpost", "Street sign"]];
  const ASSETS: Asset[] = [
    ...HOUSES.map(([id, name, s, st]): Asset => ({ id, name, group: "Houses", kind: "house", spec: s, st })),
    ...["porch", "front", "bell"].map((tpl): Asset => ({ id: "tpl-" + tpl, name: T[tpl].label, group: "Templates", kind: "house", spec: spec(tpl, { name: "" }), st: { night: false } })),
    ...furniture.map(([id, name]): Asset => ({ id, name, group: "Street", kind: "furniture", st: { night: false } })),
  ];
  const byId: Record<string, Asset> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
  return { HOUSES, ASSETS, byId };
}

// what each part is and which parts of the spec change it
const opts = (...p: (string | Opt)[]): Widget => ({ type: "opts", options: p.map((x) => (Array.isArray(x) ? x : ([x, x[0].toUpperCase() + x.slice(1)] as Opt))) });
export const sw = (set: string): Widget => ({ type: "swatch", set });
export const ROOF: Control = ["roofStyle", "Roof", opts(["parapet", "Flat (parapet)"], ["tiles", "Clay tiles"], ["slate", "Slate"])];
export const WALL: Control[] = [["wall.style", "Finish", opts("brick", "siding", "plaster")], ["wall.color", "Colour", sw("wall")]];
export const PART: Record<string, [label: string, about: string, controls: Control[]]> = {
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
export const label = (p: string): string => PART[p]?.[0] ?? p;
/** The door colour, as the inspector's whole-house fields show it. */
export const DOOR_COLOUR: Control = ["leaf.color", "Door colour", sw("door")];

// the spec paths a swatch changes: a change to one blends the colours in 3D
const SWATCH_PATHS = new Set([ROOF, ...WALL, DOOR_COLOUR, ...Object.values(PART).flatMap((p) => p[2])].filter((c) => c[2].type === "swatch").map((c) => c[0]));
export const isSwatchPath = (path: string): boolean => SWATCH_PATHS.has(path);

type Vec3 = [number, number, number];
// how far each part moves when the house is taken apart (world units: x right, y toward the street, z up)
export const APART: Record<"house" | "inside", Record<string, Vec3>> = {
  house: { plinth: [0, 0, -40], threshold: [0, 12, -18], steps: [0, 44, -26], mat: [0, 30, -8], letters: [0, 40, 2], prop: [-20, 52, -6], pots: [0, 50, -4],
    door: [0, 54, 0], hinges: [16, 40, 0], architrave: [0, 28, 0], sign: [0, 36, 18], bell: [16, 36, 0], lantern: [26, 40, 6], postbox: [16, 32, -6], window: [-14, 30, 0],
    "side wall": [46, 0, 0], "left wall": [-46, 0, 0], "back wall": [0, -52, 0], "back parapet": [0, -44, 60], "left parapet": [-36, 0, 58], "right parapet": [36, 0, 58], "roof deck": [0, 0, 40], chimney: [0, -10, 104], skylight: [0, 0, 76], "roof planters": [0, 0, 62],
    parapet: [0, 10, 30], cornice: [0, 18, 16], roof: [0, 0, 50] },
  inside: { door: [0, -56, 0], hinges: [-14, -44, 0], "hall floor": [0, 0, -34], "hall furniture": [0, -38, 0], threshold: [0, 0, -18], "hall side": [-40, 0, 0] },
};
export const VIEWS: Record<Kind, [name: string, az: number, el: number][]> = {
  house: [["Street", 90, 7], ["Door view", 62, 22], ["Three-quarter", 45, 30], ["Right", 0, 12], ["Left", 180, 12], ["Back", 270, 22], ["Top", 90, 88]],
  inside: [["From the hall", 242, 16], ["Low", 250, 4], ["High", 230, 42], ["Street side", 62, 22]],
  furniture: [["Street", 90, 7], ["Three-quarter", 45, 30], ["Back", 270, 22], ["Top", 90, 88]],
};
export const FOCUS: Record<Kind, Vec3> = { house: [28, -26, 74], inside: [28, -36, 58], furniture: [22, 22, 48] };

const FLAT_ONLY = ["side wall", "left wall", "back wall", "roof deck", "back parapet", "left parapet", "right parapet", "skylight", "roof planters", "parapet", "cornice"];
/** The parts the inspector lists for an asset (the kit's part lists are passed in rather than read from a global). */
export function partsHere(asset: Pick<Asset, "kind">, aspec: Spec | null | undefined, DK: Pick<DoorKit, "OUTSIDE_PARTS" | "INSIDE_PARTS">): string[] {
  if (asset.kind === "furniture") return [];
  if (asset.kind === "inside") return DK.INSIDE_PARTS.filter((p) => PART[p]);
  const flat = (aspec?.roofStyle ?? "tiles") === "parapet";
  return DK.OUTSIDE_PARTS.filter((p) => PART[p] && (flat ? p !== "roof" : !FLAT_ONLY.includes(p)));
}

/** A house's inside: the same asset, spec and saved changes, seen from the hall (so colours and details carry over). */
export function insideOf(a: Asset): Asset {
  return a.kind === "house" ? { ...a, kind: "inside", st: { ...a.st, theta: 0 } } : a;
}
