// Knock Knock door kit: a parametric front door on a porch, drawn with the anatomy iso kit (MIT).
// Plain browser script: it expects the kit's functions as globals (iso, extrude, slabOf, cylinder, solidSvg, ...),
// which the looks page gets by inlining kitScript() first. Node can use it the same way after
// Object.assign(globalThis, kit).
//
// DK.scene(spec, state, id) -> full SVG string for one door.
//   spec:  a door spec (see DK.TEMPLATES); state: { theta, knock, closed, letters, slip }.
//   Parts that move (leaf, knocker, light spill, a note sliding under the door) live in groups the page rebuilds
//   with DK.leaf / DK.spill / DK.slip, so animation never rebuilds the whole house.
// eslint-disable-next-line no-unused-vars
const DK = (() => {
  const W = 44, H = 96, T = 14, t = 3.4, RECESS = 6, Z0 = 10, WALL_TOP = 130, WALL_L = -26, WALL_R = 82;
  const HX = W, HY = -RECESS - t; // hinge: inner-right corner of the leaf; the door swings in, behind the right jamb
  const DOOR_TOP = Z0 + H;
  const OPEN = 1.5;
  const VIEW = [300, 360];
  const P = fitProjection(
    [...boxCorners({ x: -30, y: -18, w: 116, d: 54 }, -7, 0), ...boxCorners({ x: WALL_L, y: -T, w: WALL_R - WALL_L, d: T }, 0, WALL_TOP)],
    VIEW[0], VIEW[1], { pad: 8, azimuth: 62, elevation: 22 },
  );
  const KR = cameraOf(P).k;
  const VIEWDIR = [Math.cos((62 * Math.PI) / 180), Math.sin((62 * Math.PI) / 180)];

  // ---------- swatches and templates ----------
  const SW = {
    door: { ink: "#2c3142", teal: "#1f5d63", oxblood: "#74302d", sage: "#5b7356", chalk: "#f2eee5", yellow: "#f6c93b", clay: "#c4703f", dusk: "#5f7299" },
    wall: { slate: "#4c5266", plaster: "#eceee9", cream: "#f2ece1", terracotta: "#b4644a", sage: "#a3ae9c", charcoal: "#343438" },
    frame: { cream: "#ece6d9", white: "#fbfaf7", black: "#1d1c1b", oak: "#7a6650" },
    finish: { brass: "#c9a24a", black: "#2b2a29", chrome: "#c5cad1", copper: "#b8734d" },
    stone: { pale: "#d9d6cf", warm: "#c9bda9", grey: "#a9acae", dark: "#5d5f63" },
    mat: { coir: "#8f6c45", charcoal: "#3d3c3b", moss: "#55704d", brick: "#8c3d2f" },
    rug: { madder: "#8a3b2e", indigo: "#34466e", olive: "#6b6a3a", sand: "#c9b48c" },
    glow: { amber: "#ffb547", warm: "#ffd49a", honey: "#ffc861" },
  };
  const TEMPLATES = {
    porch: { label: "Porch light", wall: { style: "siding", color: "slate" }, porch: { steps: 2, color: "grey" }, frame: { style: "classic", color: "cream" },
      leaf: { style: "panel4", color: "ink" }, handle: { style: "knob", finish: "brass" }, knocker: "ring", bell: "none", lantern: "hex",
      finish: "brass", mat: "coir", rug: "madder", glow: "amber", name: "", sound: "wood" },
    front: { label: "Front door", wall: { style: "siding", color: "plaster" }, porch: { steps: 2, color: "pale" }, frame: { style: "classic", color: "white" },
      leaf: { style: "panel4", color: "teal" }, handle: { style: "knob", finish: "brass" }, knocker: "ring", bell: "round", lantern: "hex",
      finish: "brass", mat: "coir", rug: "indigo", glow: "warm", name: "", sound: "brass" },
    bell: { label: "Doorbell", wall: { style: "plaster", color: "cream" }, porch: { steps: 1, color: "warm" }, frame: { style: "plain", color: "black" },
      leaf: { style: "glazed", color: "chalk" }, handle: { style: "lever", finish: "black" }, knocker: "none", bell: "round", lantern: "globe",
      finish: "black", mat: "charcoal", rug: "sand", glow: "honey", name: "", sound: "bell" },
  };
  const pick = (set, key) => SW[set][key] ?? key;

  // ---------- drawing helpers ----------
  const at = (p) => iso(p, P);
  const S = (paths, style = {}) => solidSvg(paths, style);
  const L = (d, style = {}) => lineSvg(d, style);
  const seg = (a, b) => segment(a, b, P);
  const slab = (plan, z, h, style, steps = 2, bevel = 0) => S(slabOf({ r: 0, ...plan }, z, h, P, steps, bevel), style);
  const tint = (color, body, cls = "") => `<g class="kk-tint ${cls}" style="--c:${color}">${body}</g>`;
  const circleAt = (p, r, cls) => {
    const [x, y] = at(p);
    return `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * KR).toFixed(2)}"/>`;
  };
  const ball = (p, r) => {
    const [x, y] = at(p);
    const R = r * KR;
    return `<g class="kk-ball"><circle class="iso-fill" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R.toFixed(2)}"/><circle class="kk-shine" cx="${(x - R * 0.3).toFixed(1)}" cy="${(y - R * 0.32).toFixed(1)}" r="${(R * 0.38).toFixed(2)}"/><circle class="iso-line" data-tone="mid" fill="none" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R.toFixed(2)}"/></g>`;
  };
  const APERTURE = pathOf([[0, 0, Z0], [W, 0, Z0], [W, 0, DOOR_TOP], [0, 0, DOOR_TOP]].map(at), true);

  // ---------- static parts ----------
  function ground(spec) {
    const PL = { x: -30, y: -18, w: 116, d: 54, r: 3 };
    const joints = [];
    for (const x of [-18, -6, 62, 74]) joints.push(lineOnTop([x, 0], [x, PL.y + PL.d], 0, P));
    for (const x of [6, 18, 30, 42, 50]) joints.push(lineOnTop([x, 30], [x, PL.y + PL.d], 0, P));
    joints.push(lineOnTop([PL.x, 30], [PL.x + PL.w, 30], 0, P));
    return `<path class="iso-halo" d="${haloOf(PL, -7, 7, P)}"/>` + tint(pick("stone", "grey"), slab(PL, -7, 7, { tone: "mid" }, 6, 1.2) + L(joints.join(""), { tone: "faint" }), "kk-ground");
  }

  function hallway(spec) {
    const out = [];
    out.push(slab({ x: -16, y: -54, w: W + 26, d: 40 }, Z0 - 2, 2, { tone: "mid", crease: "none" }, 1));
    const boards = [];
    for (let x = -12; x < W + 10; x += 6) boards.push(lineOnTop([x, -54], [x, -T], Z0, P));
    out.push(L(boards.join(""), { tone: "faint" }));
    out.push(slab({ x: -16, y: -56, w: W + 26, d: 2 }, Z0, DOOR_TOP + 6, { tone: "mid" }, 1));
    out.push(slab({ x: -16, y: -54, w: W + 26, d: 1 }, Z0, 4, { tone: "lo", crease: "none" }, 1));
    out.push(slab({ x: 12, y: -54, w: 22, d: 1 }, 58, 28, { tone: "lo" }, 1));
    out.push(slab({ x: 14.5, y: -53, w: 17, d: 0.4 }, 60.5, 23, { tone: "faint", crease: "none" }, 1));
    const RUG = { x: 9, y: -48, w: W - 18, d: 30, r: 1 };
    out.push(tint(pick("rug", spec.rug), slab(RUG, Z0, 0.6, { tone: "lo", crease: "none" }, 2) + L(planOutline(insetPlan(RUG, 2), Z0 + 0.6, P, 2), { tone: "faint" })));
    for (const [x, y] of [[31.5, -51.5], [50.5, -51.5], [31.5, -46.5], [50.5, -46.5]]) out.push(S(cylinder(x, y, 0.8, Z0, 26, P, 10), { tone: "lo", crease: "none" }));
    out.push(slab({ x: 30, y: -53, w: 22, d: 8, r: 0.6 }, Z0 + 26, 1.6, { tone: "mid" }, 2, 0.4));
    out.push(S(cylinder(44, -49, 2.6, Z0 + 27.6, 1.2, P, 18), { tone: "mid" }));
    out.push(S(cylinder(44, -49, 0.5, Z0 + 28.8, 9, P, 8), { tone: "mid", crease: "none" }));
    out.push(`<g class="kk-lit">${S(cylinder(44, -49, 4.4, Z0 + 36, 6, P, 20), { tone: "hi" })}</g>`);
    return tint("#d8cfc0", out.join(""), "kk-hall");
  }

  function sill() {
    return slab({ x: 0, y: -T, w: W, d: T }, 0, Z0, { tone: "mid" }, 1);
  }

  function walls(spec) {
    const out = [];
    const SPLIT = DOOR_TOP + 6;
    out.push(slab({ x: WALL_L, y: -T, w: -WALL_L, d: T }, 0, SPLIT, { tone: "hi" }, 1));
    out.push(slab({ x: W, y: -T, w: WALL_R - W, d: T }, 0, SPLIT, { tone: "hi" }, 1));
    out.push(slab({ x: 0, y: -T, w: W, d: T }, DOOR_TOP, SPLIT - DOOR_TOP, { tone: "hi" }, 1));
    out.push(slab({ x: WALL_L, y: -T, w: WALL_R - WALL_L, d: T }, SPLIT, WALL_TOP - SPLIT, { tone: "hi" }, 1));
    out.push(slab({ x: WALL_L - 1.2, y: -T - 1.2, w: WALL_R - WALL_L + 2.4, d: T + 2.4, r: 0.6 }, WALL_TOP, 2.4, { tone: "hi" }, 2, 0.6));
    // texture on the front face; it ends on the wall edges and the frame (the frame is drawn over it)
    const lines = [];
    const edge = spec.frame.style === "plain" ? 2 : 6;
    const rows = (z, fn) => (z < SPLIT ? [[WALL_L, -edge], [W + edge, WALL_R]] : [[WALL_L, WALL_R]]).forEach(fn);
    if (spec.wall.style === "siding") {
      for (let z = 8; z < WALL_TOP; z += 8) if (z !== SPLIT) rows(z, ([a, b]) => lines.push(seg([a, 0, z], [b, 0, z])));
    } else if (spec.wall.style === "brick") {
      for (let z = 4, row = 0; z < WALL_TOP; z += 4, row++) {
        if (z !== SPLIT) rows(z, ([a, b]) => lines.push(seg([a, 0, z], [b, 0, z])));
        rows(z, ([a, b]) => {
          for (let x = a + (row % 2 ? 4.5 : 9); x < b - 1; x += 9) lines.push(seg([x, 0, z - 4], [x, 0, z]));
        });
      }
    }
    out.push(L(lines.join(""), { tone: "faint" }));
    out.push(slab({ x: WALL_L, y: 0, w: -WALL_L - 14, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
    out.push(slab({ x: W + 14, y: 0, w: WALL_R - W - 14, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
    return tint(pick("wall", spec.wall.color), out.join(""), "kk-wall");
  }

  function steps(spec) {
    const n = Math.max(1, Math.min(3, spec.porch.steps));
    const out = [];
    const deep = n === 1 ? [16] : n === 2 ? [26, 14] : [32, 21, 11];
    const S1 = { x: -14, y: 0, w: W + 28, d: deep[0], r: 1 };
    out.push(`<path class="iso-halo" d="${haloOf(S1, 0, Z0 / n, P)}" style="filter:blur(4px)"/>`);
    for (let i = 0; i < n; i++) {
      const inset = i * 3;
      out.push(slab({ x: -14 + inset, y: 0, w: W + 28 - inset * 2, d: deep[i], r: 1 }, (Z0 / n) * i, Z0 / n, { tone: "mid" }, 3, 1));
    }
    return tint(pick("stone", spec.porch.color), out.join(""), "kk-steps");
  }

  function mat(spec) {
    const MAT = { x: 6, y: 2, w: W - 12, d: 10, r: 1 };
    return tint(pick("mat", spec.mat), slab(MAT, Z0, 0.8, { tone: "lo", crease: "none" }, 2) + L(planOutline(insetPlan(MAT, 1.4), Z0 + 0.8, P, 2), { tone: "faint" }), "kk-mat");
  }

  // Envelopes on the mat: never a count, never a name; at most three show.
  function letters(n) {
    const spots = [[14, 6, 0.18], [26, 7.5, -0.22], [20, 4, 0.05]];
    const out = [];
    for (let i = 0; i < Math.min(3, n); i++) {
      const [cx, cy, a] = spots[i];
      out.push(envelope(cx, cy, a, Z0 + 0.8 + i * 0.25));
    }
    return out.join("");
  }
  function envelope(cx, cy, a, z, cls = "kk-letter") {
    const w = 8, d = 5.2, c = Math.cos(a), s = Math.sin(a);
    const pt = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
    const ring = [pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)];
    const top = z + 0.3;
    const flap = pathOf([pt(-w / 2, -d / 2), pt(0, 0.4), pt(w / 2, -d / 2)].map(([x, y]) => at([x, y, top])));
    return `<g class="${cls}">${S(extrude(ring, z, 0.3, P), { tone: "mid", crease: "none" })}${L(flap, { tone: "lo" })}</g>`;
  }

  function architrave(spec) {
    const out = [];
    if (spec.frame.style === "plain") {
      out.push(slab({ x: -2, y: 0, w: 2, d: 1.4 }, Z0, H + 2, { tone: "hi" }, 1, 0.3));
      out.push(slab({ x: W, y: 0, w: 2, d: 1.4 }, Z0, H + 2, { tone: "hi" }, 1, 0.3));
      out.push(slab({ x: -2, y: 0, w: W + 4, d: 1.4 }, DOOR_TOP, 2, { tone: "hi" }, 1, 0.3));
    } else {
      out.push(slab({ x: -6, y: 0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi" }, 1, 0.5));
      out.push(slab({ x: W, y: 0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi" }, 1, 0.5));
      out.push(slab({ x: -6.6, y: 0, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi" }, 1, 0.4));
      out.push(slab({ x: W - 0.6, y: 0, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi" }, 1, 0.4));
      out.push(slab({ x: -7, y: 0, w: W + 14, d: 2.4 }, DOOR_TOP, 6, { tone: "hi" }, 1, 0.5));
      out.push(slab({ x: -9, y: 0, w: W + 18, d: 4 }, DOOR_TOP + 6, 2.6, { tone: "hi" }, 1, 0.6));
    }
    return tint(pick("frame", spec.frame.color), out.join(""), "kk-frame");
  }

  function hinges(spec) {
    return tint(pick("finish", spec.finish), [22, 60, 96].map((z) => S(cylinder(HX, HY, 0.9, z, 7, P, 10), { tone: "mid", crease: "none" })).join(""));
  }

  function bell(spec) {
    if (spec.bell === "none") return "";
    const x0 = W + 9.5;
    const plate = slab({ x: x0, y: 0, w: 5, d: 1 }, 50, 9, { tone: "mid" }, 1, 0.3);
    return tint(pick("finish", spec.finish), plate) + `<g class="kk-bell">${circleAt([x0 + 2.5, 1.2, 54.5], 1.6, "kk-bell-push")}${circleAt([x0 + 2.5, 1.2, 54.5], 1.6, "iso-line kk-bell-ring")}</g>`;
  }

  function nameplate(spec) {
    const text = (spec.name || "12").slice(0, 10);
    const w = Math.max(9, text.length * 2.5 + 4);
    const x0 = W + 18 - w / 2 + 2;
    return tint(pick("finish", spec.finish), slab({ x: x0, y: 0, w, d: 0.8 }, 60, 6.4, { tone: "mid" }, 1, 0.3)) +
      faceTextSvg(sideMatrix([x0 + w / 2, 0.8], 61.6, P, "left"), text, { size: 3.6, tone: "hi", anchor: "middle" }).replace("<text ", '<text data-kk-name ');
  }

  function lantern(spec) {
    if (spec.lantern === "none") return "";
    const out = [];
    const x = W + 22, y = 9;
    const metal = [];
    metal.push(slab({ x: x - 3, y: 0, w: 6, d: 1.4 }, 86, 14, { tone: "mid" }, 1, 0.3));
    metal.push(slab({ x: x - 1, y: 1.4, w: 2, d: y - 1.4 }, 96, 2, { tone: "mid" }, 1));
    if (spec.lantern === "globe") {
      metal.push(S(cylinder(x, y, 0.5, 89, 7, P, 8), { tone: "mid", crease: "none" }));
      metal.push(S(cylinder(x, y, 2.4, 88, 1.4, P, 14), { tone: "mid" }));
      out.push(`<path class="kk-pool" d="${pathOf([[x - 16, 0, 70], [x + 14, 0, 70], [x + 14, 0, 100], [x - 16, 0, 100]].map(at), true)}"/>`);
      out.push(tint(pick("finish", spec.finish), metal.join("")));
      out.push(`<g class="kk-glass">${circleAt([x, y, 82.5], 5.6, "iso-fill")}${circleAt([x - 1.6, y, 84.6], 1.6, "kk-shine")}${circleAt([x, y, 82.5], 5.6, "iso-line")}</g>`);
      return out.join("");
    }
    metal.push(S(cylinder(x, y, 0.5, 92.4, 3.6, P, 8), { tone: "mid", crease: "none" }));
    metal.push(S(cylinder(x, y, 6.6, 90, 2.4, P, 6, 0.3), { tone: "mid" }));
    out.push(`<path class="kk-pool" d="${pathOf([[x - 16, 0, 66], [x + 14, 0, 66], [x + 14, 0, 98], [x - 16, 0, 98]].map(at), true)}"/>`);
    out.push(tint(pick("finish", spec.finish), metal.join("")));
    out.push(`<g class="kk-glass">${S(cylinder(x, y, 5, 76, 14, P, 6), { tone: "hi" })}</g>`);
    const mull = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (depthOf([Math.cos(a), Math.sin(a), 0], P) > 0.1) mull.push(seg([x + 5 * Math.cos(a), y + 5 * Math.sin(a), 76], [x + 5 * Math.cos(a), y + 5 * Math.sin(a), 90]));
    }
    out.push(tint(pick("finish", spec.finish), L(mull.join(""), { tone: "mid" }) + S(cylinder(x, y, 5.6, 74.4, 1.6, P, 6), { tone: "mid" }) + S(cylinder(x, y, 1.6, 71.8, 2.6, P, 8), { tone: "mid" })));
    return out.join("");
  }

  // ---------- the live leaf ----------
  const LAYOUT = {
    panel4: { panels: [[5, 19.5, 64, DOOR_TOP - 6], [24.5, 39, 64, DOOR_TOP - 6], [5, 19.5, Z0 + 6, 44], [24.5, 39, Z0 + 6, 44]], box: [49, 56], pivot: 87.2 },
    glazed: { panels: [[5, 19.5, Z0 + 6, 26], [24.5, 39, Z0 + 6, 26]], glass: [6, 38, 62, DOOR_TOP - 6], box: [30, 36], pivot: 52 },
    plank: { planks: true, box: [49, 56], pivot: 87.2 },
    flush: { grooves: [30, 80], box: [49, 56], pivot: 87.2 },
  };
  function leaf(spec, st) {
    const theta = st.theta ?? 0;
    const c = Math.cos(theta), s = Math.sin(theta);
    const atL = (u, w) => [HX - u * c - w * s, HY - u * s + w * c];
    const P3 = (u, w, z) => [...atL(u, w), z];
    const box = (u0, u1, w0, w1) => [atL(u0, w0), atL(u1, w0), atL(u1, w1), atL(u0, w1)];
    const SX = (ring, z0, z1, style) => S(extrude(ring, z0, z1 - z0, P), style);
    const line = (pts, tone, closed = false) => `<path class="iso-line" data-tone="${tone}" d="${pathOf(pts.map(at), closed)}"/>`;
    const outward = [-s, c];
    const outer = outward[0] * VIEWDIR[0] + outward[1] * VIEWDIR[1] > 0;
    const lay = LAYOUT[spec.leaf.style] ?? LAYOUT.panel4;
    const body = [];
    const hw = [];
    const f = t;
    body.push(SX(box(0, W, 0, t), Z0, DOOR_TOP, { tone: "hi", crease: "lo" }));
    const side = outer ? [f, f + 0.8] : [-0.8, 0];
    const wFace = outer ? f + 0.8 : -0.8;
    for (const [u0, u1, z0, z1] of lay.panels ?? []) {
      body.push(SX(box(u0, u1, side[0], side[1]), z0, z1, { tone: "hi", crease: "faint" }));
      body.push(line([P3(u0 + 1.8, wFace, z0 + 1.8), P3(u1 - 1.8, wFace, z0 + 1.8), P3(u1 - 1.8, wFace, z1 - 1.8), P3(u0 + 1.8, wFace, z1 - 1.8)], "faint", true));
    }
    const faceW = outer ? f : 0;
    if (lay.planks) {
      const g = [];
      for (let u = 7.3; u < W - 1; u += 7.3) g.push(P3(u, faceW, Z0), P3(u, faceW, DOOR_TOP));
      for (let i = 0; i < g.length; i += 2) body.push(line([g[i], g[i + 1]], "lo"));
    }
    if (lay.grooves) for (const z of lay.grooves) body.push(line([P3(0, faceW, z), P3(W, faceW, z)], "faint"));
    let glass = "";
    if (lay.glass) {
      const [u0, u1, z0, z1] = lay.glass;
      glass = `<g class="kk-glass kk-pane">${SX(box(u0, u1, t * 0.3, t * 0.7), z0, z1, { tone: "mid", crease: "none" })}</g>` +
        line([P3((u0 + u1) / 2, faceW, z0), P3((u0 + u1) / 2, faceW, z1)], "mid") + line([P3(u0, faceW, (z0 + z1) / 2), P3(u1, faceW, (z0 + z1) / 2)], "mid") +
        line([P3(u0, faceW, z0), P3(u1, faceW, z0), P3(u1, faceW, z1), P3(u0, faceW, z1)], "mid", true);
    }
    if (!outer) {
      hw.push(SX(box(37.2, 40.8, -0.7, 0), 49.4, 53.6, { tone: "mid" }));
      return tint(pick("door", spec.leaf.color), body.join("") + glass) + tint(pick("finish", spec.finish), hw.join(""));
    }
    // letterbox: plate + flap
    const [b0, b1] = lay.box;
    hw.push(SX(box(13, 31, f, f + 0.6), b0, b1, { tone: "mid" }));
    hw.push(SX(box(14.2, 29.8, f + 0.6, f + 1.1), b0 + 1.6, b1 - 1.6, { tone: "mid", crease: "none" }));
    // handle
    hw.push(SX(box(37.2, 40.8, f, f + 0.7), 49.4, 53.6, { tone: "mid" }));
    hw.push(SX(box(37.9, 40.1, f, f + 0.5), 44, 47, { tone: "mid" }));
    hw.push(line([P3(39, f + 0.5, 45), P3(39, f + 0.5, 46.2)], "hi"));
    if (spec.handle.style === "lever") {
      hw.push(SX(box(38.4, 39.6, f + 0.7, f + 2.4), 50.8, 52.2, { tone: "mid" }));
      hw.push(SX(box(32, 39.6, f + 2.4, f + 3.4), 50.8, 52.2, { tone: "mid" }));
    } else {
      hw.push(ball(P3(39, f + 3, 51.5), 1.7));
    }
    // closed sign hanging on the door
    let sign = "";
    if (st.closed) {
      const z = lay.glass ? 48 : 70;
      sign = `<g class="kk-sign">${SX(box(15, 29, f + 1.6, f + 2), z, z + 7, { tone: "hi" })}${line([P3(17.5, f + 2, z + 4.6), P3(26.5, f + 2, z + 4.6)], "lo")}${line([P3(17.5, f + 2, z + 2.4), P3(23.5, f + 2, z + 2.4)], "lo")}${line([P3(18, f + 1.8, z + 7), P3(22, f + 1.2, z + 11), P3(26, f + 1.8, z + 7)], "mid")}</g>`;
    }
    // knocker
    if (spec.knocker === "ring") {
      const ku = W / 2, pv = lay.pivot;
      hw.push(SX(box(ku - 2.6, ku + 2.6, f, f + 1), pv - 1.2, pv + 8.8, { tone: "mid" }));
      hw.push(SX(box(ku - 0.9, ku + 0.9, f, f + 2.2), pv - 12, pv - 10, { tone: "mid" }));
      hw.push(SX(box(ku - 1.2, ku + 1.2, f + 1, f + 2.4), pv - 1, pv + 1, { tone: "mid" }));
      const phi = st.knock ?? 0;
      const pivot = P3(ku, f + 1.9, pv);
      const e1 = [-c, -s, 0];
      const e2 = [outward[0] * Math.sin(phi), outward[1] * Math.sin(phi), -Math.cos(phi)];
      const r = 4.6;
      const centre = [pivot[0] + e2[0] * r, pivot[1] + e2[1] * r, pivot[2] + e2[2] * r];
      const ringAt = (rad, shift) => {
        const pts = [];
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          pts.push(at([centre[0] + rad * (ca * e1[0] + sa * e2[0]) - shift * outward[0], centre[1] + rad * (ca * e1[1] + sa * e2[1]) - shift * outward[1], centre[2] + rad * (ca * e1[2] + sa * e2[2])]));
        }
        return pathOf(pts, true);
      };
      hw.push(`<g class="kk-ring"><path class="kk-ring-back" fill-rule="evenodd" d="${ringAt(r + 0.95, 0.7)}${ringAt(r - 0.95, 0.7)}"/><path class="kk-ring-face" fill-rule="evenodd" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/><path class="iso-line" data-tone="mid" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/></g>`);
    }
    return tint(pick("door", spec.leaf.color), body.join("") + glass) + tint(pick("finish", spec.finish), hw.join("")) + (sign ? tint("#f4efe4", sign) : "");
  }

  function spill(st) {
    const theta = st.theta ?? 0;
    if (theta < 0.01) return "";
    const left = 1, right = Math.min(W - 1, W * (1 - Math.cos(theta))), grow = 4 * Math.sin(theta);
    const quad = (pts) => pathOf(pts.map(at), true);
    return `<path class="kk-spill" d="${quad([[left, 0.2, Z0 + 0.9], [right, 0.2, Z0 + 0.9], [right + grow, 14, Z0 + 0.9], [left - grow * 0.6, 14, Z0 + 0.9]])}"/>`;
  }

  // A note being left at the door: p 0..1 slides it from the step edge to the threshold end of the mat, where it
  // joins the pile (the page then adds one to state.letters).
  function slip(st) {
    const p = st.slip;
    if (p == null || p <= 0 || p >= 1) return "";
    return `<g class="kk-slip">${envelope(W / 2 - 2, 16 - 11.5 * p, 0.05 - 0.1 * p, Z0 + 0.9 + 1.5 * Math.sin(Math.PI * p))}</g>`;
  }

  function scene(spec, st = {}, id = "kk") {
    const night = st.night ? "kk-night" : "kk-day";
    return `<svg class="iso-svg kk-scene ${night}${st.closed ? " kk-closed" : ""}" viewBox="0 0 ${VIEW[0]} ${VIEW[1]}" role="img" aria-label="${(spec.name || "A") + "'s front door"}" style="--glow:${pick("glow", spec.glow)}">` +
      `<defs><clipPath id="${id}-ap"><path d="${APERTURE}"/></clipPath></defs>` +
      ground(spec) +
      `<g clip-path="url(#${id}-ap)">${hallway(spec)}<path class="kk-glowfill" d="${APERTURE}"/></g>` +
      tint(pick("stone", spec.porch.color), sill()) +
      `<g class="kk-leafg">${leaf(spec, st)}</g>` +
      hinges(spec) + walls(spec) + steps(spec) + mat(spec) +
      `<g class="kk-letters">${letters(st.letters ?? 0)}</g><g class="kk-slipg">${slip(st)}</g><g class="kk-spillg">${spill(st)}</g>` +
      architrave(spec) + bell(spec) + nameplate(spec) + lantern(spec) +
      `</svg>`;
  }

  // Mount a door into an element and get a handle that redraws only the moving parts.
  function mount(el, spec, st = {}, id) {
    const handle = { spec, st: { theta: 0, knock: 0, letters: 0, ...st }, el, id: id ?? "kk" + Math.random().toString(36).slice(2, 8) };
    handle.full = () => {
      el.innerHTML = scene(handle.spec, handle.st, handle.id);
      handle.svg = el.firstChild;
      handle.leafg = el.querySelector(".kk-leafg");
      handle.spillg = el.querySelector(".kk-spillg");
      handle.slipg = el.querySelector(".kk-slipg");
      handle.lettersg = el.querySelector(".kk-letters");
      handle.light();
    };
    handle.light = () => handle.svg.style.setProperty("--open", Math.max(0, Math.min(1, handle.st.theta / OPEN)).toFixed(3));
    handle.moving = () => {
      handle.leafg.innerHTML = leaf(handle.spec, handle.st);
      handle.spillg.innerHTML = spill(handle.st);
      handle.slipg.innerHTML = slip(handle.st);
      handle.lettersg.innerHTML = letters(handle.st.letters ?? 0);
      handle.light();
    };
    handle.full();
    return handle;
  }

  return { P, OPEN, SW, TEMPLATES, scene, mount, leaf, spill, slip, VIEW };
})();
