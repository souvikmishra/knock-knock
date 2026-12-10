// Knock Knock houses in 3D (decision 0017): the Blender house (docs/design/models/house.glb) drawn with three.js in the
// kit's illustrated look. Plain browser script; call KK3D.init(THREE, GLTFLoader, glbBase64, DK.SW) once, then make
// views (one per canvas) and houses (one per person).
//
//   const view = KK3D.makeView(canvas);            view.place({ az, el, k, w, h, focus, at }); view.render();
//   const house = KK3D.makeHouse(spec, state);      view.add(house); house.update(spec, state);
//   house.set({ explode, fade, sel, hover, isolate, x });  house.door(theta, knock)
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
  const INDOOR = new Set(["lining", "hall", "hall back", "curtains"]);
  const CUTAWAY = new Set(["back wall", "left wall", "back parapet", "left parapet", "roof deck", "chimney", "skylight", "roof planters", "hall back"]);
  const FIXED = { hall: "#d8cfc0", deck: "#6f6a64", cornice: "#f1ece1", chimney: "#a35f46", chimneypot: "#b07357", skylight: "#e9e4d8", planter: "#b06a46",
    leaf: "#5aa552", windowbox: "#7a5a43", postbox: "#8d2f27", slot: "#1d1a17", cat: "#3a3330", pot: "#9c6a4e", plant: "#4e9a47", paper: "#f6f1e6", tag: "#f4efe4" };
  const NIGHT = "#0d1226", INK_DAY = "#1d1a17", INK_NIGHT = "#efe5d3", GLASS_DAY = "#e8eef0", GLASS_CLOSED = "#2a2e3a";
  const TONE = { faint: 0.14, lo: 0.25, mid: 0.44, edge: 0.58 };
  const LIGHT_DEG = 65; // where the world's light comes from, as a camera azimuth would be
  // The kit's look (lighter tops, sides in four tones, round things shaded smoothly) under ONE light fixed in the world,
  // so a face is the same tone from every camera: the street and the door view are lit the same (round 6.3). The light
  // comes from the front left, 65 degrees round from the facade: no main face sits on a boundary between two tones (the
  // camera-locked light ran exactly along the facade from the street, and rounding put it in the darker tone there).
  const VERT = "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }";
  const FRAG = `uniform vec3 uColor; uniform vec3 uL; uniform float uFlat; uniform float uEmit; uniform float uOpacity; varying vec3 vN;
    void main(){
      vec3 n = normalize(vN); vec3 c;
      if (uEmit > 0.5) c = n.y > 0.5 ? mix(uColor, vec3(1.0), 0.4) : uColor;
      else if (uFlat < 0.5) { float lit = clamp((dot(n, normalize(uL + vec3(0.0, 0.9, 0.0))) + 1.0) / 2.0, 0.0, 1.0); c = mix(mix(uColor, vec3(0.0), 0.26), mix(uColor, vec3(1.0), 0.12), lit); }
      else if (n.y > 0.5) c = mix(uColor, vec3(1.0), 0.17);
      else if (n.y < -0.5) c = mix(uColor, vec3(0.0), 0.26);
      else { vec2 h = length(n.xz) > 1e-4 ? normalize(n.xz) : vec2(0.0, 1.0); float lit = (dot(h, normalize(uL.xz)) + 1.0) / 2.0; float b = clamp(floor(lit * 4.0), 0.0, 3.0);
        float k = b < 0.5 ? 0.26 : b < 1.5 ? 0.18 : b < 2.5 ? 0.11 : 0.05; c = mix(uColor, vec3(0.0), k); }
      gl_FragColor = vec4(c, uOpacity);
    }`;

  async function init(THREE, GLTFLoader, b64, swatches) {
    if (template) return;
    T = THREE; SW = swatches;
    T.ColorManagement.enabled = false; // colours are the kit's sRGB values, drawn as they are
    const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)).buffer;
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
          const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
          const tex = new T.CanvasTexture(cv); tex.flipY = false; // glTF texture coordinates run top to bottom
          p.text = { kind: u.text, canvas: cv, tex, last: "" };
          o.material = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
          o.renderOrder = 2;
        } else {
          // always "transparent", so fading never switches shader programs (a switch compiles a new one: a 200 ms hitch)
          o.material = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
            uniforms: { uColor: { value: new T.Color() }, uL: { value: new T.Vector3() }, uFlat: { value: u.smooth ? 0 : 1 }, uEmit: { value: 0 }, uOpacity: { value: 1 } } });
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
    let spec = null, st = {}, look = { explode: 0, fade: 1, sel: null, hover: null, isolate: false, accent: "#2f5fc4" };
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
      const c = { wall: sw("wall", spec.wall.color), door: sw("door", spec.leaf.color), frame: sw("frame", spec.frame.color), stone: sw("stone", spec.porch.color),
        plinth: SW.stone.grey, sign: sw("sign", spec.sign.color), finish: sw("finish", spec.finish), mat: sw("mat", spec.mat), rug: sw("rug", spec.rug) }[role] ?? FIXED[role] ?? "#cccccc";
      return [hex(c), false];
    }
    const signWidth = () => Math.max(24, (spec.name || "Home").slice(0, 10).length * 4.3 + 12);
    const visitorWidth = () => Math.min(40, Math.max(24, (st.visitor?.name || "").slice(0, 10).length * 4.3 + 12));
    function paint(p) {
      if (p.text.kind === "visitor") {
        // the visitor's calling card: their name on their board colour, readable from inside your door
        const v = st.visitor ?? {}, board = v.sign?.style === "painted" ? "#efe7d6" : SW.sign[v.sign?.color] ?? "#5a3d2b", bc = hex(board);
        const colour = 0.299 * bc.r + 0.587 * bc.g + 0.114 * bc.b > 0.59 ? "#1d1a17" : "#f4efe4", words = (v.name || "").slice(0, 10), key = "visitor" + words + colour;
        if (key === p.text.last) return; p.text.last = key;
        const cv = p.text.canvas, x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height);
        x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "600 76px Inter, system-ui, sans-serif";
        x.fillText(words, cv.width / 2, cv.height / 2 + 4); p.text.tex.needsUpdate = true; return;
      }
      const style = spec.sign.style, words = p.text.kind === "tag" ? st.backAt ?? "Back soon" : (spec.name || "Home").slice(0, 10);
      const ink = SW.sign[spec.sign.color] ?? spec.sign.color;
      const c = hex(ink), lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      const colour = p.text.kind === "tag" ? "#2b2a29" : style === "painted" ? ink : lum > 0.59 ? "#1d1a17" : "#f4efe4";
      const key = words + colour + style + p.text.kind; if (key === p.text.last) return; p.text.last = key;
      const cv = p.text.canvas, x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height);
      x.fillStyle = colour; x.textAlign = "center"; x.textBaseline = "middle";
      x.font = `600 ${p.text.kind === "tag" ? 64 : style === "painted" ? 84 : 76}px Inter, system-ui, sans-serif`;
      x.fillText(words, cv.width / 2, cv.height / 2 + 4); p.text.tex.needsUpdate = true;
    }
    // apply the spec, the state and the look (taken apart, faded, selected) to every piece
    function apply() {
      if (!spec) return;
      const night = !!st.night, ink = hex(night ? INK_NIGHT : INK_DAY), dark = hex(NIGHT), accent = hex(look.accent);
      const sw2 = signWidth(), dx = (sw2 - 24) / 2, vw2 = visitorWidth(), vdx = (vw2 - 24) / 2;
      for (const p of pieces) {
        const on = shows(p.variant) && (!look.isolate || !look.sel || p.part === look.sel) && !(look.cutaway && CUTAWAY.has(p.part));
        p.o.visible = on; if (!on) continue;
        const pos = p.base.clone();
        if (p.part !== "door") pos.addScaledVector(p.explode, look.explode);
        if (p.sign === "board") { p.o.scale.x = sw2 / 24; pos.x += 22 * (1 - sw2 / 24); } else if (p.sign === "left") pos.x -= dx; else if (p.sign === "right") pos.x += dx;
        else if (p.sign === "vboard") { p.o.scale.x = vw2 / 24; pos.x += 22 * (1 - vw2 / 24); } else if (p.sign === "vleft") pos.x -= vdx; else if (p.sign === "vright") pos.x += vdx;
        p.o.position.copy(pos);
        const dim = (look.sel && !look.isolate && p.part !== look.sel ? 0.18 : 1) * look.fade;
        const hl = p.part === look.sel || (p.part === look.hover && look.hover !== look.sel);
        if (p.text) { paint(p); p.o.material.opacity = dim; continue; }
        const [c, emit] = colourOf(p.role), col = night && !emit && !INDOOR.has(p.part) ? c.clone().lerp(dark, 0.48) : c; // the kit's night: toward the night sky
        if (p.mesh) {
          const u = p.mesh.material.uniforms; u.uColor.value.copy(col); u.uEmit.value = emit ? 1 : 0; u.uOpacity.value = dim;
          p.mesh.material.depthWrite = dim > 0.98;
        }
        for (const ln of [p.edges, p.lines]) if (ln) { ln.material.color.copy(hl ? accent : col.clone().lerp(ink, TONE[ln === p.lines ? p.tone : "edge"] ?? 0.44)); ln.material.opacity = dim; ln.visible = dim > 0.01; }
      }
      hinge.position.set(...K([HX, HY, 0])).addScaledVector(pieces.find((p) => p.part === "door")?.explode ?? new T.Vector3(), look.explode);
    }
    const house = {
      root, pieces,
      update(s, state) { spec = s; st = { ...state }; apply(); house.door(st.theta ?? 0, st.knock ?? 0); return house; },
      set(l) { look = { ...look, ...l }; if ("x" in l) root.position.x = l.x; apply(); return house; },
      // only the fade, for every frame of a camera move (colours and options stay as they are)
      fade(a) {
        look.fade = a;
        for (const p of pieces) {
          if (!p.o.visible) continue;
          const dim = (look.sel && !look.isolate && p.part !== look.sel ? 0.18 : 1) * a;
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
      add(h) { houses.push(h); scene.add(h.root); return h; },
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
    stone: "#c9c3b8", tyre: "#2d3036", frame: "#3f6fb6" };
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
  function makePiece(kind, { stretch = 1 } = {}) {
    const root = new T.Group(), list = [];
    for (const src of kinds.get(kind) ?? []) {
      const o = src.clone(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      if (src.userData.stretch === "x") o.scale.x = stretch;
      o.material = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
        uniforms: { uColor: { value: new T.Color() }, uL: { value: new T.Vector3() }, uFlat: { value: src.userData.smooth ? 0 : 1 }, uEmit: { value: 0 }, uOpacity: { value: 1 } } });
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
      at(x, y) { root.position.set(...K([x, y, 0])); return piece; },
      bounds() { const b = new T.Box3(); for (const p of list) b.expandByObject(p.o); return b; },
      box(view) { const b = piece.bounds(); return b.isEmpty() ? null : view.project(b); },
      get width() { const b = new T.Box3(); for (const src of kinds.get(kind) ?? []) { src.geometry.computeBoundingBox(); b.union(src.geometry.boundingBox); } return (b.max.x - b.min.x) * (list[0]?.o.scale.x ?? 1); },
    };
    return piece.update();
  }
  return { init, initStreet, makeHouse, makePiece, makeView, K, get ready() { return !!template; }, get streetReady() { return !!kinds; }, get kinds() { return kinds ? [...kinds.keys()] : []; } };
})();
