// Knock Knock door figure, built with the anatomy kit (MIT, ~/.claude/skills/anatomy).
// A front door in its frame on a porch: plinth, two steps, mat, recessed panelled door leaf with knocker,
// letterbox and knob, architrave, lantern, bell push, house number, and a lit hallway behind.
// Static parts are built once here. The door leaf, the knocker and the light spill depend on the open angle,
// so their builder (leafSvg) is a plain function that also runs in the browser with the inlined kit.
import { homedir } from "node:os";
import { join } from "node:path";

export const KIT = process.env.ANATOMY_KIT ?? join(homedir(), ".claude/skills/anatomy");
const k = await import(join(KIT, "kit/iso-kit.mjs"));
const G = await import(join(KIT, "kit/lathe.mjs"));
export const { kitScript } = await import(join(KIT, "scripts/inline-kit.mjs"));

export const WIDTH = 300;
export const HEIGHT = 360;

// World units: x along the wall, y out toward the porch, z up. The wall's front face is y = 0.
export const D = {
  W: 44, // door width
  H: 96, // door height
  T: 14, // wall thickness
  t: 3.4, // leaf thickness
  RECESS: 6, // leaf sits this far behind the wall face
  Z0: 10, // threshold height
  WALL_TOP: 130,
  WALL_L: -26,
  WALL_R: 82,
};
D.HX = D.W;
D.HY = -D.RECESS - D.t; // hinge axis (inner-right corner of the leaf); the door swings in, away behind the right jamb

const P = k.fitProjection(
  [
    ...k.boxCorners({ x: -30, y: -18, w: 116, d: 54 }, -7, 0),
    ...k.boxCorners({ x: D.WALL_L, y: -D.T, w: D.WALL_R - D.WALL_L, d: D.T }, 0, D.WALL_TOP),
  ],
  WIDTH,
  HEIGHT,
  { pad: 8, azimuth: 62, elevation: 22 },
);
export { P };

const at = (p) => k.iso(p, P);
const S = (paths, style = {}) => k.solidSvg(paths, style);
const L = (d, style = {}) => k.lineSvg(d, style);
const poly = (pts) => k.pathOf(pts.map(at), true);
const seg = (a, b) => k.segment(a, b, P);
const slab = (plan, z, h, style, steps = 2, bevel = 0) => S(k.slabOf({ r: 0, ...plan }, z, h, P, steps, bevel), style);

const { W, H, T, Z0 } = D;
const DOOR_TOP = Z0 + H;

// ---------- back layer: ground, sill, hallway ----------
function ground() {
  const PL = { x: -30, y: -18, w: 116, d: 54, r: 3 };
  const out = [`<path class="iso-halo" d="${k.haloOf(PL, -7, 7, P)}"/>`];
  out.push(slab(PL, -7, 7, { tone: "mid" }, 6, 1.2));
  // paving joints on the porch floor, running from the wall/steps out to the plinth edge
  const joints = [];
  for (const x of [-18, -6, 62, 74]) joints.push(k.lineOnTop([x, 0], [x, PL.y + PL.d], 0, P));
  for (const x of [6, 18, 30, 42, 50]) joints.push(k.lineOnTop([x, 26], [x, PL.y + PL.d], 0, P));
  joints.push(k.lineOnTop([PL.x, 30], [PL.x + PL.w, 30], 0, P));
  out.push(L(joints.join(""), { tone: "faint" }));
  return out.join("");
}

