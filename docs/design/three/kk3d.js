// Knock Knock houses in 3D (decision 0017): the Blender house (docs/design/models/house.glb) drawn with three.js in the
// kit's illustrated look. Plain browser script; call KK3D.init(THREE, GLTFLoader, glbBase64 or an ArrayBuffer, DK.SW) once, then make
// views (one per canvas) and houses (one per person).
//
//   const view = KK3D.makeView(canvas);            view.place({ az, el, k, w, h, focus, at }); view.render();
//   const house = KK3D.makeHouse(spec, state);      view.add(house); house.update(spec, state);
//   house.set({ explode, fade, sel, dim, hover, isolate, only, x });  (only: an array of part names to draw, or null)  house.door(theta, knock)
//     (with sel, the other parts fade to 0.18 opacity; dim 0..1 eases that, 1 by default)
//   house.update(spec2, state2, { blend: true }); house.mix(t)   // t 0..1 eases the colours from what was shown to the new ones
//
// Coordinates: the kit's (x right, y toward the street, z up). A kit point (x, y, z) is at (x, z, y) in three.js.
// The camera is orthographic: k pixels per unit, looking from azimuth az and elevation el (the kit's angles), with
// the kit point `focus` at canvas pixel `at`. So a view lines up exactly with the SVG kit's drawings.
// eslint-disable-next-line no-unused-vars
const KK3D = (() => {
  let T = null, template = null, SW = null;
  const edgeGeo = new Map(), lineGeo = new Map();
  const K = (v) => [v[0], v[2], v[1]];
  const W = 44, T_ = 14, HX = 44, HY = -14;
  // colours that don't come from the spec (the same as docs/design/blender/house.py)
  // looking at your own door from your hall, the back and the roof are cut away (like a doll's house)
  // inside the house it's lit by the hall lamp: these parts don't take the night's blue
  // round 6.6: a painted sign is lettering on a cream board; ink is picked for contrast (WCAG ratio)
  const PAINTED_BOARD = "#efe7d6";
  function relLum(hexStr) {
    const n = parseInt(String(hexStr).replace("#", "").slice(0, 6), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  const contrast = (a, b) => { const [l1, l2] = [relLum(a), relLum(b)].sort((u, v) => v - u); return (l1 + 0.05) / (l2 + 0.05); };
  const bestInk = (board) => (contrast("#1d1a17", board) >= contrast("#f8f4ea", board) ? "#1d1a17" : "#f8f4ea");
  // a text plane's width over its height, as drawn now (its geometry, stretched by the sign's length)
  function planeAspect(p) {
    const g = p.o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, w = (b.max.x - b.min.x) * Math.abs(p.o.scale.x), h = Math.max(b.max.y - b.min.y, b.max.z - b.min.z) * Math.abs(p.o.scale.y || 1);
    return w > 0 && h > 0 ? w / h : 4;
  }
  const INDOOR = new Set(["lining", "hall", "hall back", "curtains"]);
  const CUTAWAY = new Set(["back wall", "left wall", "back parapet", "left parapet", "roof deck", "chimney", "skylight", "roof planters", "hall back"]);
  const FIXED = { ridge: "#6f747b", gutter: "#2d3036", hall: "#d8cfc0", deck: "#6f6a64", cornice: "#f1ece1", chimney: "#a35f46", chimneypot: "#b07357", skylight: "#e9e4d8", planter: "#b06a46",
    leaf: "#5aa552", windowbox: "#7a5a43", postbox: "#8d2f27", slot: "#1d1a17", cat: "#3a3330", pot: "#9c6a4e", plant: "#4e9a47", paper: "#f6f1e6", tag: "#f4efe4" };
  const NIGHT = "#0d1226", INK_DAY = "#1d1a17", INK_NIGHT = "#efe5d3", GLASS_DAY = "#e8eef0", GLASS_CLOSED = "#2a2e3a";
  const TONE = { faint: 0.14, lo: 0.25, mid: 0.44, edge: 0.58 };
  const LIGHT_DEG = 65; // where the world's light comes from, as a camera azimuth would be
  // The kit's look (lighter tops, sides in four tones, round things shaded smoothly) under ONE light fixed in the world,
  // so a face is the same tone from every camera: the street and the door view are lit the same (round 6.3). The light
  // comes from the front left, 65 degrees round from the facade: no main face sits on a boundary between two tones (the
  // camera-locked light ran exactly along the facade from the street, and rounding put it in the darker tone there).
  const VERT = "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }";
  // (every material sets every uniform: materials share one program, and a uniform a material leaves unset keeps whatever
  // the last material drawn put there)
  const FRAG = `uniform vec3 uColor; uniform vec3 uL; uniform float uFlat; uniform float uEmit; uniform float uOpacity; uniform float uPlain; varying vec3 vN;
    void main(){
      vec3 n = normalize(vN); vec3 c;
      if (uPlain > 0.5) c = uColor; // the ground's top: its colour as it is (the street drew it flat)
      else if (uEmit > 0.5) c = n.y > 0.5 ? mix(uColor, vec3(1.0), 0.4) : uColor;
      else if (uFlat < 0.5) { float lit = clamp((dot(n, normalize(uL + vec3(0.0, 0.9, 0.0))) + 1.0) / 2.0, 0.0, 1.0); c = mix(mix(uColor, vec3(0.0), 0.26), mix(uColor, vec3(1.0), 0.12), lit); }
      else if (n.y > 0.5) c = mix(uColor, vec3(1.0), 0.17);
      else if (n.y < -0.5) c = mix(uColor, vec3(0.0), 0.26);
      else { vec2 h = length(n.xz) > 1e-4 ? normalize(n.xz) : vec2(0.0, 1.0); float lit = (dot(h, normalize(uL.xz)) + 1.0) / 2.0; float b = clamp(floor(lit * 4.0), 0.0, 3.0);
        float k = b < 0.5 ? 0.26 : b < 1.5 ? 0.18 : b < 2.5 ? 0.11 : 0.05; c = mix(uColor, vec3(0.0), k); }
      gl_FragColor = vec4(c, uOpacity);
    }`;

  async function init(THREE, GLTFLoader, glb, swatches) {
    if (template) return;
    T = THREE; SW = swatches;
    T.ColorManagement.enabled = false; // colours are the kit's sRGB values, drawn as they are
    const bin = typeof glb === "string" ? Uint8Array.from(atob(glb), (ch) => ch.charCodeAt(0)).buffer : glb;
    template = (await new GLTFLoader().parseAsync(bin, "")).scene;
    template.traverse((o) => {
      const u = o.userData;
      if (o.isMesh && !u.text) edgeGeo.set(o.name, new T.EdgesGeometry(o.geometry, 40));
      if (u.lines) {
        const a = u.lines, pos = new Float32Array(a.length);
        for (let i = 0; i < a.length; i += 3) { pos[i] = a[i]; pos[i + 1] = a[i + 2]; pos[i + 2] = a[i + 1]; }
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); lineGeo.set(o.name, g);
      }
    });
  }
  const hex = (h) => new T.Color().setStyle(h);
  const getp = (o, path) => path.split(".").reduce((v, k) => v?.[k], o);

  // ---------- one house ----------
  function makeHouse() {
    const root = template.clone(true), pieces = [];
    const lineMat = () => new T.LineBasicMaterial({ transparent: true });
    // the door turns on its hinges (kit HX, HY) and the knocker swings about its pivot: give them their own groups
    const hinge = new T.Group(); hinge.position.set(...K([HX, HY, 0])); root.add(hinge);
    root.traverse((o) => {
      const u = o.userData; if (!u.part) return;
      const p = { o, part: u.part, role: u.role, variant: u.variant ?? "", explode: new T.Vector3(...K(u.explode ?? [0, 0, 0])), sign: u.sign, tone: u.tone ?? "edge" };
      if (o.isMesh) {
        if (u.text) {
          const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 256;
          const tex = new T.CanvasTexture(cv); tex.flipY = false; // glTF texture coordinates run top to bottom
          tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter;
          p.text = { kind: u.text, canvas: cv, tex, last: "" };
          o.material = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          o.renderOrder = 2;
        } else {
          // always "transparent", so fading never switches shader programs (a switch compiles a new one: a 200 ms hitch)
          o.material = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
            uniforms: { uColor: { value: new T.Color() }, uL: { value: new T.Vector3() }, uFlat: { value: u.smooth ? 0 : 1 }, uEmit: { value: 0 }, uOpacity: { value: 1 }, uPlain: { value: 0 } } });
          if (!u.smooth) { p.edges = new T.LineSegments(edgeGeo.get(o.name), lineMat()); o.add(p.edges); }
        }
        p.mesh = o;
      }
      if (u.lines) { p.lines = new T.LineSegments(lineGeo.get(o.name), lineMat()); o.add(p.lines); }
      pieces.push(p);
    });
    const ring = [], flaps = [];
    for (const p of pieces) {
      p.base = p.o.position.clone();
      if (p.part !== "door") continue;
      hinge.attach(p.o); p.base = p.o.position.clone(); // keeps its place, now turning with the door
      if (p.o.userData.anim === "knocker") ring.push(p);
      if (p.o.userData.anim === "flap") flaps.push(p);
    }
    for (const p of ring) {
      const g = new T.Group(); g.position.set(...K(p.o.userData.pivot)).sub(hinge.position); hinge.add(g); g.attach(p.o); p.base = p.o.position.clone(); p.knock = g;
    }
    const materials = pieces.filter((p) => p.mesh && !p.text).map((p) => p.mesh.material);
    let blend = null; // { t } while a colour blend is pending (see update/mix)
    let spec = null, st = {}, look = { explode: 0, fade: 1, sel: null, dim: 1, hover: null, isolate: false, accent: "#2f5fc4" };
    const shows = (v) => !v || v.split(";").every((cond) => {
      const get = (k) => (k.startsWith("@") ? st[k.slice(1)] : getp(spec, k));
      if (cond.includes(">=")) { const [k, n] = cond.split(">="); return (+get(k) || 0) >= +n; }
      const [k, vals] = cond.split("=");
      let cur = k === "@catnight" ? spec.prop === "cat" && !!st.night : get(k);
      if (cur && typeof cur === "object") cur = true; // a state that's an object (the visitor) counts as on
      if (k === "details.pots") cur = (cur ?? 0) >= 2 ? 2 : cur ?? 0; // the kit draws pots from two
      return vals.split("|").includes(String(cur ?? false));
    });
    function colourOf(role) {
      const n = !!st.night, sw = (set, key) => SW[set][key] ?? key;
      if (role === "glow") return [hex(n ? sw("glow", spec.glow) : GLASS_DAY), n];
      if (role === "visitorsign") { const v = st.visitor?.sign ?? { style: "board", color: "walnut" }; return [hex(v.style === "painted" ? "#efe7d6" : sw("sign", v.color)), false]; }
      if (role === "glass") return [hex(n ? (st.closed ? GLASS_CLOSED : sw("glow", spec.glow)) : GLASS_DAY), n && !st.closed];
      if (role === "roof") return [hex(sw("roof", spec.roof ?? (spec.roofStyle === "slate" ? "slate" : "terracotta"))), false];
      const c = { wall: sw("wall", spec.wall.color), door: sw("door", spec.leaf.color), frame: sw("frame", spec.frame.color), stone: sw("stone", spec.porch.color),
        plinth: SW.stone.grey, sign: spec.sign.style === "painted" ? PAINTED_BOARD : sw("sign", spec.sign.color), finish: sw("finish", spec.finish), mat: sw("mat", spec.mat), rug: sw("rug", spec.rug) }[role] ?? FIXED[role] ?? "#cccccc";
      return [hex(c), false];
    }
    const signWidth = () => Math.min(58, Math.max(26, (spec.name || "Home").slice(0, 10).length * 5 + 14));
    const visitorWidth = () => Math.min(40, Math.max(24, (st.visitor?.name || "").slice(0, 10).length * 4.3 + 12));
    function paint(p) {
      const night = !!st.night, dark = hex(NIGHT), black = new T.Color(0, 0, 0);
      // exact shaded colour of a front-facing (+Y in kit, +Z in three.js) flat face under LIGHT_DEG = 65 (k = 0.11)
      const frontShade = (c, isNight) => (isNight ? c.clone().lerp(dark, 0.48) : c.clone()).lerp(black, 0.11);
      if (p.text.kind === "visitor") {
        // the visitor's calling card: their name on their board colour, readable from inside your door
        const v = st.visitor ?? {}, board = v.sign?.style === "painted" ? PAINTED_BOARD : SW.sign[v.sign?.color] ?? "#5a3d2b";
        const bg = "#" + hex(board).lerp(black, 0.18).getHexString();
        const colour = bestInk(bg), words = (v.name || "").slice(0, 10), key = "visitor" + words + colour + bg;
        if (key === p.text.last) return; p.text.last = key;
        const cv = p.text.canvas, x = cv.getContext("2d");
        x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height);
        x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "600 132px Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif";
        x.fillText(words, cv.width / 2, cv.height / 2 + 6); p.text.tex.needsUpdate = true; return;
      }
      // Crisp architectural plaque: opaque front-face-matched background (eliminates WebGL alpha-edge haze), subtle
      // inset hairline border on board/painted styles, and WCAG contrast-checked Inter Semibold lettering.
      const style = spec.sign.style, tag = p.text.kind === "tag", words = tag ? st.backAt ?? "Back soon" : (spec.name || "Home").slice(0, 10);
      const baseBoard = tag ? FIXED.tag : style === "painted" ? PAINTED_BOARD : SW.sign[spec.sign.color] ?? spec.sign.color;
      const shaded = frontShade(hex(baseBoard), night), bg = "#" + shaded.getHexString();
      const own = SW.sign[spec.sign.color] ?? spec.sign.color;
      const ownShaded = "#" + frontShade(hex(own), night).getHexString();
      let colour = tag ? "#242220" : style === "painted" && contrast(ownShaded, bg) >= 4.5 ? ownShaded : bestInk(bg);
      if (!tag && night && colour === "#f8f4ea") colour = "#efe8da";
      const aspect = planeAspect(p);
      const key = words + colour + bg + style + aspect.toFixed(2) + p.text.kind; if (key === p.text.last) return; p.text.last = key;
      const cv = p.text.canvas, x = cv.getContext("2d");
      x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height);
      // the canvas is stretched onto the plane: widen x by what the plane squeezes, so letters and borders keep true proportion
      const sx = cv.width / cv.height / aspect, uw = cv.width / sx, uh = cv.height;
      x.save(); x.scale(sx, 1);
      if (!tag && style !== "plate") {
        // clean architectural inset hairline matching the house's crisp illustrated edge weight
        const pad = 16;
        x.strokeStyle = "#" + shaded.clone().lerp(hex(night ? INK_NIGHT : INK_DAY), 0.34).getHexString();
        x.lineWidth = 4;
        x.strokeRect(pad, pad, uw - pad * 2, uh - pad * 2);
      }
      let px = uh * (tag ? 0.56 : 0.54);
      x.font = `600 ${px}px Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
      const room = uw * (tag ? 0.88 : 0.82), w = x.measureText(words).width;
      if (w > room) { px *= room / w; x.font = `600 ${px}px Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif`; }
      x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(words, uw / 2, uh / 2 + px * 0.04); x.restore(); p.text.tex.needsUpdate = true;
    }
    // apply the spec, the state and the look (taken apart, faded, selected) to every piece
    function apply() {
      if (!spec) return;
      const night = !!st.night, ink = hex(night ? INK_NIGHT : INK_DAY), dark = hex(NIGHT), accent = hex(look.accent);
      const sw2 = signWidth(), dx = (sw2 - 24) / 2, vw2 = visitorWidth(), vdx = (vw2 - 24) / 2;
      for (const p of pieces) {
        const on = shows(p.variant) && (!look.isolate || !look.sel || p.part === look.sel) && !(look.cutaway && CUTAWAY.has(p.part)) && (!look.only || look.only.includes(p.part));
        p.o.visible = on; if (!on) continue;
        const pos = p.base.clone();
        if (p.part !== "door") pos.addScaledVector(p.explode, look.explode);
        if (p.sign === "board") { p.o.scale.x = sw2 / 24; pos.x += 22 * (1 - sw2 / 24); } else if (p.sign === "left") pos.x -= dx; else if (p.sign === "right") pos.x += dx;
        else if (p.sign === "vboard") { p.o.scale.x = vw2 / 24; pos.x += 22 * (1 - vw2 / 24); } else if (p.sign === "vleft") pos.x -= vdx; else if (p.sign === "vright") pos.x += vdx;
        p.o.position.copy(pos);
        const dim = (look.sel && !look.isolate && p.part !== look.sel ? 1 - 0.82 * look.dim : 1) * look.fade;
        const hl = p.part === look.sel || (p.part === look.hover && look.hover !== look.sel);
        if (p.text) { paint(p); p.o.material.opacity = dim; continue; }
        const [c, emit] = colourOf(p.role), col = night && !emit && !INDOOR.has(p.part) ? c.clone().lerp(dark, 0.48) : c; // the kit's night: toward the night sky
        if (p.mesh) {
          const u = p.mesh.material.uniforms; u.uColor.value.copy(col); u.uEmit.value = emit ? 1 : 0; u.uOpacity.value = dim;
          p.mesh.material.depthWrite = dim > 0.98;
        }
        for (const ln of [p.edges, p.lines]) if (ln) { ln.material.color.copy(hl ? accent : col.clone().lerp(ink, TONE[ln === p.lines ? p.tone : "edge"] ?? 0.44)); ln.material.opacity = dim; ln.visible = dim > 0.01; }
        p.tgt = { c: p.mesh ? col.clone() : null, e: p.edges ? p.edges.material.color.clone() : null, l: p.lines ? p.lines.material.color.clone() : null };
      }
      if (blend) mixNow();
      hinge.position.set(...K([HX, HY, 0])).addScaledVector(pieces.find((p) => p.part === "door")?.explode ?? new T.Vector3(), look.explode);
    }
    // colour blend: from = what each piece shows now, to = what the new spec/state gives
    function mixNow() {
      const t = blend.t;
      for (const p of pieces) {
        if (!p.from || !p.tgt || !p.o.visible || p.text) continue;
        if (p.mesh && p.from.c && p.tgt.c) { p.mesh.material.uniforms.uColor.value.copy(p.from.c).lerp(p.tgt.c, t); }
        if (p.edges && p.from.e && p.tgt.e) p.edges.material.color.copy(p.from.e).lerp(p.tgt.e, t);
        if (p.lines && p.from.l && p.tgt.l) p.lines.material.color.copy(p.from.l).lerp(p.tgt.l, t);
      }
    }
    const house = {
      root, pieces,
      update(s, state, opts) {
        const from = opts?.blend ? pieces.map((p) => (p.tgt && p.o.visible ? { c: p.mesh?.material.uniforms?.uColor.value.clone(), e: p.edges?.material.color.clone(), l: p.lines?.material.color.clone() } : null)) : null;
        spec = s; st = { ...state }; blend = null;
        if (from) { pieces.forEach((p, i) => { p.from = from[i]; }); blend = { t: 0 }; } else for (const p of pieces) p.from = null;
        apply(); house.door(st.theta ?? 0, st.knock ?? 0); return house; },
      // 0..1: every blended piece shows lerp(from, target, t); 1 is what a plain update shows
      mix(t) { if (!blend) return house; blend.t = Math.min(1, Math.max(0, t)); mixNow(); return house; },
      set(l) { look = { ...look, ...l }; if ("x" in l) root.position.x = l.x; apply(); return house; },
      // only the fade, for every frame of a camera move (colours and options stay as they are)
      fade(a) {
        look.fade = a;
        for (const p of pieces) {
          if (!p.o.visible) continue;
          const dim = (look.sel && !look.isolate && p.part !== look.sel ? 1 - 0.82 * look.dim : 1) * a;
          if (p.text) { p.o.material.opacity = dim; continue; }
          if (p.mesh) { p.mesh.material.uniforms.uOpacity.value = dim; p.mesh.material.depthWrite = dim > 0.98; }
          for (const ln of [p.edges, p.lines]) if (ln) { ln.material.opacity = dim; ln.visible = dim > 0.01; }
        }
        return house;
      },
      // the door open by theta (radians, into the hall) and the knocker lifted by knock
      door(theta = 0, knockAmt = 0) {
        hinge.rotation.y = -theta; for (const p of ring) p.knock.rotation.x = -knockAmt;
        for (const p of flaps) p.o.position.set(p.base.x, p.base.y, p.base.z - knockAmt * 1.1); // the inner flap lifts into the hall
      },
      // the world's light: kit direction (-sin 65, cos 65), i.e. (x, z, y) in three.js. It doesn't follow the camera.
      light() { const a = (LIGHT_DEG * Math.PI) / 180, L = new T.Vector3(-Math.sin(a), 0, Math.cos(a)); for (const m of materials) m.uniforms.uL.value.copy(L); },
      get spec() { return spec; }, get state() { return st; },
      parts() { return new Set(pieces.filter((p) => p.o.visible && (p.mesh || p.lines)).map((p) => p.part)); },
      // the screen box of a part (or the whole house) in a view, in canvas pixels
      box(view, part) {
        const b = new T.Box3(); for (const p of pieces) if ((!part || p.part === part) && p.o.visible && p.mesh && !p.text) b.expandByObject(p.o);
        return b.isEmpty() ? null : view.project(b);
      },
      centres(view) {
        const m = new Map(); for (const p of pieces) if (p.o.visible && p.mesh && !p.text) { const b = m.get(p.part) ?? new T.Box3(); b.expandByObject(p.o); m.set(p.part, b); }
        return [...m].map(([part, b]) => ({ part, ...view.point(b.getCenter(new T.Vector3())) }));
      },
      bounds(part) { const b = new T.Box3(); for (const p of pieces) if ((!part || p.part === part) && p.o.visible && p.mesh) b.expandByObject(p.o); return b; },
    };
    return house;
  }

  // ---------- one canvas ----------
  function makeView(canvas, { pixelRatio = Math.min(2, devicePixelRatio) } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.setPixelRatio(pixelRatio);
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 6000), houses = [];
    let size = [1, 1], az = 90;
    const view = {
      renderer, scene, camera, houses,
      add(h) {
        houses.push(h); scene.add(h.root);
        const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
        if (h.pieces) for (const p of h.pieces) if (p.text) { p.text.tex.anisotropy = aniso; p.text.tex.needsUpdate = true; }
        return h;
      },
      remove(h) { const i = houses.indexOf(h); if (i >= 0) houses.splice(i, 1); scene.remove(h.root); },
      // look from (az, el) at k px per unit, with kit point `focus` at canvas pixel `at` (default: the middle)
      place({ az: a, el, k, w, h, focus, at = [w / 2, h / 2] }) {
        az = a; if (w !== size[0] || h !== size[1]) { renderer.setSize(w, h, false); size = [w, h]; }
        const A = (a * Math.PI) / 180, E = (el * Math.PI) / 180, f = new T.Vector3(...K(focus));
        camera.left = -at[0] / k; camera.right = (w - at[0]) / k; camera.top = at[1] / k; camera.bottom = -(h - at[1]) / k; camera.updateProjectionMatrix();
        camera.position.copy(f).add(new T.Vector3(Math.cos(A) * Math.cos(E), Math.sin(E), Math.sin(A) * Math.cos(E)).multiplyScalar(2500));
        camera.up.set(0, 1, 0); camera.lookAt(f); camera.updateMatrixWorld();
      },
      render() { for (const h of houses) h.light(az); renderer.render(scene, camera); },
      point(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * size[0], y: (1 - p.y) / 2 * size[1] }; },
      project(b) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const q = view.point(new T.Vector3(x, y, z)); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
        }
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      },
      // the house and part under a canvas pixel
      pick(x, y) {
        const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2((x / size[0]) * 2 - 1, -(y / size[1]) * 2 + 1), camera);
        const targets = []; for (const h of houses) if (h.root.visible) for (const p of h.pieces) if (p.mesh && !p.text && p.o.visible) targets.push(p.o);
        const hit = rc.intersectObjects(targets, false)[0]; if (!hit) return null;
        return { house: houses.find((h) => h.pieces.some((p) => p.o === hit.object)), part: hit.object.userData.part };
      },
      dispose() { renderer.dispose(); renderer.forceContextLoss(); }, // a WebGL context each: give it back
    };
    return view;
  }
  // ---------- street scenery (round 6.3): pieces from docs/design/models/street.glb ----------
  // Each piece (a kind: tree-round-m, hedge-low, lamp...) is drawn like the houses, with the same light, night and fade.
  const PIECE_COLOURS = { leaf: "#5aa552", leafdark: "#3f8a4a", leafdeep: "#2f6e43", conifer: "#2f6b4c", trunk: "#6b4c36", hedge: "#4e9a47",
    fence: "#ece6da", iron: "#2d3036", wood: "#7a5a43", postbox: "#9c2b24", slot: "#1d1a17", planter: "#b06a46", lampglass: GLASS_DAY,
    stone: "#c9c3b8", tyre: "#2d3036", frame: "#3f6fb6", streetsign: "#1f3b2f", newbrick: "#b4644a", pole: "#8b8f96", board: "#c9a46a", notice: "#f2ece1" };
  const LAMP_LIT = "#ffd49a";
  let kinds = null;
  async function initStreet(GLTFLoader, b64) {
    if (kinds) return;
    const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)).buffer;
    const scene = (await new GLTFLoader().parseAsync(bin, "")).scene;
    kinds = new Map();
    scene.traverse((o) => {
      if (!o.isMesh || !o.userData.kind) return;
      if (!kinds.has(o.userData.kind)) kinds.set(o.userData.kind, []);
      kinds.get(o.userData.kind).push(o);
      if (!o.userData.smooth) edgeGeo.set("piece:" + o.name, new T.EdgesGeometry(o.geometry, 40));
    });
  }
  // words painted on a piece (the street's name, the plot's notice)
  const PIECE_TEXT = { streetname: { lines: (o) => [o.label ?? "Knock Lane"], colour: "#f2ece1", size: 0.62 },
    plotnotice: { lines: () => ["Being built", "invite someone"], colour: "#2b2a29", size: 0.3 } };
  function textPlane(src, opts) {
    // the canvas has the plane's proportions, so the letters aren't stretched
    src.geometry.computeBoundingBox(); const bb = src.geometry.boundingBox, aspect = (bb.max.x - bb.min.x) / Math.max(0.01, bb.max.y - bb.min.y);
    const spec = PIECE_TEXT[src.userData.text], cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.round(512 / aspect);
    const x = cv.getContext("2d"), lines = spec.lines(opts);
    x.fillStyle = spec.colour; x.textAlign = "center"; x.textBaseline = "middle";
    const px = spec.size * cv.height; // the letters' size, as a share of the plate's height
    lines.forEach((l, i) => { x.font = `600 ${i ? px * 0.75 : px}px Inter, system-ui, sans-serif`; x.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * px * 1.1); });
    const tex = new T.CanvasTexture(cv); tex.flipY = false;
    return new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  function makePiece(kind, { stretch = 1, ...opts } = {}) {
    const root = new T.Group(), list = [];
    for (const src of kinds.get(kind) ?? []) {
      const o = src.clone(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      if (src.userData.text) { o.material = textPlane(src, opts); o.renderOrder = 2; root.add(o); continue; }
      if (src.userData.stretch === "x") o.scale.x = stretch;
      o.material = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
        uniforms: { uColor: { value: new T.Color() }, uL: { value: new T.Vector3() }, uFlat: { value: src.userData.smooth ? 0 : 1 }, uEmit: { value: 0 }, uOpacity: { value: 1 }, uPlain: { value: 0 } } });
      const p = { o, mesh: o, part: kind, role: src.userData.role };
      if (!src.userData.smooth) { p.edges = new T.LineSegments(edgeGeo.get("piece:" + src.name), new T.LineBasicMaterial({ transparent: true })); o.add(p.edges); }
      root.add(o); list.push(p);
    }
    root.userData.kind = kind;
    let night = false, fadeA = 1, lit = true;
    const piece = {
      root, kind, pieces: list,
      update(st = {}) {
        night = !!st.night; if ("lit" in st) lit = st.lit;
        const ink = hex(night ? INK_NIGHT : INK_DAY), dark = hex(NIGHT);
        for (const p of list) {
          const glow = p.role === "lampglass" && night && lit;
          const c = hex(glow ? LAMP_LIT : PIECE_COLOURS[p.role] ?? "#cccccc"), col = night && !glow ? c.lerp(dark, 0.48) : c;
          const u = p.mesh.material.uniforms; u.uColor.value.copy(col); u.uEmit.value = glow ? 1 : 0;
          if (p.edges) p.edges.material.color.copy(col.clone().lerp(ink, TONE.edge));
        }
        return piece.fade(fadeA);
      },
      fade(a) {
        fadeA = a;
        for (const p of list) {
          p.mesh.material.uniforms.uOpacity.value = a; p.mesh.material.depthWrite = a > 0.98;
          if (p.edges) { p.edges.material.opacity = a; p.edges.visible = a > 0.01; }
        }
        return piece;
      },
      light() { const r = (LIGHT_DEG * Math.PI) / 180, L = new T.Vector3(-Math.sin(r), 0, Math.cos(r)); for (const p of list) p.mesh.material.uniforms.uL.value.copy(L); },
      // stand it at a kit point (x, y on the ground)
      at(x, y, z = 0) { root.position.set(...K([x, y, z])); return piece; },
      bounds() { const b = new T.Box3(); for (const p of list) b.expandByObject(p.o); return b; },
      box(view) { const b = piece.bounds(); return b.isEmpty() ? null : view.project(b); },
      get width() { const b = new T.Box3(); for (const src of kinds.get(kind) ?? []) { src.geometry.computeBoundingBox(); b.union(src.geometry.boundingBox); } return (b.max.x - b.min.x) * (list[0]?.o.scale.x ?? 1); },
    };
    return piece.update();
  }
  // ---------- the street's ground (round 6.5): pavement, kerb, road and its markings, built here from boxes ----------
  // It replaces the drawn pavement and road, so the door view stands on real ground. The pavement is at the foot of the
  // houses' plinths (z = GZ), so plinths read as raised platforms, as before. Colours follow the sky (n: 0 day, 1 night).
  const GZ = -7, KERB = 120.6, ROAD_Z = GZ - 2.34;
  function makeGround({ x0, x1, decals = [] }) {
    const root = new T.Group(), list = [];
    const mat = (plain) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      uniforms: { uColor: { value: new T.Color() }, uL: { value: new T.Vector3() }, uFlat: { value: 1 }, uEmit: { value: 0 }, uOpacity: { value: 1 }, uPlain: { value: plain ? 1 : 0 } } });
    // a kit box (x, y, z with sizes w, d, h) coloured day -> night by mix
    const box = (x, y, z, w, d, h, day, nightC, k, plain = true, kind) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(plain)); m.position.set(...K([x + w / 2, y + d / 2, z + h / 2]));
      m.userData = { kind }; root.add(m); list.push({ o: m, mesh: m, day: hex(day), night: hex(nightC), k, part: kind ?? "ground" }); return m;
    };
    box(x0, -90, GZ - 1, x1 - x0, KERB + 90, 1, "#c3bfb7", "#2a2d36", 0.72);              // pavement
    box(x0, KERB, ROAD_Z, x1 - x0, 3.4, 2.34, "#a9a59d", "#22242c", 0.70, false);       // kerb (its face shades)
    box(x0, KERB + 3.4, ROAD_Z - 1, x1 - x0, 1000, 1, "#6a6d73", "#1a1c23", 0.68);       // road
    // pavement joints every 60 px of the old drawing, and the road's centre dashes
    const lines = [];
    for (let x = x0 - (x0 % 23.2); x < x1; x += 23.2) lines.push(x, GZ + 0.05, 0, x, GZ + 0.05, KERB);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(lines), 3)); // three.js order: x, height, depth
    const joints = new T.LineSegments(g, new T.LineBasicMaterial({ transparent: true })); root.add(joints);
    for (let x = x0 - (x0 % 42.5); x < x1; x += 42.5) box(x, 317, ROAD_Z + 0.02, 17.8, 12.7, 0.1, "#ece6d6", "#8a8676", 0.5);
    for (const d of decals) {
      if (d.kind === "zebra") for (let b = 0; b < 4; b++) box(d.x, d.y + b * 30 / 0.315, ROAD_Z + 0.02, 46.4, 14 / 0.315, 0.1, "#ece6d6", "#8a8676", 0.5);
      else if (d.kind === "drain") box(d.x, KERB + 4, ROAD_Z + 0.02, 15.5, 7, 0.1, "#3a3c42", "#15161b", 0.5);
      else if (d.kind === "manhole") {
        const m = new T.Mesh(new T.CylinderGeometry(10.8, 10.8, 0.3, 28), mat(true)); m.position.set(...K([d.x, d.y, ROAD_Z + 0.15])); root.add(m);
        list.push({ o: m, mesh: m, day: hex("#55585e"), night: hex("#15161b"), k: 0.6, part: "ground" });
      } else if (d.kind === "ball") {
        const m = new T.Mesh(new T.SphereGeometry(5, 20, 14), mat(false)); m.material.uniforms.uFlat.value = 0; m.position.set(...K([d.x, d.y, ROAD_Z + 5]));
        m.userData = { kind: "ball" }; root.add(m); list.push({ o: m, mesh: m, day: hex("#e64a3b"), night: hex("#e64a3b"), k: 0.45, part: "ball" });
      }
    }
    const ground = {
      root, kind: "ground", pieces: list.filter((p) => p.part === "ball"),
      update({ n = 0 } = {}) {
        const dark = hex(NIGHT);
        for (const p of list) { const c = p.day.clone().lerp(p.night, p.k * n); if (p.part === "ball") c.lerp(dark, 0.48 * n); p.mesh.material.uniforms.uColor.value.copy(c); }
        joints.material.color.copy(hex("#c3bfb7").lerp(hex("#2a2d36"), 0.72 * n).lerp(hex("#000000"), 0.1));
        return ground;
      },
      fade(a) { for (const p of list) p.mesh.material.uniforms.uOpacity.value = a; joints.material.opacity = a; return ground; },
      light() { const r = (LIGHT_DEG * Math.PI) / 180, L = new T.Vector3(-Math.sin(r), 0, Math.cos(r)); for (const p of list) p.mesh.material.uniforms.uL.value.copy(L); },
    };
    return ground.update();
  }
  return { init, initStreet, makeHouse, makePiece, makeGround, GZ, makeView, K, get ready() { return !!template; }, get streetReady() { return !!kinds; }, get kinds() { return kinds ? [...kinds.keys()] : []; } };
})();
