// Knock Knock door kit (round 4): one parametric house front, drawn with the anatomy iso kit (MIT), seen by three
// cameras. Plain browser script; it expects the kit's functions as globals (inline kitScript() first).
//
//   DK.scene(spec, state, view, id)  -> SVG string. view: "street" (flat front), "porch" (the knocker's 3/4 view),
//                                        "inside" (the owner's view from the hall, looking out).
//   DK.mount(el, spec, state, view)  -> handle with moving() to redraw only the leaf, knocker, light, letters and the
//                                        note being left; full() to redraw everything; setCamera() for the walk-up.
//   state: { night, theta, knock, closed, backAt, letters, slip, live, visitor, cat }
//
// The leaf sits at the inner face of the wall (deep reveal outside, flush inside) and swings into the hall, so from
// outside it turns away behind the right jamb and from inside it swings toward you.
// eslint-disable-next-line no-unused-vars
const DK = (() => {
  const W = 44, H = 96, T = 14, t = 3.4, Z0 = 10, WALL_TOP = 130, WALL_L = -26, WALL_R = 82;
  const HX = W, HY = -T; // hinge on the inner-right corner of the leaf
  const DOOR_TOP = Z0 + H;
  const OPEN = 1.5;
  const R = Math.PI / 180;

  // ---------- cameras ----------
  const CAMS = {
    porch: { az: 62, el: 22, size: [300, 420], pad: 8,
      fit: () => [...boxCorners({ x: -30, y: -18, w: 116, d: 54 }, -7, 0), ...boxCorners({ x: WALL_L - 4, y: -T - 5, w: WALL_R - WALL_L + 8, d: T + 10 }, 0, WALL_TOP + 60)] },
    // width decides the scale (the same house width as before roofs); the frame is tall enough for any roof
    // the frame includes the plinth, so the street shows the whole house the door view shows
    street: { az: 90, el: 7, size: [300, 540], pad: 0,
      fit: () => [...boxCorners({ x: WALL_L - 4, y: -T, w: WALL_R - WALL_L + 8, d: T + 30 }, 0, WALL_TOP + 64), ...boxCorners({ x: -30, y: -18, w: 116, d: 60 }, -11, 0)] }, // room for the plinth's shadow
    // a wider frame for one-house-per-row layouts: more of the terrace and the sky either side
    streetwide: { az: 90, el: 7, size: [360, 260], pad: 0,
      fit: () => [...boxCorners({ x: -58, y: -T, w: 162, d: T + 30 }, 0, WALL_TOP + 16)] },
    inside: { az: 242, el: 16, size: [300, 380], pad: 6,
      fit: () => [...boxCorners({ x: WALL_L, y: -66, w: WALL_R - WALL_L, d: 52 }, Z0 - 2, Z0), ...boxCorners({ x: WALL_L, y: -T - 2, w: WALL_R - WALL_L, d: T + 2 }, 0, WALL_TOP + 2)] },
  };
  let camCache = {}, camCount = 0;
  // over: { az, el } turns a named camera (refitted to its frame). With { scale, size, focus } as well it's a fixed
  // camera: the same scale at every angle, with the world point `focus` at the centre of `size` (for orbiting a model).
  function camera(name, over) {
    const def = CAMS[name];
    const az = over?.az ?? def.az, el = over?.el ?? def.el;
    const key = `${name}:${az.toFixed(2)}:${el.toFixed(2)}` + (over?.scale ? `:${over.scale}:${over.size}:${over.focus}` : "");
    if (camCache[key]) return camCache[key];
    if (++camCount > 600) { camCache = {}; camCount = 1; } // dragging a camera round makes many angles: don't keep them all
    let P, size = def.size;
    if (over?.scale) {
      size = over.size; const f = iso(over.focus, { origin: [0, 0], scale: over.scale, azimuth: az, elevation: el });
      P = { origin: [size[0] / 2 - f[0], size[1] / 2 - f[1]], scale: over.scale, azimuth: az, elevation: el };
    } else P = fitProjection(def.fit(), def.size[0], def.size[1], { pad: def.pad, azimuth: az, elevation: el });
    const c = build(name, P, size, az);
    camCache[key] = c;
    return c;
  }
  // a camera made from a projection; shifted() makes the same camera with the world moved by an offset (an exploded part
  // keeps its exact drawing and moves through the world)
  function build(name, P, size, az) {
    const c = { name, P, size, KR: cameraOf(P).k, vd: [Math.cos(az * R), Math.sin(az * R)], az };
    c.at = (p) => iso(p, P);
    c.seg = (a, b) => segment(a, b, P);
    c.poly = (pts) => pathOf(pts.map(c.at), true);
    c.slab = (plan, z, h, style, steps = 2, bevel = 0) => solidSvg(slabOf({ r: 0, ...plan }, z, h, P, steps, bevel), style);
    c.solid = (ring, z0, z1, style) => solidSvg(extrude(ring, z0, z1 - z0, P), style);
    c.cyl = (x, y, r, z, h, style, steps = 16, bevel = 0) => solidSvg(cylinder(x, y, r, z, h, P, steps, bevel), style);
    c.circle = (p, r, cls) => { const [x, y] = c.at(p); return `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * c.KR).toFixed(2)}"/>`; };
    c.ball = (p, r) => { const [x, y] = c.at(p), q = r * c.KR; return `<g class="kk-ball"><circle class="iso-fill" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${q.toFixed(2)}"/><circle class="kk-shine" cx="${(x - q * 0.3).toFixed(1)}" cy="${(y - q * 0.32).toFixed(1)}" r="${(q * 0.38).toFixed(2)}"/><circle class="iso-line" data-tone="mid" fill="none" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${q.toFixed(2)}"/></g>`; };
    // text lying on a vertical plane: dir is the world direction the text runs in
    c.text = (o, dir, str, size, cls = "", tone = "hi") => {
      if (!c.facing([-dir[1], dir[0]])) return "";
      const a = c.at(o), b = c.at([o[0] + dir[0], o[1] + dir[1], o[2]]), d = c.at([o[0], o[1], o[2] - 1]);
      const m = `matrix(${(b[0] - a[0]).toFixed(4)} ${(b[1] - a[1]).toFixed(4)} ${(d[0] - a[0]).toFixed(4)} ${(d[1] - a[1]).toFixed(4)} ${a[0].toFixed(2)} ${a[1].toFixed(2)})`;
      return `<text class="iso-face-text kk-text ${cls}" data-tone="${tone}" transform="${m}" font-size="${size}" text-anchor="middle">${String(str).replace(/[<&>"]/g, "")}</text>`;
    };
    c.facing = (n) => n[0] * c.vd[0] + n[1] * c.vd[1] > 0;
    return c;
  }
  function shifted(c, off) {
    const a = iso([0, 0, 0], c.P), b = iso(off, c.P);
    return build(c.name, { ...c.P, origin: [c.P.origin[0] + b[0] - a[0], c.P.origin[1] + b[1] - a[1]] }, c.size, c.az);
  }

  // ---------- swatches and templates ----------
  const SW = {
    // cosy and saturated, still tasteful: doors are the jewels, walls are warm pastels and fired brick
    door: { ink: "#2b3352", teal: "#1d8088", oxblood: "#9a2f36", sage: "#5f8f5a", chalk: "#f5f1e8", yellow: "#f4c430", clay: "#d9744a", dusk: "#4f6fb3",
      cobalt: "#2f5fc4", emerald: "#1e8a5f", coral: "#ee6b57", plum: "#7a3f7f" },
    wall: { slate: "#5b6b8c", plaster: "#f3efe6", cream: "#f6e7c8", terracotta: "#d0714f", sage: "#9cc3a0", charcoal: "#3c4150",
      peach: "#f4c3a1", butter: "#f5dc8a", mint: "#bfe3cf", sky: "#b8d6f0", rose: "#eab3b8" },
    frame: { cream: "#ece6d9", white: "#fbfaf7", black: "#1d1c1b", oak: "#7a6650" },
    finish: { brass: "#c9a24a", black: "#2b2a29", chrome: "#c5cad1", copper: "#b8734d" },
    stone: { pale: "#d9d6cf", warm: "#c9bda9", grey: "#a9acae", dark: "#5d5f63" },
    mat: { coir: "#8f6c45", charcoal: "#3d3c3b", moss: "#55704d", brick: "#8c3d2f" },
    rug: { madder: "#8a3b2e", indigo: "#34466e", olive: "#6b6a3a", sand: "#c9b48c" },
    glow: { amber: "#ffb547", warm: "#ffd49a", honey: "#ffc861" },
    sign: { walnut: "#5a3d2b", ink: "#22252f", cream: "#efe7d6", brass: "#c9a24a", sage: "#6d7f63", red: "#8d3a2f" },
    roof: { slate: "#56606f", terracotta: "#c45a3d", charcoal: "#3a3d44", moss: "#5f7a52", sand: "#c9ab82" },
  };
  const MATERIALS = { painted: "Painted wood", oak: "Solid oak", pine: "Pine", teak: "Teak", walnut: "Walnut", steel: "Steel", copper: "Copper-clad", glass: "Glass panel" };
  const TEMPLATES = {
    porch: { label: "Porch light", wall: { style: "siding", color: "slate" }, porch: { steps: 2, color: "grey" }, frame: { style: "classic", color: "cream" },
      leaf: { style: "panel4", color: "ink" }, material: "painted", handle: { style: "knob" }, knocker: "ring", bell: "none", lantern: "hex",
      finish: "brass", mat: "coir", rug: "madder", glow: "amber", sign: { style: "board", color: "walnut" }, roof: "slate", prop: "cat", details: { window: true, postbox: true, pots: 1 }, name: "" },
    front: { label: "Front door", wall: { style: "siding", color: "plaster" }, porch: { steps: 2, color: "pale" }, frame: { style: "classic", color: "white" },
      leaf: { style: "panel4", color: "teal" }, material: "oak", handle: { style: "knob" }, knocker: "ring", bell: "round", lantern: "hex",
      finish: "brass", mat: "coir", rug: "indigo", glow: "warm", sign: { style: "plate", color: "brass" }, roof: "terracotta", prop: "plant", details: { window: true, postbox: false, pots: 2 }, name: "" },
    bell: { label: "Doorbell", wall: { style: "plaster", color: "cream" }, porch: { steps: 1, color: "warm" }, frame: { style: "plain", color: "black" },
      leaf: { style: "glazed", color: "chalk" }, material: "glass", handle: { style: "lever" }, knocker: "none", bell: "round", lantern: "globe",
      finish: "black", mat: "charcoal", rug: "sand", glow: "honey", sign: { style: "painted", color: "ink" }, roof: "charcoal", prop: "plant", details: { window: true, postbox: true, pots: 2 }, name: "" },
  };
  const pick = (set, key) => SW[set][key] ?? key;
  const tint = (color, body, cls = "") => `<g class="kk-tint ${cls}" style="--c:${color}">${body}</g>`;
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return 0.299 * r + 0.587 * g + 0.114 * b > 150; };

  // ---------- outside: ground, steps, mat, letters ----------
  function ground(c) {
    const PL = { x: -30, y: -18, w: 116, d: 54, r: 3 };
    const joints = [];
    for (const x of [-18, -6, 62, 74]) joints.push(lineOnTop([x, 0], [x, PL.y + PL.d], 0, c.P));
    for (const x of [6, 18, 30, 42, 50]) joints.push(lineOnTop([x, 30], [x, PL.y + PL.d], 0, c.P));
    joints.push(lineOnTop([PL.x, 30], [PL.x + PL.w, 30], 0, c.P));
    return `<path class="iso-halo" d="${haloOf(PL, -7, 7, c.P)}"/>` + tint(pick("stone", "grey"), c.slab(PL, -7, 7, { tone: "mid" }, 6, 1.2) + lineSvg(joints.join(""), { tone: "faint" }), "kk-ground");
  }
  function steps(c, spec) {
    const n = Math.max(1, Math.min(3, spec.porch.steps));
    const deep = n === 1 ? [16] : n === 2 ? [26, 14] : [32, 21, 11];
    const out = [];
    for (let i = 0; i < n; i++) out.push(c.slab({ x: -14 + i * 3, y: 0, w: W + 28 - i * 6, d: deep[i], r: 1 }, (Z0 / n) * i, Z0 / n, { tone: "mid" }, 3, 1));
    return tint(pick("stone", spec.porch.color), out.join(""), "kk-steps");
  }
  function mat(c, spec) {
    const MAT = { x: 6, y: 2, w: W - 12, d: 10, r: 1 };
    return tint(pick("mat", spec.mat), c.slab(MAT, Z0, 0.8, { tone: "lo", crease: "none" }, 2) + lineSvg(planOutline(insetPlan(MAT, 1.4), Z0 + 0.8, c.P, 2), { tone: "faint" }), "kk-mat");
  }
  function envelope(c, cx, cy, a, z, cls = "kk-letter") {
    const w = 8, d = 5.2, co = Math.cos(a), si = Math.sin(a);
    const pt = (u, v) => [cx + u * co - v * si, cy + u * si + v * co];
    const top = z + 0.3;
    const flap = pathOf([pt(-w / 2, -d / 2), pt(0, 0.4), pt(w / 2, -d / 2)].map(([x, y]) => c.at([x, y, top])));
    return `<g class="${cls}">${c.solid([pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)], z, top, { tone: "mid", crease: "none" })}${lineSvg(flap, { tone: "lo" })}</g>`;
  }
  // never a count and never a name; at most three are drawn
  function letters(c, n) {
    const spots = [[14, 6, 0.18], [26, 7.5, -0.22], [20, 4, 0.05]];
    return spots.slice(0, Math.min(3, n)).map(([x, y, a], i) => envelope(c, x, y, a, Z0 + 0.8 + i * 0.25)).join("");
  }
  function slip(c, st) {
    const p = st.slip;
    if (p == null || p <= 0 || p >= 1) return "";
    return `<g class="kk-slip">${envelope(c, W / 2 - 2, 16 - 11.5 * p, 0.05 - 0.1 * p, Z0 + 0.9 + 1.5 * Math.sin(Math.PI * p))}</g>`;
  }

  // ---------- the wall, its front-face texture and trim ----------
  function wallBlocks(c, spec, { texture = true, wide = false } = {}) {
    const out = [];
    const SPLIT = DOOR_TOP + 6;
    const WALL_L = wide ? -70 : -26, WALL_R = wide ? 126 : 82; // a terrace runs past the edges of the picture
    out.push(c.slab({ x: WALL_L, y: -T, w: -WALL_L, d: T }, 0, SPLIT, { tone: "hi" }, 1));
    out.push(c.slab({ x: W, y: -T, w: WALL_R - W, d: T }, 0, SPLIT, { tone: "hi" }, 1));
    out.push(c.slab({ x: 0, y: -T, w: W, d: T }, DOOR_TOP, SPLIT - DOOR_TOP, { tone: "hi" }, 1));
    out.push(c.slab({ x: WALL_L, y: -T, w: WALL_R - WALL_L, d: T }, SPLIT, WALL_TOP - SPLIT, { tone: "hi" }, 1));
    out.push(c.slab({ x: WALL_L - 1.2, y: -T - 1.2, w: WALL_R - WALL_L + 2.4, d: T + 2.4, r: 0.6 }, WALL_TOP, 2.4, { tone: "hi" }, 2, 0.6));
    if (texture) {
      const lines = [];
      const edge = spec.frame.style === "plain" ? 2 : 6;
      // texture stops at the window opening too (the window is drawn over it)
      const rows = (z, fn) => (z < SPLIT ? [[WALL_L, -edge], [W + edge, WALL_R]] : [[WALL_L, WALL_R]]).forEach(fn);
      if (spec.wall.style === "siding") {
        for (let z = 8; z < WALL_TOP; z += 8) if (z !== SPLIT) rows(z, ([a, b]) => lines.push(c.seg([a, 0, z], [b, 0, z])));
      } else if (spec.wall.style === "brick") {
        for (let z = 4, row = 0; z < WALL_TOP; z += 4, row++) {
          if (z !== SPLIT) rows(z, ([a, b]) => lines.push(c.seg([a, 0, z], [b, 0, z])));
          rows(z, ([a, b]) => { for (let x = a + (row % 2 ? 4.5 : 9); x < b - 1; x += 9) lines.push(c.seg([x, 0, z - 4], [x, 0, z])); });
        }
      }
      out.push(lineSvg(lines.join(""), { tone: "faint" }));
      out.push(c.slab({ x: WALL_L, y: 0, w: -WALL_L - 14, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
      out.push(c.slab({ x: W + 14, y: 0, w: WALL_R - W - 14, d: 1.2 }, 0, 6, { tone: "mid" }, 1));
    }
    return tint(pick("wall", spec.wall.color), out.join(""), "kk-wall");
  }
  // Roofs, built from solids so they get the same shading as everything else:
  //   tiles  - clay tile courses: each course is a slab stepped in from both eaves, so the roof is a real stepped mass
  //            with lit tops, shaded fronts and a stepped gable end; tile joints run edge to edge on each course
  //   slate  - the same idea in thinner, more numerous grey courses with a lead ridge
  //   parapet- no pitch: the facade rises into a parapet with a cornice band and coping (a townhouse roof)
  function roof(c0, spec, { wide = false } = {}, part = (name, fn) => fn(c0)) {
    const style = spec.roofStyle ?? "tiles";
    const c = c0;
    const L = wide ? -72 : WALL_L - 4, R = wide ? 128 : WALL_R + 4;
    if (style === "parapet") {
      const out = [], D = 46, wallc = pick("wall", spec.wall.color), deep = !wide; // one house for every camera: the street sees the same deck and chimney, just from straight on
      if (deep) {
        // the house has depth and is closed all round: side walls run back to a back wall, and a roof deck sits behind
        // the parapet. Each part names its middle (the last argument) so the parts can be drawn far to near from any side.
        out.push(part("side wall", (c) => tint(wallc, c.slab({ x: WALL_R - 4, y: -T - D, w: 4, d: D }, 0, WALL_TOP, { tone: "hi" }, 1)), [WALL_R - 2, -T - D / 2, WALL_TOP / 2]));
        out.push(part("right parapet", (c) => tint(wallc, c.slab({ x: WALL_R - 4, y: -T - D, w: 4, d: D }, WALL_TOP, 16, { tone: "hi" }, 1)), [WALL_R - 2, -T - D / 2, WALL_TOP + 8]));
        out.push(part("left wall", (c) => tint(wallc, c.slab({ x: WALL_L, y: -T - D, w: 4, d: D }, 0, WALL_TOP, { tone: "hi" }, 1)), [WALL_L + 2, -T - D / 2, WALL_TOP / 2]));
        out.push(part("back wall", (c) => tint(wallc, c.slab({ x: WALL_L + 4, y: -T - D, w: WALL_R - WALL_L - 8, d: 4 }, 0, WALL_TOP, { tone: "hi" }, 1)), [(WALL_L + WALL_R) / 2, -T - D + 2, WALL_TOP / 2]));
        out.push(part("roof deck", (c) => tint("#6f6a64", c.slab({ x: WALL_L, y: -T - D, w: WALL_R - WALL_L - 4, d: D }, WALL_TOP - 1, 1, { tone: "mid", crease: "none" }, 1)), [(WALL_L + WALL_R - 4) / 2, -T - D / 2, WALL_TOP - 0.5]));
        out.push(part("back parapet", (c) => tint(wallc, c.slab({ x: WALL_L, y: -T - D, w: WALL_R - WALL_L, d: 4 }, WALL_TOP, 16, { tone: "hi" }, 1)), [(WALL_L + WALL_R) / 2, -T - D + 2, WALL_TOP + 8]));
        out.push(part("left parapet", (c) => tint(wallc, c.slab({ x: WALL_L, y: -T - D, w: 4, d: D + T }, WALL_TOP, 16, { tone: "hi" }, 1)), [WALL_L + 2, -(T + D) / 2, WALL_TOP + 8]));
        // on the roof: a chimney stack, a skylight, two planters
        out.push(part("chimney", (c) => tint("#a35f46", c.slab({ x: WALL_R - 26, y: -T - 30, w: 12, d: 9 }, WALL_TOP, 30, { tone: "hi" }, 1, 0.4) + c.slab({ x: WALL_R - 26.8, y: -T - 30.8, w: 13.6, d: 10.6 }, WALL_TOP + 30, 1.8, { tone: "hi" }, 1, 0.4)) +
          tint("#b07357", c.cyl(WALL_R - 22.5, -T - 25.5, 1.4, WALL_TOP + 31.8, 4.2, { tone: "mid" }, 10) + c.cyl(WALL_R - 17.5, -T - 25.5, 1.4, WALL_TOP + 31.8, 3.4, { tone: "mid" }, 10)), [WALL_R - 20, -T - 25.5, WALL_TOP + 17]));
        out.push(part("skylight", (c) => tint("#e9e4d8", c.slab({ x: 6, y: -T - 32, w: 22, d: 14 }, WALL_TOP, 5, { tone: "hi" }, 1, 0.4)) + `<g class="kk-glass">${c.slab({ x: 8, y: -T - 30, w: 18, d: 10 }, WALL_TOP + 5, 1.4, { tone: "mid", crease: "none" }, 1)}</g>`, [17, -T - 25, WALL_TOP + 3]));
        out.push(part("roof planters", (c) => [[-14, -T - 12], [40, -T - 38]].map(([px, py]) => `<g class="kk-plant">${tint("#b06a46", c.slab({ x: px, y: py, w: 12, d: 6 }, WALL_TOP, 6, { tone: "mid" }, 1, 0.3))}${tint("#5aa552", c.ball([px + 3, py + 3, WALL_TOP + 9], 3.4) + c.ball([px + 8, py + 3, WALL_TOP + 10], 3.8))}</g>`).join(""), [13, -T - 25, WALL_TOP + 5]));
      }
      // the front: a thin parapet over a cornice band, and its coping
      out.push(part("parapet", (c) => tint(wallc, c.slab({ x: L + 4, y: -5, w: R - L - 8, d: 5 }, WALL_TOP, 16, { tone: "hi" }, 1)), [(L + R) / 2, -2.5, WALL_TOP + 8]));
      out.push(part("cornice", (c) => tint("#f1ece1", c.slab({ x: L + 2, y: -T - 1, w: R - L - 4, d: T + 4.6, r: 0.6 }, WALL_TOP - 3, 4.4, { tone: "hi" }, 2, 0.6) +
        c.slab({ x: L + 2.6, y: -T + 3, w: R - L - 5.2, d: T - 0.6, r: 0.4 }, WALL_TOP - 5.2, 2.2, { tone: "hi" }, 2, 0.4) +
        c.slab({ x: L + 3, y: -6, w: R - L - 6, d: 7.6, r: 0.6 }, WALL_TOP + 16, 2.6, { tone: "hi" }, 2, 0.6)), [(L + R) / 2, -T / 2, WALL_TOP]));
      if (!deep) {
        const cx = wide ? W + 26 : WALL_R - 18;
        out.push(part("chimney", (c) => tint("#a35f46", c.slab({ x: cx, y: -T / 2 - 4, w: 9, d: 8 }, WALL_TOP + 10, 24, { tone: "hi" }, 1, 0.4) + c.slab({ x: cx - 0.8, y: -T / 2 - 4.8, w: 10.6, d: 9.6 }, WALL_TOP + 34, 1.6, { tone: "hi" }, 1, 0.4)), [cx + 4.5, -T / 2, WALL_TOP + 22]));
      }
      return `<g class="kk-roofg">${out.join("")}</g>`;
    }
    const slate = style === "slate";
    const n = slate ? 11 : 8, zE = WALL_TOP + 2.4, H = slate ? 34 : 38, dz = H / n;
    const yF = 4.5, yB = -T - 4.5, yR = -T / 2, step = (yF - yR) / n;
    const out = [];
    const cx = wide ? W + 26 : WALL_R - 20;
    const courses = [];
    for (let k = 0; k < n; k++) {
      const y0 = yB + step * k, y1 = yF - step * k, z = zE + dz * k;
      courses.push(c.slab({ x: L, y: y0, w: R - L, d: y1 - y0 }, z, dz * 1.02, { tone: "hi", crease: "lo" }, 1, slate ? 0 : 0.35));
      // tile joints on the course's front face, edge to edge, offset every other course
      const j = [], gap = slate ? 7 : 9;
      for (let x = L + (k % 2 ? gap / 2 : gap); x < R - 1; x += gap) j.push(c.seg([x, y1, z + 0.2], [x, y1, z + dz]));
      courses.push(lineSvg(j.join(""), { tone: "lo" }));
    }
    const ridge = slate ? tint("#6f747b", c.slab({ x: L, y: yR - 1.6, w: R - L, d: 3.2, r: 1 }, zE + H, 2.2, { tone: "hi" }, 2, 0.4))
      : c.slab({ x: L, y: yR - 2, w: R - L, d: 4, r: 1.6 }, zE + H, 2.6, { tone: "hi", crease: "lo" }, 3, 0.5);
    const body = tint(pick("roof", spec.roof ?? (slate ? "slate" : "terracotta")), courses.join("") + ridge);
    // fascia and gutter along the front eave
    const gutter = tint("#2d3036", c.slab({ x: L - 0.6, y: yF - 0.2, w: R - L + 1.2, d: 1.8, r: 0.6 }, zE - 2.6, 2.4, { tone: "mid" }, 2, 0.3));
    // the chimney stack stands on the ridge, drawn after the courses
    const stack = tint("#8a5a46", c.slab({ x: cx, y: yR - 4, w: 9, d: 8 }, zE + H - 2, 18, { tone: "hi" }, 1, 0.4) + c.slab({ x: cx - 0.8, y: yR - 4.8, w: 10.6, d: 9.6 }, zE + H + 16, 1.6, { tone: "hi" }, 1, 0.4)) +
      tint("#9c6a4e", c.cyl(cx + 2.6, yR, 1.3, zE + H + 17.6, 4.2, { tone: "mid" }, 10) + c.cyl(cx + 6.4, yR, 1.3, zE + H + 17.6, 3.4, { tone: "mid" }, 10));
    out.push(body, gutter, stack);
    return `<g class="kk-roofg">${part("roof", () => out.join(""), [28, -T / 2, WALL_TOP + 20])}</g>`;
  }
  function architrave(c, spec, face = 0, dir = 1) {
    // dir 1: on the outer face (y >= 0); dir -1: on the inner face (y <= -T)
    const y0 = dir > 0 ? face : face - 2;
    const out = [];
    if (spec.frame.style === "plain" && dir > 0) {
      out.push(c.slab({ x: -2, y: face, w: 2, d: 1.4 }, Z0, H + 2, { tone: "hi" }, 1, 0.3));
      out.push(c.slab({ x: W, y: face, w: 2, d: 1.4 }, Z0, H + 2, { tone: "hi" }, 1, 0.3));
      out.push(c.slab({ x: -2, y: face, w: W + 4, d: 1.4 }, DOOR_TOP, 2, { tone: "hi" }, 1, 0.3));
    } else {
      out.push(c.slab({ x: -6, y: y0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi" }, 1, 0.5));
      out.push(c.slab({ x: W, y: y0, w: 6, d: 2 }, Z0, H + 6, { tone: "hi" }, 1, 0.5));
      out.push(c.slab({ x: -7, y: y0, w: W + 14, d: 2 }, DOOR_TOP, 6, { tone: "hi" }, 1, 0.5));
      if (dir > 0) {
        out.push(c.slab({ x: -6.6, y: face, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi" }, 1, 0.4));
        out.push(c.slab({ x: W - 0.6, y: face, w: 7.2, d: 2.6 }, Z0, 9, { tone: "hi" }, 1, 0.4));
        out.push(c.slab({ x: -9, y: face, w: W + 18, d: 4 }, DOOR_TOP + 6, 2.6, { tone: "hi" }, 1, 0.6));
      }
    }
    return tint(pick("frame", spec.frame.color), out.join(""), "kk-frame");
  }

  // The sign above the door: the name, in the owner's chosen style. Also used as a visitor's calling card.
  function signParts(spec) {
    const text = (spec.name || "Home").slice(0, 10);
    const w = Math.max(24, text.length * 4.3 + 12);
    return { text, w, color: pick("sign", spec.sign.color), style: spec.sign.style };
  }
  function sign(c, spec) {
    const s = signParts(spec);
    const x0 = W / 2 - s.w / 2, z0 = DOOR_TOP + 9.5, h = 11; // clear of a parapet roof's cornice above
    const ink = s.style === "painted" ? pick("wall", spec.wall.color) : s.color;
    const textTone = light(ink) ? "kk-on-light" : "kk-on-dark";
    let body = "";
    if (s.style === "board") {
      body = tint(s.color, c.slab({ x: x0, y: 0, w: s.w, d: 1.8 }, z0, h, { tone: "mid" }, 1, 0.5) +
        c.slab({ x: x0 + 3, y: 1.8, w: 1.4, d: 0.6 }, z0 + 1, h - 2, { tone: "lo", crease: "none" }, 1) + c.slab({ x: x0 + s.w - 4.4, y: 1.8, w: 1.4, d: 0.6 }, z0 + 1, h - 2, { tone: "lo", crease: "none" }, 1));
      body += c.text([W / 2, 1.85, z0 + 3.3], [1, 0, 0], s.text, 6, textTone);
    } else if (s.style === "plate") {
      body = tint(s.color, c.slab({ x: x0 + 2, y: 0, w: s.w - 4, d: 0.7 }, z0 + 1, h - 2, { tone: "mid" }, 2, 0.4));
      body += dotsSvg([c.at([x0 + 4, 0.7, z0 + h - 2.6]), c.at([x0 + s.w - 4, 0.7, z0 + h - 2.6]), c.at([x0 + 4, 0.7, z0 + 2.6]), c.at([x0 + s.w - 4, 0.7, z0 + 2.6])], { size: 0.45, tone: "lo" });
      body += c.text([W / 2, 0.75, z0 + 3.4], [1, 0, 0], s.text, 5.6, textTone);
    } else {
      body = `<g class="kk-painted-sign" style="--sc:${s.color}">${c.text([W / 2, 0.05, z0 + 3.2], [1, 0, 0], s.text, 7, "kk-painted")}</g>`;
    }
    return `<g class="kk-sign-${s.style}">${body}</g>`;
  }
  // the visitor's sign, standing on the top step facing the door (seen from inside)
  function calling(c, vspec) {
    if (!vspec) return "";
    const s = signParts(vspec);
    const w = Math.min(s.w, 40), x0 = W / 2 - w / 2, y = 9, z0 = Z0 + 4, h = 10;
    const out = [];
    out.push(tint(pick("finish", "black"), c.slab({ x: x0 + 3, y: y + 1, w: 1, d: 1 }, Z0, 5, { tone: "lo" }, 1) + c.slab({ x: x0 + w - 4, y: y + 1, w: 1, d: 1 }, Z0, 5, { tone: "lo" }, 1)));
    out.push(tint(s.style === "painted" ? "#efe7d6" : s.color, c.slab({ x: x0, y, w, d: 1.6 }, z0, h, { tone: "mid" }, 1, 0.4)));
    const ink = s.style === "painted" ? "#efe7d6" : s.color;
    out.push(c.text([W / 2, y - 0.05, z0 + 3], [-1, 0, 0], s.text, 6, light(ink) ? "kk-on-light" : "kk-on-dark"));
    return `<g class="kk-visitor">${out.join("")}</g>`;
  }

  // ---------- lights, bell, props ----------
  function bell(c, spec) {
    if (spec.bell === "none") return "";
    const x0 = W + 9.5;
    return tint(pick("finish", spec.finish), c.slab({ x: x0, y: 0, w: 5, d: 1 }, 50, 9, { tone: "mid" }, 1, 0.3)) +
      `<g class="kk-bell">${c.circle([x0 + 2.5, 1.2, 54.5], 1.6, "kk-bell-push")}${c.circle([x0 + 2.5, 1.2, 54.5], 1.6, "iso-line kk-bell-ring")}</g>`;
  }
  function lantern(c, spec) {
    if (spec.lantern === "none") return "";
    const x = W + 22, y = 9, out = [], metal = [];
    metal.push(c.slab({ x: x - 3, y: 0, w: 6, d: 1.4 }, 86, 14, { tone: "mid" }, 1, 0.3));
    metal.push(c.slab({ x: x - 1, y: 1.4, w: 2, d: y - 1.4 }, 96, 2, { tone: "mid" }, 1));
    out.push(`<path class="kk-pool" d="${c.poly([[x - 16, 0, 66], [x + 14, 0, 66], [x + 14, 0, 100], [x - 16, 0, 100]])}"/>`);
    if (spec.lantern === "globe") {
      metal.push(c.cyl(x, y, 0.5, 89, 7, { tone: "mid", crease: "none" }, 8));
      metal.push(c.cyl(x, y, 2.4, 88, 1.4, { tone: "mid" }, 14));
      out.push(tint(pick("finish", spec.finish), metal.join("")));
      out.push(`<g class="kk-glass">${c.circle([x, y, 82.5], 5.6, "iso-fill")}${c.circle([x - 1.6, y, 84.6], 1.6, "kk-shine")}${c.circle([x, y, 82.5], 5.6, "iso-line")}</g>`);
      return out.join("");
    }
    metal.push(c.cyl(x, y, 0.5, 92.4, 3.6, { tone: "mid", crease: "none" }, 8));
    metal.push(c.cyl(x, y, 6.6, 90, 2.4, { tone: "mid" }, 6, 0.3));
    out.push(tint(pick("finish", spec.finish), metal.join("")));
    out.push(`<g class="kk-glass">${c.cyl(x, y, 5, 76, 14, { tone: "hi" }, 6)}</g>`);
    const mull = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (c.facing([Math.cos(a), Math.sin(a)]) && depthOf([Math.cos(a), Math.sin(a), 0], c.P) > 0.1) mull.push(c.seg([x + 5 * Math.cos(a), y + 5 * Math.sin(a), 76], [x + 5 * Math.cos(a), y + 5 * Math.sin(a), 90]));
    }
    out.push(tint(pick("finish", spec.finish), lineSvg(mull.join(""), { tone: "mid" }) + c.cyl(x, y, 5.6, 74.4, 1.6, { tone: "mid" }, 6) + c.cyl(x, y, 1.6, 71.8, 2.6, { tone: "mid" }, 8)));
    return out.join("");
  }
  // one small time-of-day prop on the top step: a cat curled up at night, a potted plant by day
  function prop(c, spec, st) {
    if (!spec.prop || spec.prop === "none") return "";
    const x = -8, y = 8, z = Z0;
    if (st.night && spec.prop === "cat") {
      const k = 2, tail = st.cat ?? 0, tp = [];
      for (let i = 0; i <= 10; i++) { const a = (-0.3 + i * 0.17) * Math.PI + tail * Math.sin((i / 10) * Math.PI) * 0.5; tp.push(c.at([x + 4.8 * k * Math.cos(a), y + 3.6 * k * Math.sin(a), z + 0.9 * k])); }
      return `<g class="kk-cat" data-cat>${tint("#3a3330", c.solid(circleRing(x, y, 4 * k, 22).map(([px, py]) => [px, (py - y) * 0.78 + y]), z, z + 2.6 * k, { tone: "mid", crease: "none" }) +
        c.cyl(x + 2.6 * k, y + 1.8 * k, 1.9 * k, z + 0.8 * k, 2.4 * k, { tone: "mid", crease: "none" }, 16) +
        c.solid([[x + 1.4 * k, y + 2.2 * k], [x + 2.2 * k, y + 1.6 * k], [x + 1.9 * k, y + 2.6 * k]], z + 3.2 * k, z + 4.6 * k, { tone: "mid", crease: "none" }) +
        c.solid([[x + 3.4 * k, y + 2.4 * k], [x + 4 * k, y + 1.6 * k], [x + 4.1 * k, y + 2.6 * k]], z + 3.2 * k, z + 4.6 * k, { tone: "mid", crease: "none" }) +
        `<path class="iso-line" data-tone="hi" d="${pathOf(tp)}" style="stroke-width:2.4"/>`)}</g>`;
    }
    if (spec.prop === "plant" || spec.prop === "cat") {
      return `<g class="kk-plant">${tint("#b06a46", c.cyl(x, y, 3, z, 5.2, { tone: "mid" }, 16, 0.3) + c.cyl(x, y, 3.4, z + 5.2, 0.9, { tone: "mid" }, 16))}` +
        tint("#5aa552", c.ball([x - 1.6, y, z + 9], 2.6) + c.ball([x + 1.7, y + 0.4, z + 10.2], 2.9) + c.ball([x, y - 0.6, z + 12.6], 2.5)) + `</g>`;
    }
    return "";
  }

  // ---------- house details: a sash window, a post box, pots, a street lamp ----------
  const WIN = { x0: -22.5, x1: -9.5, z0: 44, z1: 92 };
  // the window seen from outside (face y = 0) or from the hall (face y = -T); its light follows the porch-light rule
  function windowPart(c, spec, inside = false) {
    if (!spec.details?.window) return "";
    const y = inside ? -T : 0, d = inside ? -1 : 1, { x0, x1, z0, z1 } = WIN;
    const out = [];
    // glass first (the sky or the room shows through it), then the frame, bars and sill over it
    out.push(`<g class="kk-glass kk-win${inside ? " kk-win-in" : ""}">${c.solid([[x0, y - d * 2], [x1, y - d * 2], [x1, y - d * 1.6], [x0, y - d * 1.6]], z0, z1, { tone: "mid", crease: "none" })}</g>`);
    const fr = [];
    const bar = (a, b, za, zb) => c.solid([[a, y - d * 1.6], [b, y - d * 1.6], [b, y + d * 0.4], [a, y + d * 0.4]].map(([px, py]) => [px, inside ? py : py]), za, zb, { tone: "hi" });
    fr.push(bar(x0 - 1.2, x0, z0, z1), bar(x1, x1 + 1.2, z0, z1), bar(x0 - 1.2, x1 + 1.2, z1, z1 + 1.4), bar(x0 - 1.2, x1 + 1.2, z0 - 0.4, z0));
    fr.push(bar(x0, x1, (z0 + z1) / 2 - 0.6, (z0 + z1) / 2 + 0.6), bar((x0 + x1) / 2 - 0.4, (x0 + x1) / 2 + 0.4, z0, z1));
    fr.push(c.slab(inside ? { x: x0 - 2, y: y - 3, w: x1 - x0 + 4, d: 3 } : { x: x0 - 2, y: y, w: x1 - x0 + 4, d: 2.6 }, z0 - 2.2, 1.8, { tone: "hi" }, 1, 0.3));
    out.push(tint(pick("frame", spec.frame.color), fr.join("")));
    if (inside) {
      // curtains hang either side, on a rod
      const cur = (a, b) => c.solid([[a, y - 4.4], [b, y - 4.4], [b, y - 3.4], [a, y - 3.4]], z0 - 6, z1 + 4, { tone: "mid", crease: "none" });
      out.push(tint(pick("rug", spec.rug), cur(x0 - 5, x0 + 1.5) + cur(x1 - 1.5, x1 + 5)));
      out.push(tint(pick("finish", spec.finish), c.cyl(x0 - 6, y - 4, 0.5, z1 + 4, 0.8, { tone: "mid" }, 8) + c.solid([[x0 - 6, y - 4.2], [x1 + 6, y - 4.2], [x1 + 6, y - 3.6], [x0 - 6, y - 3.6]], z1 + 4, z1 + 4.8, { tone: "mid" })));
    } else {
      // a planter box under the window
      out.push(tint("#7a5a43", c.slab({ x: x0 - 1, y: 0, w: x1 - x0 + 2, d: 4 }, z0 - 9, 6.4, { tone: "mid" }, 1, 0.3)));
      out.push(tint("#5aa552", [0, 1, 2, 3].map((i) => c.ball([x0 + 1.5 + i * 3.4, 2, z0 - 1.8 + (i % 2) * 0.8], 1.9)).join("")));
    }
    return out.join("");
  }
  function postbox(c, spec) {
    if (!spec.details?.postbox) return "";
    const x = W + 17, z = 30;
    const body = c.slab({ x, y: 0, w: 12, d: 4 }, z, 13, { tone: "mid" }, 2, 0.4) + c.slab({ x: x - 0.6, y: 0, w: 13.2, d: 4.6, r: 0.6 }, z + 13, 1.4, { tone: "mid" }, 2, 0.4) +
      c.slab({ x: x + 2.5, y: 4, w: 7, d: 0.4 }, z + 9, 1.4, { tone: "lo", crease: "none" }, 1);
    return tint("#8d2f27", body, "kk-postbox");
  }
  function pots(c, spec) {
    const n = spec.details?.pots ?? 0;
    if (n < 2) return "";
    const x = W + 22, y = 8, z = 0;
    return `<g class="kk-plant">${tint("#9c6a4e", c.cyl(x, y, 3.6, z, 7, { tone: "mid" }, 16, 0.3) + c.cyl(x, y, 4, z + 7, 1, { tone: "mid" }, 16))}` +
      tint("#4e9a47", c.cyl(x, y, 0.5, z + 8, 6, { tone: "mid", crease: "none" }, 8) + c.ball([x, y, z + 17.5], 4.6)) + `</g>`;
  }
  function streetLamp(c, st) {
    const x = 76, y = 26;
    return `<g class="kk-streetlamp${st.night ? " kk-on" : ""}">${tint("#2d3036", c.cyl(x, y, 1.2, 0, 4, { tone: "mid" }, 12) + c.cyl(x, y, 0.6, 4, 118, { tone: "mid", crease: "none" }, 8) + c.cyl(x, y, 3.4, 128, 1.4, { tone: "mid" }, 12))}` +
      `<g class="kk-glass">${c.cyl(x, y, 2.6, 121, 7, { tone: "hi" }, 12)}</g></g>`;
  }

  // ---------- the hall, seen from inside: a lived-in room, so it reads as home ----------
  function hallSide(c, spec) {
    // the side wall on the far side of the hall (x = WALL_R), with a picture, a mirror over a console table and a lamp
    const out = [];
    const wallc = spec.interior ?? "#e9e1d3";
    out.push(tint(wallc, c.slab({ x: WALL_R, y: -66, w: 2, d: 66 - T }, 0, WALL_TOP, { tone: "hi" }, 1) +
      c.slab({ x: WALL_R - 0.6, y: -66, w: 0.6, d: 66 - T }, Z0, 30, { tone: "mid" }, 1) +
      lineSvg(c.seg([WALL_R - 0.6, -66, Z0 + 30], [WALL_R - 0.6, -T, Z0 + 30]), { tone: "lo" })));
    // framed picture
    out.push(tint("#3b2f28", c.slab({ x: WALL_R - 1, y: -30, w: 1, d: 12 }, 70, 16, { tone: "mid" }, 1, 0.3)));
    out.push(tint(pick("door", spec.leaf.color), c.slab({ x: WALL_R - 1.3, y: -28.6, w: 0.3, d: 9.2 }, 71.4, 13.2, { tone: "mid", crease: "none" }, 1)));
    // mirror over the console
    out.push(tint(pick("finish", spec.finish), c.slab({ x: WALL_R - 1, y: -56, w: 1, d: 14 }, 66, 26, { tone: "mid" }, 1, 0.3)));
    out.push(`<g class="kk-mirror">${c.slab({ x: WALL_R - 1.2, y: -55, w: 0.2, d: 12 }, 67, 24, { tone: "mid", crease: "none" }, 1)}</g>`);
    // console table, a bowl for keys and a lamp
    const leg = (x, y) => c.cyl(x, y, 0.7, Z0, 30, { tone: "mid", crease: "none" }, 8);
    out.push(tint("#6b4c36", leg(WALL_R - 8, -58) + leg(WALL_R - 8, -42) + leg(WALL_R - 1.5, -58) + leg(WALL_R - 1.5, -42) +
      c.slab({ x: WALL_R - 9, y: -60, w: 9, d: 20, r: 0.6 }, Z0 + 30, 1.8, { tone: "mid" }, 2, 0.4)));
    out.push(tint("#c9b48c", c.cyl(WALL_R - 4.5, -46, 2.6, Z0 + 31.8, 1.4, { tone: "mid" }, 16)));
    out.push(tint("#3d3c3b", c.cyl(WALL_R - 4.5, -55, 1.8, Z0 + 31.8, 1, { tone: "mid" }, 12) + c.cyl(WALL_R - 4.5, -55, 0.4, Z0 + 32.8, 9, { tone: "mid", crease: "none" }, 6)));
    out.push(`<g class="kk-lit">${c.cyl(WALL_R - 4.5, -55, 3.6, Z0 + 41.8, 5, { tone: "hi" }, 18)}</g>`);
    return out.join("");
  }
  function hallFurniture(c, spec) {
    // coats on hooks by the door, shoes on the floor, an umbrella stand and a tall plant
    const out = [];
    const coat = (x, color, len) => tint(color, c.solid([[x - 3, -T - 1], [x + 3, -T - 1], [x + 3.6, -T - 3.4], [x - 3.6, -T - 3.4]], 84 - len, 84, { tone: "mid" }) +
      c.solid([[x - 1.6, -T - 3.4], [x + 1.6, -T - 3.4], [x + 1.6, -T - 4.2], [x - 1.6, -T - 4.2]], 84 - len * 0.45, 83, { tone: "lo", crease: "none" }));
    // the coat rail sits between the door and the side wall, clear of the window
    out.push(tint(pick("frame", spec.frame.color), c.slab({ x: 60, y: -T - 0.8, w: 18, d: 0.8 }, 84, 3, { tone: "mid" }, 1, 0.3)));
    out.push(coat(64, "#5b6b7a", 34), coat(73, "#a2553a", 28));
    const shoe = (x, y, a, col) => { const co = Math.cos(a), si = Math.sin(a), pt = (u, v) => [x + u * co - v * si, y + u * si + v * co];
      return tint(col, c.solid([pt(-1.4, -3.4), pt(1.4, -3.4), pt(1.6, 3.4), pt(-1.6, 3.4)], Z0, Z0 + 2.2, { tone: "mid" })); };
    out.push(shoe(-6, -22, 0.2, "#3a2e28"), shoe(-2, -21, 0.05, "#3a2e28"), shoe(-16, -26, -0.3, "#c9c3b8"), shoe(-12.4, -26.6, -0.2, "#c9c3b8"));
    out.push(tint("#46505a", c.cyl(-20, -40, 3, Z0, 14, { tone: "mid" }, 16, 0.3)));
    out.push(tint("#2f3a46", c.cyl(-19, -40.4, 0.4, Z0 + 14, 9, { tone: "hi", crease: "none" }, 6)) + tint("#8d3a2f", c.cyl(-21, -39.4, 0.4, Z0 + 14, 7, { tone: "hi", crease: "none" }, 6)));
    out.push(`<g class="kk-plant">${tint("#e6e0d6", c.cyl(WALL_R - 8, -26, 4, Z0, 9, { tone: "mid" }, 16, 0.3))}${tint("#4f6f45", c.ball([WALL_R - 9, -26, Z0 + 15], 3.8) + c.ball([WALL_R - 6.5, -25, Z0 + 20], 3.4) + c.ball([WALL_R - 9, -27.5, Z0 + 24], 3))}</g>`);
    return out.join("");
  }

  // ---------- hallway (behind the door, for the porch view) ----------
  function hallBehind(c, spec) {
    const out = [];
    out.push(c.slab({ x: -16, y: -60, w: W + 26, d: 46 }, Z0 - 2, 2, { tone: "mid", crease: "none" }, 1));
    const boards = [];
    for (let x = -12; x < W + 10; x += 6) boards.push(lineOnTop([x, -60], [x, -T], Z0, c.P));
    out.push(lineSvg(boards.join(""), { tone: "faint" }));
    out.push(c.slab({ x: -16, y: -62, w: W + 26, d: 2 }, Z0, DOOR_TOP + 6, { tone: "mid" }, 1));
    out.push(c.slab({ x: 12, y: -60, w: 22, d: 1 }, 58, 28, { tone: "lo" }, 1));
    const RUG = { x: 9, y: -54, w: W - 18, d: 30, r: 1 };
    out.push(tint(pick("rug", spec.rug), c.slab(RUG, Z0, 0.6, { tone: "lo", crease: "none" }, 2)));
    out.push(`<g class="kk-lit">${c.cyl(38, -55, 4.4, Z0 + 36, 6, { tone: "hi" }, 20)}</g>`);
    out.push(c.cyl(38, -55, 0.5, Z0, 36, { tone: "lo", crease: "none" }, 8));
    return tint("#d8cfc0", out.join(""), "kk-hall");
  }

  // ---------- the leaf ----------
  const LAYOUT = {
    panel4: { panels: [[5, 19.5, 64, DOOR_TOP - 6], [24.5, 39, 64, DOOR_TOP - 6], [5, 19.5, Z0 + 6, 44], [24.5, 39, Z0 + 6, 44]], box: [49, 56], pivot: 87.2 },
    glazed: { panels: [[5, 19.5, Z0 + 6, 26], [24.5, 39, Z0 + 6, 26]], glass: [6, 38, 62, DOOR_TOP - 6], box: [30, 36], pivot: 52 },
    plank: { planks: true, box: [49, 56], pivot: 87.2 },
    flush: { grooves: [30, 80], box: [49, 56], pivot: 87.2 },
  };
  function leaf(c, spec, st) {
    const theta = st.theta ?? 0, co = Math.cos(theta), si = Math.sin(theta);
    const atL = (u, w) => [HX - u * co - w * si, HY - u * si + w * co];
    const P3 = (u, w, z) => [...atL(u, w), z];
    const box = (u0, u1, w0, w1) => [atL(u0, w0), atL(u1, w0), atL(u1, w1), atL(u0, w1)];
    const line = (pts, tone, closed = false) => `<path class="iso-line" data-tone="${tone}" d="${pathOf(pts.map(c.at), closed)}"/>`;
    const outward = [-si, co];
    const outer = c.facing(outward);
    const lay = LAYOUT[spec.leaf.style] ?? LAYOUT.panel4;
    const body = [], hw = [];
    body.push(c.solid(box(0, W, 0, t), Z0, DOOR_TOP, { tone: "hi", crease: "lo" }));
    const side = outer ? [t, t + 0.8] : [-0.8, 0];
    const wFace = outer ? t + 0.8 : -0.8;
    const faceW = outer ? t : 0;
    for (const [u0, u1, z0, z1] of lay.panels ?? []) {
      body.push(c.solid(box(u0, u1, side[0], side[1]), z0, z1, { tone: "hi", crease: "faint" }));
      body.push(line([P3(u0 + 1.8, wFace, z0 + 1.8), P3(u1 - 1.8, wFace, z0 + 1.8), P3(u1 - 1.8, wFace, z1 - 1.8), P3(u0 + 1.8, wFace, z1 - 1.8)], "faint", true));
    }
    if (lay.planks) for (let u = 7.3; u < W - 1; u += 7.3) body.push(line([P3(u, faceW, Z0), P3(u, faceW, DOOR_TOP)], "lo"));
    if (lay.grooves) for (const z of lay.grooves) body.push(line([P3(0, faceW, z), P3(W, faceW, z)], "faint"));
    let glass = "";
    if (lay.glass) {
      const [u0, u1, z0, z1] = lay.glass;
      glass = `<g class="kk-glass kk-pane">${c.solid(box(u0, u1, t * 0.3, t * 0.7), z0, z1, { tone: "mid", crease: "none" })}</g>` +
        line([P3((u0 + u1) / 2, faceW, z0), P3((u0 + u1) / 2, faceW, z1)], "mid") + line([P3(u0, faceW, (z0 + z1) / 2), P3(u1, faceW, (z0 + z1) / 2)], "mid") +
        line([P3(u0, faceW, z0), P3(u1, faceW, z0), P3(u1, faceW, z1), P3(u0, faceW, z1)], "mid", true);
    }
    const [b0, b1] = lay.box;
    if (!outer) {
      // inside face: knob, thumb turn, and the letterbox's inner cover (it lifts when someone knocks)
      hw.push(c.solid(box(37.2, 40.8, -0.7, 0), 49.4, 53.6, { tone: "mid" }));
      hw.push(c.ball(P3(39, -3, 51.5), 1.7));
      hw.push(c.solid(box(37.4, 40.6, -0.6, 0), 58, 61.4, { tone: "mid" }));
      hw.push(c.solid(box(38.5, 39.5, -1.8, -0.6), 58.6, 60.8, { tone: "mid" }));
      const lift = (st.knock ?? 0) * 0.6;
      hw.push(c.solid(box(13.5, 30.5, -0.9 - lift, -0.2), b0 + 0.6, b1 - 0.6, { tone: "mid" }));
      return tint(pick("door", spec.leaf.color), body.join("") + glass) + tint(pick("finish", spec.finish), hw.join(""));
    }
    hw.push(c.solid(box(13, 31, t, t + 0.6), b0, b1, { tone: "mid" }));
    hw.push(c.solid(box(14.2, 29.8, t + 0.6, t + 1.1), b0 + 1.6, b1 - 1.6, { tone: "mid", crease: "none" }));
    hw.push(c.solid(box(37.2, 40.8, t, t + 0.7), 49.4, 53.6, { tone: "mid" }));
    hw.push(c.solid(box(37.9, 40.1, t, t + 0.5), 44, 47, { tone: "mid" }));
    hw.push(line([P3(39, t + 0.5, 45), P3(39, t + 0.5, 46.2)], "hi"));
    if (spec.handle.style === "lever") {
      hw.push(c.solid(box(38.4, 39.6, t + 0.7, t + 2.4), 50.8, 52.2, { tone: "mid" }));
      hw.push(c.solid(box(32, 39.6, t + 2.4, t + 3.4), 50.8, 52.2, { tone: "mid" }));
    } else hw.push(c.ball(P3(39, t + 3, 51.5), 1.7));
    // closed: a small tag hangs on the door, "Back 7 am"
    let tag = "";
    if (st.closed) {
      const z = lay.glass ? 44 : 68;
      tag = `<g class="kk-tag">${c.solid(box(13, 31, t + 1.6, t + 2), z, z + 8, { tone: "hi" })}${line([P3(17, t + 1.8, z + 8), P3(22, t + 1.2, z + 12), P3(27, t + 1.8, z + 8)], "mid")}` +
        (theta === 0 ? c.text([HX - 22, HY + t + 2.05, z + 2.6], [1, 0, 0], st.backAt ?? "Back soon", 3.6, "kk-on-light") : "") + `</g>`;
    }
    if (spec.knocker === "ring") {
      const ku = W / 2, pv = lay.pivot;
      hw.push(c.solid(box(ku - 2.6, ku + 2.6, t, t + 1), pv - 1.2, pv + 8.8, { tone: "mid" }));
      hw.push(c.solid(box(ku - 0.9, ku + 0.9, t, t + 2.2), pv - 12, pv - 10, { tone: "mid" }));
      hw.push(c.solid(box(ku - 1.2, ku + 1.2, t + 1, t + 2.4), pv - 1, pv + 1, { tone: "mid" }));
      const phi = st.knock ?? 0, pivot = P3(ku, t + 1.9, pv);
      const e1 = [-co, -si, 0], e2 = [outward[0] * Math.sin(phi), outward[1] * Math.sin(phi), -Math.cos(phi)], r = 4.6;
      const cen = [pivot[0] + e2[0] * r, pivot[1] + e2[1] * r, pivot[2] + e2[2] * r];
      const ringAt = (rad, shift) => {
        const pts = [];
        for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); pts.push(c.at([cen[0] + rad * (ca * e1[0] + sa * e2[0]) - shift * outward[0], cen[1] + rad * (ca * e1[1] + sa * e2[1]) - shift * outward[1], cen[2] + rad * (ca * e1[2] + sa * e2[2])])); }
        return pathOf(pts, true);
      };
      hw.push(`<g class="kk-ring"><path class="kk-ring-back" fill-rule="evenodd" d="${ringAt(r + 0.95, 0.7)}${ringAt(r - 0.95, 0.7)}"/><path class="kk-ring-face" fill-rule="evenodd" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/><path class="iso-line" data-tone="mid" d="${ringAt(r + 0.95, 0)}${ringAt(r - 0.95, 0)}"/></g>`);
    }
    return tint(pick("door", spec.leaf.color), body.join("") + glass) + tint(pick("finish", spec.finish), hw.join("")) + (tag ? tint("#f4efe4", tag) : "");
  }
  function hinges(c, spec) {
    return tint(pick("finish", spec.finish), [22, 60, 96].map((z) => c.cyl(HX, HY, 0.9, z, 7, { tone: "mid", crease: "none" }, 10)).join(""));
  }
  // light from the hall onto the porch (outside views), or daylight into the hall (inside view)
  function spill(c, st) {
    const theta = st.theta ?? 0;
    if (theta < 0.01) return "";
    const right = Math.min(W - 1, W * (1 - Math.cos(theta))), grow = 4 * Math.sin(theta);
    if (c.name === "inside") {
      return `<path class="kk-spill kk-spill-in" d="${c.poly([[1, -T - 0.1, Z0 + 0.7], [right, -T - 0.1, Z0 + 0.7], [right + grow * 2, -T - 22, Z0 + 0.7], [1 - grow * 2, -T - 22, Z0 + 0.7]])}"/>`;
    }
    return `<path class="kk-spill" d="${c.poly([[1, 0.2, Z0 + 0.9], [right, 0.2, Z0 + 0.9], [right + grow, 14, Z0 + 0.9], [1 - grow * 0.6, 14, Z0 + 0.9]])}"/>`;
  }
  // my own knock, still waiting: two small arcs beside the door
  function arcs(c, st) {
    if (!st.live) return "";
    const [x, y] = c.at([-6, 2, 64]);
    const arc = (r) => `M${(x + r * 0.35).toFixed(1)} ${(y - r).toFixed(1)}A${r} ${r} 0 0 0 ${(x + r * 0.35).toFixed(1)} ${(y + r).toFixed(1)}`;
    return `<g class="kk-arcs"><path class="iso-line" data-tone="hi" d="${arc(4)}"/><path class="iso-line" data-tone="mid" d="${arc(7.5)}"/></g>`;
  }

  // ---------- the inside view ----------
  function insideWall(c, spec) {
    const out = [];
    // the hall side of the wall is interior plaster, whatever the outside is
    out.push(wallBlocks(c, { ...spec, wall: { style: "plaster", color: spec.interior ?? "#e9e1d3" } }, { texture: false }));
    // skirting, a light switch and a row of coat hooks on the inner face
    const inner = [];
    inner.push(c.slab({ x: WALL_L, y: -T - 0.8, w: -WALL_L - 6, d: 0.8 }, Z0, 4, { tone: "mid" }, 1));
    inner.push(c.slab({ x: W + 6, y: -T - 0.8, w: WALL_R - W - 6, d: 0.8 }, Z0, 4, { tone: "mid" }, 1));
    inner.push(c.slab({ x: W + 9, y: -T - 0.6, w: 4, d: 0.6 }, 54, 6, { tone: "mid" }, 1, 0.3));
    inner.push(c.slab({ x: W + 10.4, y: -T - 1.2, w: 1.2, d: 0.6 }, 56, 2, { tone: "hi" }, 1));
    out.push(tint(pick("frame", spec.frame.color), inner.join("")));
    out.push(architrave(c, { ...spec, frame: { ...spec.frame, style: "classic" } }, -T, -1));
    return out.join("");
  }
  function hallFloor(c, spec) {
    const out = [];
    const FL = { x: WALL_L, y: -66, w: WALL_R - WALL_L, d: 66 - T };
    out.push(c.slab(FL, Z0 - 2, 2, { tone: "mid", crease: "none" }, 1));
    const boards = [];
    for (let x = WALL_L + 6; x < WALL_R; x += 6) boards.push(lineOnTop([x, -66], [x, -T], Z0, c.P));
    out.push(lineSvg(boards.join(""), { tone: "faint" }));
    out.push(tint(pick("rug", spec.rug), c.slab({ x: 4, y: -44, w: W - 8, d: 24, r: 1 }, Z0, 0.6, { tone: "lo", crease: "none" }, 2)));
    return tint("#cfc3b0", out.join(""), "kk-hallfloor");
  }
  function outsideSeen(c, spec, st) {
    // what you see through the doorway from the hall: sky, the street, the porch, the visitor's sign
    const sky = `<rect class="kk-sky" x="-20" y="-20" width="${c.size[0] + 40}" height="${c.size[1] + 40}"/>`;
    const far = tint(pick("stone", "grey"), c.slab({ x: -40, y: 30, w: 140, d: 40 }, -7, 7, { tone: "mid", crease: "none" }, 1), "kk-ground");
    return sky + `<g class="kk-moon">${night(c, st)}</g>` + far + steps(c, spec) + mat(c, spec) + `<g class="kk-letters">${letters(c, st.letters ?? 0)}</g>` + calling(c, st.visitor);
  }
  function night(c, st) {
    if (!st.night) return "";
    const [x, y] = c.at([W / 2 + 20, 70, 150]);
    return `<circle class="kk-moonc" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9"/>`;
  }

  // ---------- street sky ----------
  function streetSky(c, st) {
    const [w, h] = c.size;
    const gy = c.at([0, 0, 0])[1];
    const stars = st.night ? [[0.12, 0.12], [0.3, 0.06], [0.78, 0.1], [0.9, 0.22], [0.62, 0.05], [0.2, 0.26]].map(([x, y]) => `<circle class="kk-star" cx="${(x * w).toFixed(1)}" cy="${(y * h).toFixed(1)}" r="1.2"/>`).join("") : "";
    const orb = st.night ? `<circle class="kk-moonc" cx="${(w * 0.84).toFixed(1)}" cy="${(h * 0.12).toFixed(1)}" r="9"/><circle class="kk-moonbite" cx="${(w * 0.84 + 4).toFixed(1)}" cy="${(h * 0.12 - 3).toFixed(1)}" r="8"/>`
      : `<circle class="kk-sun" cx="${(w * 0.84).toFixed(1)}" cy="${(h * 0.12).toFixed(1)}" r="10"/>`;
    if (st.nosky) return `<rect class="kk-pave" x="0" y="${gy.toFixed(1)}" width="${w}" height="${(h - gy).toFixed(1)}"/><path class="kk-kerb" d="M0 ${(gy + (h - gy) * 0.62).toFixed(1)}H${w}"/>`;
    return `<rect class="kk-sky" x="0" y="0" width="${w}" height="${(gy + 2).toFixed(1)}"/>${stars}${orb}` +
      `<rect class="kk-pave" x="0" y="${gy.toFixed(1)}" width="${w}" height="${(h - gy).toFixed(1)}"/><path class="kk-kerb" d="M0 ${(gy + (h - gy) * 0.62).toFixed(1)}H${w}"/>`;
  }

  // ---------- scene ----------
  // Every piece is a named part (<g data-part>). st.explode = { part: [dx, dy, dz] } moves parts through the world: each
  // is drawn by the same camera shifted by its offset, and parts that came toward you are drawn later.
  const INSIDE_PARTS = ["outside", "threshold", "inside wall", "hall side", "hall floor", "hall furniture", "light", "door", "hinges"];
  const OUTSIDE_PARTS = ["plinth", "hall", "threshold", "door", "hinges", "walls", "side wall", "left wall", "back wall", "roof deck", "back parapet", "left parapet",
    "right parapet", "chimney", "skylight", "roof planters", "parapet", "cornice", "roof", "window", "postbox", "steps", "mat", "letters", "light", "architrave", "sign", "bell", "lantern", "pots", "prop"];
  // The house body (walls and roof) is drawn far to near by each part's middle. Everything on the front (the door in its
  // reveal, the frame, steps, lantern...) keeps its tuned order and goes in front of the body when you're in front of the
  // house, behind it when you're behind. Seen from the street or the porch this is the order the kit always drew.
  // The body comes in layers drawn bottom up (walls, then the roof deck, then what stands on the roof); each layer is
  // sorted far to near. The front parapet, its coping and a pitched roof keep a fixed order of their own.
  const TIER = { "side wall": 0, "left wall": 0, "back wall": 0, "roof deck": 1, "back parapet": 2, "left parapet": 2, "right parapet": 2, chimney: 2, skylight: 2, "roof planters": 2 };
  const ON_TOP = new Set(["parapet", "cornice", "roof"]);
  const BODY = new Set(["walls", ...Object.keys(TIER), ...ON_TOP]);
  const RECESSED = new Set(["hall", "threshold", "door", "hinges"]);
  function parts(c, st, inside = false) {
    const list = [];
    const part = (name, fn, at) => {
      const off = st.explode?.[name];
      list.push({ name, html: `<g data-part="${name}">${fn(off ? shifted(c, off) : c)}</g>`, at, off });
      return "";
    };
    const depth = (p) => (p.at ? depthOf(p.off ? p.at.map((v, i) => v + p.off[i]) : p.at, c.P) : 0);
    part.done = () => {
      let order;
      if (inside) order = c.vd[1] < 0 ? list : [...list].reverse().filter((p) => p.name !== "outside"); // a cutaway: from the street side, back to front
      else {
        const front = c.vd[1] > 0;
        const layers = list.filter((p) => p.name in TIER).sort((a, b) => TIER[a.name] - TIER[b.name] || depth(a) - depth(b));
        const ground = list.filter((p) => p.name === "plinth"), rec = list.filter((p) => RECESSED.has(p.name));
        const face = list.filter((p) => !BODY.has(p.name) && !RECESSED.has(p.name) && p.name !== "plinth");
        const wall = list.filter((p) => p.name === "walls"), top = list.filter((p) => ON_TOP.has(p.name));
        // in front: the body behind, then the door in its reveal, the facade, its parapet and everything on the front.
        // Behind: the front first, then its parapet (now the far side of the roof), then the body.
        order = front ? [...ground, ...layers, ...rec, ...wall, ...top, ...face] : [...ground, ...rec, ...wall, ...face, ...top, ...layers];
      }
      // taken apart: parts that came toward you are drawn later
      if (st.explode) order = order.map((p, i) => ({ p, k: i + (p.off ? depthOf(p.off, c.P) * 0.6 : 0) })).sort((a, b) => a.k - b.k).map((x) => x.p);
      return order.map((p) => p.html).join("");
    };
    return part;
  }
  function scene(spec, st = {}, view = "porch", id = "kk", over) {
    const c = camera(view, over);
    const cls = `iso-svg kk-scene kk-${view} ${st.night ? "kk-night" : "kk-day"}${st.closed ? " kk-closed" : ""}`;
    const head = `<svg class="${cls}" viewBox="0 0 ${c.size[0]} ${c.size[1]}" role="img" aria-label="${(spec.name || "A") + "'s front door"}${st.closed ? ", closed" : ""}" style="--glow:${pick("glow", spec.glow)}">`;
    const ap = view === "inside"
      ? c.poly([[0, -T, Z0], [W, -T, Z0], [W, -T, DOOR_TOP], [0, -T, DOOR_TOP]])
      : c.poly([[0, 0, Z0], [W, 0, Z0], [W, 0, DOOR_TOP], [0, 0, DOOR_TOP]]);
    const defs = `<defs><clipPath id="${id}-ap"><path d="${ap}"/></clipPath></defs>`;
    const part = parts(c, st, view === "inside");
    if (view === "inside") {
      part("outside", () => `<g clip-path="url(#${id}-ap)">${outsideSeen(c, spec, st)}</g>`);
      part("threshold", (c) => tint(pick("stone", spec.porch.color), c.slab({ x: 0, y: -T, w: W, d: T }, 0, Z0, { tone: "mid" }, 1)));
      part("inside wall", (c) => `<g class="kk-insidewall">${insideWall(c, spec)}${windowPart(c, spec, true)}</g>`);
      part("hall side", (c) => `<g class="kk-insidewall">${hallSide(c, spec)}</g>`);
      part("hall floor", (c) => hallFloor(c, spec));
      part("hall furniture", (c) => `<g class="kk-hallfloor">${hallFurniture(c, spec)}</g>`);
      part("light", (c) => `<g class="kk-spillg">${spill(c, st)}</g>`);
      part("door", (c) => `<g class="kk-leafg">${leaf(c, spec, st)}</g>`);
      part("hinges", (c) => hinges(c, spec));
      return head + defs + part.done() + `<g class="kk-slipg"></g><g class="kk-arcsg"></g></svg>`;
    }
    // One model for every camera outside: the plinth, walls, roof and everything on them are drawn the same whatever the
    // angle, so turning the camera never adds or swaps a part. The street's sky and pavement are a backdrop, not the house.
    const flat = view === "street" || view === "streetwide";
    part("plinth", (c) => ground(c));
    // the hall is only seen through the doorway, so it stays clipped to it and doesn't move
    part("hall", () => `<g clip-path="url(#${id}-ap)">${hallBehind(c, spec)}<path class="kk-glowfill" d="${c.poly([[0, 0, Z0], [W, 0, Z0], [W, 0, DOOR_TOP], [0, 0, DOOR_TOP]])}"/></g>`);
    part("threshold", (c) => tint(pick("stone", spec.porch.color), c.slab({ x: 0, y: -T, w: W, d: T }, 0, Z0, { tone: "mid" }, 1)));
    part("door", (c) => `<g class="kk-leafg">${leaf(c, spec, st)}</g>`);
    part("hinges", (c) => hinges(c, spec));
    part("walls", (c) => wallBlocks(c, spec, { wide: !!st.terrace }), [28, -T / 2, WALL_TOP / 2]);
    roof(c, spec, { wide: !!st.terrace }, part); // the roof adds its own parts (parapet, cornice, chimney, ...)
    part("window", (c) => windowPart(c, spec));
    part("postbox", (c) => postbox(c, spec));
    part("steps", (c) => steps(c, spec));
    part("mat", (c) => mat(c, spec));
    part("letters", (c) => `<g class="kk-letters">${letters(c, st.letters ?? 0)}</g><g class="kk-slipg">${slip(c, st)}</g>`);
    part("light", (c) => `<g class="kk-spillg">${spill(c, st)}</g>`);
    part("architrave", (c) => architrave(c, spec));
    part("sign", (c) => sign(c, spec));
    part("bell", (c) => bell(c, spec));
    part("lantern", (c) => lantern(c, spec));
    part("pots", (c) => pots(c, spec));
    part("prop", (c) => `<g class="kk-propg">${prop(c, spec, st)}</g>`);
    return head + defs + (flat && !st.bare ? streetSky(c, st) : "") + part.done() + `<g class="kk-arcsg">${arcs(c, st)}</g>` +
      (st.terrace && flat ? streetLamp(c, st) : "") + `</svg>`;
  }

  // street furniture for a walkable street, in the street camera's frame (same scale as a house). Each piece is centred
  // on x = W/2, so the page places it by its centre. Separators (pilaster, garden) sit in the house layer; the rest
  // stands at the kerb in the foreground layer.
  // street pieces: the depth each is built at, and its size against the houses
  const FURN_Y = { lamp: 34, tree: 36, bench: 28, pillarbox: 34, bollards: 36, bike: 33 };
  const FURN_SIZE = { lamp: 0.75, bench: 0.68, bike: 0.72, pillarbox: 0.72, bollards: 0.72, tree: 1.3 };
  function furniture(kind, st = {}, over) {
    const c = camera("street", over);
    const cls = `iso-svg kk-scene kk-street kk-furniture ${st.night ? "kk-night" : "kk-day"}`;
    const x = W / 2;
    const iron = (body) => tint("#2d3036", body);
    // each piece is a list of [middle, drawing]; turned away from the street (on the bench) they're drawn far to near
    const items = [];
    const add = (at, html) => items.push([at, html]);
    const ring = (cx, y, zc, r, n = 36) => pathOf(Array.from({ length: n }, (_, i) => c.at([cx + r * Math.cos((i / n) * 2 * Math.PI), y, zc + r * Math.sin((i / n) * 2 * Math.PI)])), true);
    let wrap = (body) => body;
    if (kind === "lamp") {
      // about 3.5 m: a residential street lamp
      const y = 34;
      wrap = (body) => `<g class="kk-streetlamp${st.night ? " kk-on" : ""}">${body}</g>`;
      add([x, y, 3], iron(c.cyl(x, y, 2.4, 0, 6, { tone: "mid" }, 14)));
      add([x, y, 86], iron(c.cyl(x, y, 1.1, 6, 160, { tone: "mid", crease: "none" }, 10)));
      add([x, y, 179], iron(c.cyl(x, y, 5.2, 178, 2, { tone: "mid" }, 14)));
      add([x, y, 172], `<g class="kk-glass">${c.cyl(x, y, 3.8, 166, 12, { tone: "hi" }, 14)}</g>`);
    } else if (kind === "tree") {
      const y = 36;
      add([x, y, 35], tint("#6b4c36", c.cyl(x, y, 3, 0, 70, { tone: "mid", crease: "none" }, 12)));
      const leaf = st.night ? "#3f6e4c" : "#5aa552";
      for (const [p, r] of [[[x - 16, y, 78], 20], [[x + 16, y + 1, 84], 22], [[x, y - 1, 104], 22], [[x - 6, y + 2, 90], 19]]) add(p, `<g class="kk-canopy">${tint(leaf, c.ball(p, r))}</g>`);
    } else if (kind === "bench") {
      // 1.5 m long, seat at 45 cm, back to 85 cm
      const y = 28;
      for (const dx of [-30, 28]) { add([x + dx, y + 9, 10], iron(c.slab({ x: x + dx, y, w: 2.4, d: 18 }, 0, 21, { tone: "mid" }, 1))); add([x + dx, y + 17, 31], iron(c.slab({ x: x + dx, y: y + 16, w: 2.4, d: 2.4 }, 21, 20, { tone: "mid" }, 1))); }
      for (const dy of [0, 6, 12]) add([x, y + dy + 2.3, 22], tint("#7a5a43", c.slab({ x: x - 36, y: y + dy, w: 72, d: 4.6, r: 0.6 }, 21, 2, { tone: "mid" }, 1, 0.3)));
      for (const z of [27, 34]) add([x, y + 17.7, z + 2.5], tint("#7a5a43", c.slab({ x: x - 36, y: y + 17, w: 72, d: 1.4, r: 0.4 }, z, 5, { tone: "mid" }, 1, 0.3)));
    } else if (kind === "pillarbox") {
      // about 1.4 m tall; the slot is on the street side
      const y = 34;
      add([x, y, 34], tint("#9c2b24", c.cyl(x, y, 10, 0, 6, { tone: "mid" }, 22, 0.4) + c.cyl(x, y, 9, 6, 52, { tone: "mid" }, 22, 0.4) + c.cyl(x, y, 10.6, 58, 4, { tone: "mid" }, 22, 0.4) + c.cyl(x, y, 7.6, 62, 4, { tone: "mid" }, 22) + c.cyl(x, y, 3, 66, 2.4, { tone: "mid" }, 12)));
      if (c.facing([0, 1])) add([x, y + 9.4, 47], tint("#1d1a17", c.slab({ x: x - 6, y: y + 8.6, w: 12, d: 0.8 }, 46, 2, { tone: "lo", crease: "none" }, 1)) +
        `<g class="letterpop">${tint("#f6f1e6", c.slab({ x: x - 4, y: y + 8.4, w: 8, d: 0.4 }, 47.2, 0.1, { tone: "mid", crease: "none" }, 1))}</g>`);
    } else if (kind === "bollards") {
      for (const dx of [-26, 0, 26]) add([x + dx, 36, 21], iron(c.cyl(x + dx, 36, 3, 0, 40, { tone: "mid" }, 14) + c.cyl(x + dx, 36, 3.6, 40, 2.4, { tone: "mid" }, 14)));
    } else if (kind === "bike") {
      // a 1.7 m bicycle: 70 cm wheels, saddle near 95 cm; the wheels are drawn in their own plane, so they turn with it
      const y = 33, r = 16.5, zc = r, ax = x - 25, bx = x + 25, bb = [x - 3, y, 15], st2 = [x - 11, y, 44], hd = [x + 18, y, 42];
      const wheel = (cx) => `<g class="kk-wheel"><path class="kk-tyre" d="${ring(cx, y, zc, r)}"/><path class="kk-hub" d="${ring(cx, y, zc, r * 0.18, 16)}"/></g>`;
      const tube = (a, b) => `<path class="iso-line kk-frame-line" data-tone="hi" d="${pathOf([c.at(a), c.at(b)])}"/>`;
      wrap = (body) => `<g class="kk-bike">${body}</g>`;
      add([x, y, 30], wheel(ax) + wheel(bx) +
        tube([ax, y, zc], bb) + tube(bb, st2) + tube([ax, y, zc], st2) + tube(st2, hd) + tube(bb, hd) + tube(hd, [bx, y, zc]) +
        tube(st2, [st2[0] - 1.5, y, 49]) + tube([st2[0] - 6, y, 49.5], [st2[0] + 4, y, 49.5]) + tube(hd, [hd[0] + 2, y, 52]) + tube([hd[0] - 3, y, 52], [hd[0] + 8, y, 52]) +
        `<g class="kk-bell-b">${c.circle([hd[0] + 6, y, 54], 1.6, "kk-bikebell")}</g>`);
    } else if (kind === "pilaster") {
      // stone pilaster over the party wall, with a black downpipe and its hopper
      add([x, -T / 2, WALL_TOP / 2], tint(st.stone ?? "#d7d2c8", c.slab({ x: x - 3, y: -T, w: 6, d: T + 1.6 }, 0, WALL_TOP + 2.4, { tone: "hi" }, 1, 0.4) +
        c.slab({ x: x - 3.8, y: -T, w: 7.6, d: T + 2.4 }, WALL_TOP + 2.4, 3, { tone: "hi" }, 1, 0.4) + c.slab({ x: x - 3.8, y: -T, w: 7.6, d: T + 2.4 }, 0, 6, { tone: "hi" }, 1, 0.4)));
      add([x + 4.6, 2.4, WALL_TOP / 2], iron(c.cyl(x + 4.6, 2.4, 0.9, 0, WALL_TOP - 4, { tone: "mid", crease: "none" }, 10) + c.slab({ x: x + 2.6, y: 0.6, w: 4, d: 3.6 }, WALL_TOP - 6, 4, { tone: "mid" }, 1)));
    } else if (kind === "garden") {
      // the gap between two houses: a hedge, a gate and a small tree, with the sky showing behind
      const hedge = (dx, w) => c.slab({ x: x + dx, y: 0, w, d: 8, r: 2 }, 0, 16, { tone: "mid", crease: "none" }, 3, 0.6);
      // the hedges stay inside the gap, clear of the plinths either side (they sit beside them, never in front)
      const green = st.night ? "#386447" : "#4e9a47";
      add([x - 18, 4, 8], tint(green, hedge(-24, 11.5))); add([x + 18, 4, 8], tint(green, hedge(12.5, 11.5)));
      add([x, 4.5, 7], tint("#e9e4d8", [0, 1, 2, 3, 4].map((k) => c.slab({ x: x - 11 + k * 5, y: 4, w: 1.6, d: 1 }, 0, 14, { tone: "hi" }, 1)).join("") +
        c.slab({ x: x - 12, y: 4, w: 24, d: 1 }, 10, 1.4, { tone: "hi" }, 1) + c.slab({ x: x - 12, y: 4, w: 24, d: 1 }, 3, 1.4, { tone: "hi" }, 1)));
      add([x, -10, 20], tint("#6b4c36", c.cyl(x, -10, 1.2, 0, 40, { tone: "mid", crease: "none" }, 8)));
      add([x, -10, 47], `<g class="kk-canopy">${tint(st.night ? "#3f6e4c" : "#66b35b", c.ball([x - 6, -10, 42], 9) + c.ball([x + 6, -9, 45], 9.5) + c.ball([x, -11, 53], 9))}</g>`);
    } else if (kind === "scaffold") {
      // an empty plot being built on: poles, boards, a low new wall and a sign
      const poles = (y, tone) => [-40, -14, 12, 38].map((dx) => c.cyl(x + dx, y, 0.8, 0, 118, { tone, crease: "none" }, 8)).join("");
      add([x, -8, 13], tint("#b4644a", c.slab({ x: x - 44, y: -14, w: 88, d: 12 }, 0, 26, { tone: "hi" }, 1)) +
        (c.facing([0, 1]) ? lineSvg([4, 8, 12, 16, 20, 24].map((z) => c.seg([x - 44, -2, z], [x + 44, -2, z])).join(""), { tone: "faint" }) : ""));
      add([x, -10, 59], tint("#8b8f96", poles(-10, "lo")));
      add([x, -2, 78], tint("#c9a46a", [38, 78, 116].map((z) => c.slab({ x: x - 44, y: -12, w: 88, d: 20 }, z, 1.2, { tone: "mid" }, 1, 0.3)).join("")));
      add([x, 6.5, 59], tint("#8b8f96", poles(6, "mid") + [46, 86].map((z) => c.slab({ x: x - 44, y: 7.4, w: 88, d: 0.6 }, z, 0.8, { tone: "mid" }, 1)).join("")));
      add([x, 10.5, 25], `<g class="kk-plotsign" data-invite>${tint("#f2ece1", c.slab({ x: x - 16, y: 10, w: 32, d: 1 }, 30, 14, { tone: "hi" }, 1, 0.4)) + iron(c.cyl(x - 12, 11, 0.6, 0, 30, { tone: "mid" }, 6) + c.cyl(x + 12, 11, 0.6, 0, 30, { tone: "mid" }, 6))}` +
        c.text([x, 11.05, 38.5], [1, 0, 0], "Being built", 4.2, "kk-on-light") + c.text([x, 11.05, 33], [1, 0, 0], "invite someone", 3.2, "kk-on-light") + `</g>`);
    } else if (kind === "signpost") {
      add([x, 30, 39], iron(c.cyl(x, 30, 0.8, 0, 78, { tone: "mid", crease: "none" }, 8)));
      add([x, 31.3, 69.5], tint("#1f3b2f", c.slab({ x: x - 22, y: 30.8, w: 44, d: 1 }, 64, 11, { tone: "mid" }, 1, 0.4)) + c.text([x, 31.85, 67.6], [1, 0, 0], st.label ?? "Knock Lane", 5, "kk-on-dark"));
    }
    // on the street the tuned order stands; turned on the bench, far to near
    const order = over?.scale ? [...items].sort((a, b) => depthOf(a[0], c.P) - depthOf(b[0], c.P)) : items;
    let body = wrap(order.map((i) => i[1]).join(""));
    // Sized to the houses and stood where the street puts it. The houses have a generous hero door, so a bench or a bike
    // sized to the door looks huge beside the house: street pieces are sized to the house instead (smaller bench, bike,
    // lamp, post box and bollards; taller trees). st.y stands it at that depth (toward the kerb), on the ground. In an
    // orthographic view both are exact: scaling the drawing about the foot point is scaling the object about it in 3D.
    if (kind in FURN_Y) {
      const s = st.size ?? FURN_SIZE[kind] ?? 1, foot = c.at([x, FURN_Y[kind], 0]), to = c.at([x, st.y ?? FURN_Y[kind], 0]);
      if (s !== 1 || st.y != null) body = `<g transform="translate(${to[0].toFixed(2)} ${to[1].toFixed(2)}) scale(${s}) translate(${(-foot[0]).toFixed(2)} ${(-foot[1]).toFixed(2)})">${body}</g>`;
    }
    return `<svg class="${cls}" viewBox="0 0 ${c.size[0]} ${c.size[1]}"${over?.labelled ? ` role="img" aria-label="${kind}"` : ` aria-hidden="true"`}>${body}</svg>`;
  }
  // where the door is in a street tile (viewBox units), for door-only tap targets
  function doorRect(view = "street", over) {
    const c = camera(view, over);
    const pts = [[0, -T, Z0], [W, -T, Z0], [W, -T, DOOR_TOP], [0, -T, DOOR_TOP], [0, 0, Z0], [W, 0, DOOR_TOP]].map(c.at);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), size: c.size };
  }

  // the house's bounds (plinth to chimney, with room for glows) in a camera's viewBox: for cropping pictures of it
  function houseBox(view = "porch", over) {
    const c = camera(view, over);
    const pts = boxCorners({ x: -36, y: -T - 54, w: 128, d: T + 54 + 42 }, -9, WALL_TOP + 46).map(c.at);
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }

  function mount(el, spec, st = {}, view = "porch", id) {
    const h = { spec, view, el, over: null, st: { theta: 0, knock: 0, letters: 0, ...st }, id: id ?? "kk" + Math.random().toString(36).slice(2, 8) };
    const q = (s) => h.el.querySelector(s);
    h.full = () => { el.innerHTML = scene(h.spec, h.st, h.view, h.id, h.over); h.svg = el.firstChild; h.light(); };
    h.light = () => h.svg.style.setProperty("--open", Math.max(0, Math.min(1, h.st.theta / OPEN)).toFixed(3));
    h.moving = () => {
      const c = camera(h.view, h.over);
      q(".kk-leafg").innerHTML = leaf(c, h.spec, h.st);
      q(".kk-spillg").innerHTML = spill(c, h.st);
      const lg = q(".kk-letters"); if (lg) lg.innerHTML = letters(c, h.st.letters ?? 0);
      const sg = q(".kk-slipg"); if (sg && h.view !== "inside") sg.innerHTML = slip(c, h.st);
      const pg = q(".kk-propg"); if (pg) pg.innerHTML = prop(c, h.spec, h.st);
      h.light();
    };
    h.setCamera = (over) => { h.over = over; h.full(); };
    h.full();
    return h;
  }

  const groundY = (view = "street") => camera(view).at([0, 0, 0])[1];
  // a camera's scale (px per unit) and where the world origin lands in its viewBox: for lining 3D views up with drawings
  const camInfo = (view = "street", over) => { const c = camera(view, over); return { k: c.KR, ox: c.P.origin[0], oy: c.P.origin[1], size: c.size, az: c.P.azimuth, el: c.P.elevation }; };
  // world points to a camera's viewBox, for lining up drawings from two cameras
  const project = (view, pts, over) => { const c = camera(view, over); return pts.map(c.at); };
  return { OPEN, SW, TEMPLATES, MATERIALS, CAMS, OUTSIDE_PARTS, INSIDE_PARTS, scene, mount, furniture, doorRect, houseBox, groundY, camInfo, project, DOOR_TOP, Z0, W };
})();