function hallway() {
  const out = [];
  out.push(slab({ x: -16, y: -54, w: W + 26, d: 40 }, Z0 - 2, 2, { tone: "mid", crease: "none" }, 1));
  // floorboards
  const boards = [];
  for (let x = -12; x < W + 10; x += 6) boards.push(k.lineOnTop([x, -54], [x, -T], Z0, P));
  out.push(L(boards.join(""), { tone: "faint", className: "kk-in-line" }));
  // back wall with skirting and a framed picture
  out.push(slab({ x: -16, y: -56, w: W + 26, d: 2 }, Z0, DOOR_TOP + 6, { tone: "mid", className: "kk-in-wall" }, 1));
  out.push(slab({ x: -16, y: -54, w: W + 26, d: 1 }, Z0, 4, { tone: "lo", crease: "none" }, 1));
  out.push(slab({ x: 12, y: -54, w: 22, d: 1 }, 58, 28, { tone: "lo" }, 1));
  out.push(slab({ x: 14.5, y: -53, w: 17, d: 0.4 }, 60.5, 23, { tone: "faint", crease: "none", className: "kk-in-art" }, 1));
  // runner rug
  const RUG = { x: 9, y: -48, w: W - 18, d: 30, r: 1 };
  out.push(slab(RUG, Z0, 0.6, { tone: "lo", crease: "none", className: "kk-rug" }, 2));
  out.push(L(k.planOutline(k.insetPlan(RUG, 2), Z0 + 0.6, P, 2), { tone: "faint" }));
  // a console table against the back wall, right side
  const TOP = { x: 30, y: -53, w: 22, d: 8, r: 0.6 };
  for (const [x, y] of [
    [31.5, -51.5],
    [50.5, -51.5],
    [31.5, -46.5],
    [50.5, -46.5],
  ])
    out.push(S(k.cylinder(x, y, 0.8, Z0, 26, P, 10), { tone: "lo", crease: "none" }));
  out.push(slab(TOP, Z0 + 26, 1.6, { tone: "mid" }, 2, 0.4));
  // table lamp: base, stem, shade (the warm source inside)
  out.push(S(k.cylinder(44, -49, 2.6, Z0 + 27.6, 1.2, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(44, -49, 0.5, Z0 + 28.8, 9, P, 8), { tone: "mid", crease: "none" }));
  out.push(S(G.solidOf([[0, 5.5], [7, 3.4]], G.frameAlong([44, -49, Z0 + 36], [0, 0, 1]), P), { tone: "hi", className: "kk-in-lamp" }));
  return out.join("");
}

// The doorway aperture on the wall's front face; the hallway is clipped to it.
export const APERTURE = poly([
  [0, 0, Z0],
  [W, 0, Z0],
  [W, 0, DOOR_TOP],
  [0, 0, DOOR_TOP],
]);

function sill() {
  return slab({ x: 0, y: -T, w: W, d: T }, 0, Z0, { tone: "mid" }, 1);
}

// ---------- the live leaf ----------
// o: { theta: open angle (rad), knock: knocker tilt (rad), W, H, t, Z0, HX, HY }
export function leafSvg(K, P, o) {
  const { W, H, t, Z0, HX, HY } = o;
  const c = Math.cos(o.theta);
  const s = Math.sin(o.theta);
  // u runs from the hinge (right) toward the free edge (left); w from the inner face (0) to the outer face (t)
  const at = (u, w) => [HX - u * c - w * s, HY - u * s + w * c];
  const view = [Math.cos(((P.azimuth ?? 45) * Math.PI) / 180), Math.sin(((P.azimuth ?? 45) * Math.PI) / 180)];
  const outward = [-s, c];
  const outerShows = outward[0] * view[0] + outward[1] * view[1] > 0;
  const P3 = (u, w, z) => [...at(u, w), z];
  const box = (u0, u1, w0, w1) => [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)];
  const S = (ring, z0, z1, style) => K.solidSvg(K.extrude(ring, z0, z1 - z0, P), style);
  const flat = (pts, cls) => `<path class="${cls}" d="${K.pathOf(pts.map((p) => K.iso(p, P)), true)}"/>`;
  const line = (pts, tone, closed = false) =>
    `<path class="iso-line" data-tone="${tone}" d="${K.pathOf(pts.map((p) => K.iso(p, P)), closed)}"/>`;
  const out = [];
  const top = Z0 + H;
  const face = t; // outer face offset
  // leaf body
  out.push(S(box(0, W, 0, t), Z0, top, { tone: "hi", crease: "lo", className: "kk-leaf" }));
  // light leaking under/around a closed door: a lit hairline along the bottom edge on the threshold
  // panels: raised fields with an inner moulding line
  const panels = [
    [5, 19.5, 64, top - 6],
    [24.5, 39, 64, top - 6],
    [5, 19.5, Z0 + 6, 44],
    [24.5, 39, Z0 + 6, 44],
  ];
  if (!outerShows) {
    // the inside face: plain panels and a small knob; the knocker and letterbox are on the far side
    for (const [u0, u1, z0, z1] of panels) {
      out.push(S(box(u0, u1, -0.8, 0), z0, z1, { tone: "hi", crease: "faint", className: "kk-leaf" }));
      out.push(line([P3(u0 + 1.8, -0.8, z0 + 1.8), P3(u1 - 1.8, -0.8, z0 + 1.8), P3(u1 - 1.8, -0.8, z1 - 1.8), P3(u0 + 1.8, -0.8, z1 - 1.8)], "faint", true));
    }
    out.push(S(box(37.2, 40.8, -0.7, 0), 49.4, 53.6, { tone: "mid", className: "kk-metal" }));
    return out.join("");
  }
  for (const [u0, u1, z0, z1] of panels) {
    out.push(S(box(u0, u1, face, face + 0.8), z0, z1, { tone: "hi", crease: "faint", className: "kk-leaf" }));
    const w = face + 0.8;
    out.push(line([P3(u0 + 1.8, w, z0 + 1.8), P3(u1 - 1.8, w, z0 + 1.8), P3(u1 - 1.8, w, z1 - 1.8), P3(u0 + 1.8, w, z1 - 1.8)], "faint", true));
  }
  // letterbox in the lock rail: plate + flap
  out.push(S(box(13, 31, face, face + 0.6), 49, 56, { tone: "mid", className: "kk-metal" }));
  out.push(S(box(14.2, 29.8, face + 0.6, face + 1.1), 50.6, 54.4, { tone: "mid", crease: "none", className: "kk-metal" }));
  // knob: rose + ball, keyhole escutcheon below
  out.push(S(box(37.2, 40.8, face, face + 0.7), 49.4, 53.6, { tone: "mid", className: "kk-metal" }));
  out.push(S(box(37.9, 40.1, face, face + 0.5), 44, 47, { tone: "mid", className: "kk-metal" }));
  out.push(line([P3(39, face + 0.5, 45), P3(39, face + 0.5, 46.2)], "hi"));
  const knob = K.iso(P3(39, face + 3, 51.5), P);
  const kr = 1.7 * K.cameraOf(P).k;
  out.push(
    `<g class="kk-knob kk-metal"><circle class="iso-fill" cx="${knob[0].toFixed(1)}" cy="${knob[1].toFixed(1)}" r="${kr.toFixed(2)}"/>` +
      `<circle class="kk-shine" cx="${(knob[0] - kr * 0.3).toFixed(1)}" cy="${(knob[1] - kr * 0.32).toFixed(1)}" r="${(kr * 0.38).toFixed(2)}"/>` +
      `<circle class="iso-line" data-tone="mid" fill="none" cx="${knob[0].toFixed(1)}" cy="${knob[1].toFixed(1)}" r="${kr.toFixed(2)}"/></g>`,
  );
  // knocker: backplate, pivot boss, striker stud, swinging ring
  const ku = W / 2;
  out.push(S(box(ku - 2.6, ku + 2.6, face, face + 1), 86, 96, { tone: "mid", className: "kk-knocker" }));
  out.push(S(box(ku - 0.9, ku + 0.9, face, face + 2.2), 75.2, 77.2, { tone: "mid", className: "kk-knocker" }));
  out.push(S(box(ku - 1.2, ku + 1.2, face + 1, face + 2.4), 86.2, 88.2, { tone: "mid", className: "kk-knocker" }));
  const phi = o.knock;
  const pivot = P3(ku, face + 1.9, 87.2);
  const e1 = [-c, -s, 0];
  const e2 = [outward[0] * Math.sin(phi), outward[1] * Math.sin(phi), -Math.cos(phi)];
  const r = 4.6;
  const centre = [pivot[0] + e2[0] * r, pivot[1] + e2[1] * r, pivot[2] + e2[2] * r];
  const ringAt = (rad, shift) => {
    const pts = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push(
        K.iso(
          [
            centre[0] + rad * (ca * e1[0] + sa * e2[0]) - shift * outward[0],
            centre[1] + rad * (ca * e1[1] + sa * e2[1]) - shift * outward[1],
            centre[2] + rad * (ca * e1[2] + sa * e2[2]),
          ],
          P,
        ),
      );
    }
    return K.pathOf(pts, true);
  };
  out.push(
    `<g class="kk-knocker kk-ring"><path class="kk-ring-back" fill-rule="evenodd" d="${ringAt(r + 0.95, 0.7)}${ringAt(r - 0.95, 0.7)}"/>` +
      `<path class="kk-ring-face" fill-rule="evenodd" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/>` +
      `<path class="iso-line" data-tone="mid" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/></g>`,
  );
  return out.join("");
}

// Light through the doorway onto the steps. Its left edge follows the leaf's free edge.
export function spillSvg(K, P, o) {
  if (o.theta < 0.01) return "";
  const { W, Z0 } = o;
  const left = 1;
  const right = Math.min(W - 1, W * (1 - Math.cos(o.theta)));
  const grow = 4 * Math.sin(o.theta);
  const quad = (pts) => K.pathOf(pts.map((p) => K.iso(p, P)), true);
  return (
    `<path class="kk-spill" d="${quad([
      [left, 0.2, Z0 + 0.05],
      [right, 0.2, Z0 + 0.05],
      [right + grow, 14, Z0 + 0.05],
      [left - grow * 0.6, 14, Z0 + 0.05],
    ])}"/>` +
    `<path class="kk-spill kk-spill-far" d="${quad([
      [left - grow * 0.6, 14, 5.05],
      [right + grow, 14, 5.05],
      [right + grow * 2, 26, 5.05],
      [left - grow * 1.2, 26, 5.05],
    ])}"/>`
  );
}

// ---------- front layer: walls, trim, porch ----------
function walls() {
  const out = [];
  // Left and right piers up to a siding line just above the head casing, a lintel over the opening (its joints
  // sit under the head casing), then one upper course across the whole width and a coping cap, so no block
  // seams show on the face or the top.
  const SPLIT = DOOR_TOP + 6;
  out.push(slab({ x: D.WALL_L, y: -T, w: -D.WALL_L, d: T }, 0, SPLIT, { tone: "hi", className: "kk-wall" }, 1));
  out.push(slab({ x: W, y: -T, w: D.WALL_R - W, d: T }, 0, SPLIT, { tone: "hi", className: "kk-wall" }, 1));
  out.push(slab({ x: 0, y: -T, w: W, d: T }, DOOR_TOP, SPLIT - DOOR_TOP, { tone: "hi", className: "kk-wall" }, 1));
  out.push(slab({ x: D.WALL_L, y: -T, w: D.WALL_R - D.WALL_L, d: T }, SPLIT, D.WALL_TOP - SPLIT, { tone: "hi", className: "kk-wall" }, 1));
  out.push(slab({ x: D.WALL_L - 1.2, y: -T - 1.2, w: D.WALL_R - D.WALL_L + 2.4, d: T + 2.4, r: 0.6 }, D.WALL_TOP, 2.4, { tone: "hi", className: "kk-wall" }, 2, 0.6));
  // lap siding lines on the front face, ending on the wall edges and the architrave
  const lines = [];
  for (let z = 8; z < D.WALL_TOP; z += 8) {
    if (z === DOOR_TOP + 6) continue;
    if (z < DOOR_TOP + 6) {
      lines.push(seg([D.WALL_L, 0, z], [-6, 0, z]));
      lines.push(seg([W + 6, 0, z], [D.WALL_R, 0, z]));
    } else {
      lines.push(seg([D.WALL_L, 0, z], [D.WALL_R, 0, z]));
    }
  }
  out.push(L(lines.join(""), { tone: "faint", className: "kk-siding" }));
  // plinth course along the bottom of the wall
  out.push(slab({ x: D.WALL_L, y: 0, w: -D.WALL_L - 12, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
  out.push(slab({ x: W + 12, y: 0, w: D.WALL_R - W - 12, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
  return out.join("");
}

function steps() {
  const out = [];
  const S1 = { x: -14, y: 0, w: W + 28, d: 26, r: 1 };
  const S2 = { x: -10, y: 0, w: W + 20, d: 14, r: 1 };
  out.push(`<path class="iso-halo" d="${k.haloOf(S1, 0, 5, P)}" style="filter:blur(4px)"/>`);
  out.push(slab(S1, 0, 5, { tone: "mid" }, 3, 1));
  out.push(slab(S2, 5, 5, { tone: "mid" }, 3, 1));
  // the mat, with a border
  const MAT = { x: 6, y: 2, w: W - 12, d: 10, r: 1 };
  out.push(slab(MAT, Z0, 0.8, { tone: "lo", crease: "none", className: "kk-mat" }, 2));
  out.push(L(k.planOutline(k.insetPlan(MAT, 1.4), Z0 + 0.8, P, 2), { tone: "faint" }));
  return out.join("");
}

function architrave() {
  const out = [];
  out.push(slab({ x: -6, y: 0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi", className: "kk-trim" }, 1, 0.5));
  out.push(slab({ x: W, y: 0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi", className: "kk-trim" }, 1, 0.5));
  // plinth blocks at the foot of each casing
  out.push(slab({ x: -6.6, y: 0, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi", className: "kk-trim" }, 1, 0.4));
  out.push(slab({ x: W - 0.6, y: 0, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi", className: "kk-trim" }, 1, 0.4));
  // head casing and cornice cap
  out.push(slab({ x: -7, y: 0, w: W + 14, d: 2.4 }, DOOR_TOP, 6, { tone: "hi", className: "kk-trim" }, 1, 0.5));
  out.push(slab({ x: -9, y: 0, w: W + 18, d: 4 }, DOOR_TOP + 6, 2.6, { tone: "hi", className: "kk-trim" }, 1, 0.6));
  return out.join("");
}

function hinges() {
  return [22, 60, 96]
    .map((z) => S(k.cylinder(D.HX, D.HY, 0.9, z, 7, P, 10), { tone: "mid", crease: "none", className: "kk-metal" }))
    .join("");
}

function bell() {
  const out = [];
  const x0 = W + 9.5;
  out.push(slab({ x: x0, y: 0, w: 5, d: 1 }, 50, 9, { tone: "mid", className: "kk-bell-plate" }, 1, 0.3));
  const F = G.frameAlong([x0 + 2.5, 1, 54.5], [0, 1, 0]);
  out.push(S(G.solidOf([[0, 1.9], [0.8, 1.9], [1.2, 1.4, 1], [1.4, 0.9, 1]], F, P), { tone: "mid", className: "kk-bell" }));
  return out.join("");
}

function plate() {
  const out = [];
  out.push(slab({ x: W + 9, y: 0, w: 9, d: 0.8 }, 68, 6, { tone: "mid", className: "kk-numplate" }, 1, 0.3));
  out.push(k.faceTextSvg(k.sideMatrix([W + 13.5, 0.8], 69.4, P, "left"), "12", { size: 4, tone: "hi", anchor: "middle" }));
  out.push(k.dotsSvg([at([W + 10.2, 0.8, 71]), at([W + 16.8, 0.8, 71])], { size: 0.35, tone: "lo" }));
  return out.join("");
}

function lantern() {
  const out = [];
  const x = W + 22;
  const y = 9;
  out.push(slab({ x: x - 3, y: 0, w: 6, d: 1.4 }, 86, 14, { tone: "mid" }, 1, 0.3));
  out.push(slab({ x: x - 1, y: 1.4, w: 2, d: y - 1.4 }, 96, 2, { tone: "mid" }, 1));
  out.push(S(k.cylinder(x, y, 0.5, 92.4, 3.6, P, 8), { tone: "mid", crease: "none" }));
  out.push(S(k.cylinder(x, y, 6.6, 90, 2.4, P, 6, 0.3), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 5, 76, 14, P, 6), { tone: "hi", className: "kk-lamp" }));
  // mullions at the visible hex corners
  const mull = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = x + 5 * Math.cos(a);
    const py = y + 5 * Math.sin(a);
    if (k.depthOf([Math.cos(a), Math.sin(a), 0], P) > 0.1) mull.push(seg([px, py, 76], [px, py, 90]));
  }
  out.push(L(mull.join(""), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 5.6, 74.4, 1.6, P, 6), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 1.6, 71.8, 2.6, P, 8), { tone: "mid" }));
  return out.join("");
}

export function staticLayers() {
  return {
    back: ground(),
    // hallway first (clipped to the doorway), then the sill in front of it; the leaf stands on the sill
    inside: `<g class="kk-inside" clip-path="url(#kk-aperture)">${hallway()}<path class="kk-glow" d="${APERTURE}"/></g>` + sill(),
    mid: hinges(),
    front: walls() + steps(),
    porch: architrave() + bell() + plate() + lantern(),
  };
}

export const LEAF_OPTS = { W: D.W, H: D.H, t: D.t, Z0: D.Z0, HX: D.HX, HY: D.HY };
export { k };
