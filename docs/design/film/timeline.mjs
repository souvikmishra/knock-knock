// Timeline and camera maths for the 26 s bench teaser. Pure, deterministic, no dependencies.
// Task 8 (capture) resolves beat actions and camera specs; Task 9 (compose) uses cameraAt and cursorAt.

export const FPS = 30;
export const TOTAL = 780;

/** Composition size in px. */
export const FRAME = [1920, 1080];
/** The synthetic window: a 28 px title strip with the page content under it. */
export const WINDOW = { x: 160, y: 76, w: 1600, h: 928, strip: 28 };
export const CONTENT = { x: 160, y: 104, w: 1600, h: 900 };
/** The page is captured at this size, in CSS px. */
export const PAGE = [1440, 810];

/** Page CSS px to composition px. */
export function pageToComp([x, y]) {
  return [CONTENT.x + (x * CONTENT.w) / PAGE[0], CONTENT.y + (y * CONTENT.h) / PAGE[1]];
}

/** easeInOutCubic. */
export function land(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

const GLIDE_KNEE = 0.25;
// Quadratic ease-in on [0, knee] joined to a line of slope s that reaches 1 at t = 1.
// C1 at the knee: the quadratic a*t^2 has slope 2*a*knee = s, so a = s / (2*knee).
// Value at the knee is s*knee/2, so 1 = s*knee/2 + s*(1 - knee) gives s = 1 / (1 - knee/2) = 8/7.
const GLIDE_SLOPE = 1 / (1 - GLIDE_KNEE / 2);
const GLIDE_A = GLIDE_SLOPE / (2 * GLIDE_KNEE);

/** Eases in over the first quarter, then holds a constant speed to t = 1. C1, glide(1) === 1. */
export function glide(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < GLIDE_KNEE) return GLIDE_A * t * t;
  return 1 - GLIDE_SLOPE * (1 - t);
}

/**
 * Beat action schema (data only). `at` is the absolute frame. Targets are a CSS selector,
 * "part:<name>" or "stage:center", resolved through rect() at capture time.
 *   { at, setup: [method, ...args] }   calls __bench.film[method](...args)
 *   { at, click: target }
 *   { at, drag: { from: target, by: [dx, dy], frames } | { from: target, to: target, frames } }
 *   { at, key: "e" }
 *   { at, move: target, frames }
 *
 * Camera specs `cam`: { frame, zoom, focus, ease? } where focus is a page-CSS point [x, y] or a
 * target string. Task 8 resolves them to { frame, zoom, cx, cy, ease? } in comp px via pageToComp.
 * These are placeholders from the shot list; Task 10 tunes them against the real page.
 */
export const BEATS = [
  {
    id: "promise", from: 0, to: 105,
    actions: [
      { at: 0, setup: ["open", "riya"] },
      { at: 0, setup: ["setMode", "both"] },
      { at: 0, setup: ["setView", { az: 90, el: 7, zoom: 1 }] },
      { at: 0, setup: ["setDay", true] },
    ],
    cam: [
      { frame: 0, zoom: 1.8, focus: "stage:center" },
      { frame: 105, zoom: 1, focus: [720, 405] },
    ],
  },
  {
    id: "into3d", from: 105, to: 180,
    actions: [
      { at: 112, move: '[data-mode-toggle="gl"]', frames: 14 },
      { at: 130, click: '[data-mode-toggle="gl"]' },
    ],
    cam: [
      { frame: 105, zoom: 1, focus: [720, 405] },
      { frame: 130, zoom: 1.3, focus: '[data-mode-toggle="gl"]' },
      { frame: 180, zoom: 1, focus: "stage:center" },
    ],
  },
  {
    id: "tilt", from: 180, to: 285,
    actions: [
      { at: 186, move: "stage:center", frames: 10 },
      { at: 190, drag: { from: "stage:center", by: [-260, 90], frames: 70 } },
    ],
    cam: [
      { frame: 180, zoom: 1, focus: "stage:center" },
      { frame: 285, zoom: 1.3, focus: "stage:center" },
    ],
  },
  {
    id: "customise", from: 285, to: 435,
    actions: [
      { at: 300, click: '[data-finish="plaster"]' },
      { at: 333, click: '[data-wall-colour]' },
      { at: 366, click: '[data-door-colour]' },
      { at: 399, click: '[data-metal="brass"]' },
    ],
    cam: [
      { frame: 285, zoom: 1.3, focus: "stage:center" },
      { frame: 330, zoom: 1.35, focus: [900, 405] },
      { frame: 435, zoom: 1.35, focus: [900, 405] },
    ],
  },
  {
    id: "apart", from: 435, to: 525,
    actions: [
      { at: 440, key: "e" },
      { at: 445, drag: { from: '[data-apart-slider]', by: [200, 0], frames: 50 } },
    ],
    cam: [
      { frame: 435, zoom: 1.35, focus: [900, 405] },
      { frame: 525, zoom: 1, focus: "stage:center" },
    ],
  },
  {
    id: "onething", from: 525, to: 630,
    actions: [
      { at: 535, click: "part:lantern" },
      { at: 580, click: '[data-variant="globe"]' },
    ],
    cam: [
      { frame: 525, zoom: 1, focus: "stage:center" },
      { frame: 570, zoom: 1.5, focus: "part:lantern" },
      { frame: 630, zoom: 1.5, focus: "part:lantern" },
    ],
  },
  {
    id: "together", from: 630, to: 705,
    actions: [
      { at: 636, drag: { from: '[data-apart-slider]', by: [-200, 0], frames: 50 } },
    ],
    cam: [
      { frame: 630, zoom: 1.5, focus: "part:lantern" },
      { frame: 690, zoom: 1, focus: [720, 405], ease: "glide" },
    ],
  },
  {
    id: "endcard", from: 705, to: 780,
    actions: [],
    cam: [{ frame: 705, zoom: 1, focus: [720, 405] }],
  },
];

/** The end card. The line is a placeholder; the founder will supply the real one. */
export const ENDCARD = { from: 705, title: "Knock Knock", line: "Coming soon" };

const easeFor = (name) => (name === "glide" ? glide : land);

/**
 * Camera at a frame. Keys are { frame, zoom, cx, cy, ease? } in comp px, (cx, cy) the centre of the
 * view. Zoom is interpolated in log space, cx/cy linearly, all with the eased t of the incoming key.
 * The centre is clamped so the visible rect stays inside the frame when zoom >= 1, and centred below.
 */
export function cameraAt(keys, frame) {
  const first = keys[0];
  const last = keys[keys.length - 1];
  let zoom;
  let cx;
  let cy;
  if (frame <= first.frame) ({ zoom, cx, cy } = first);
  else if (frame >= last.frame) ({ zoom, cx, cy } = last);
  else {
    let i = 0;
    while (keys[i + 1].frame <= frame) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const t = easeFor(b.ease)((frame - a.frame) / (b.frame - a.frame));
    zoom = Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * t);
    cx = a.cx + (b.cx - a.cx) * t;
    cy = a.cy + (b.cy - a.cy) * t;
  }
  const [W, H] = FRAME;
  if (zoom < 1) return { zoom, cx: W / 2, cy: H / 2 };
  const hw = W / 2 / zoom;
  const hh = H / 2 / zoom;
  return {
    zoom,
    cx: Math.min(Math.max(cx, hw), W - hw),
    cy: Math.min(Math.max(cy, hh), H - hh),
  };
}

/**
 * Cursor at a frame. Path points are { frame, x, y, down? } in page CSS px. Between points the cursor
 * follows a quadratic Bezier with land timing; the control point is the midpoint pushed 12% of the
 * segment length to the left of travel. `down` is the start point's `down`. Returns { x, y, down }.
 */
export function cursorAt(path, frame) {
  const first = path[0];
  const last = path[path.length - 1];
  if (frame <= first.frame) return { x: first.x, y: first.y, down: !!first.down };
  if (frame >= last.frame) return { x: last.x, y: last.y, down: !!last.down };
  let i = 0;
  while (path[i + 1].frame <= frame) i++;
  const a = path[i];
  const b = path[i + 1];
  const down = !!a.down;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x: a.x, y: a.y, down };
  const t = land((frame - a.frame) / (b.frame - a.frame));
  // Left of travel in screen coordinates (y down) is (dy, -dx) / len.
  const qx = (a.x + b.x) / 2 + (dy / len) * 0.12 * len;
  const qy = (a.y + b.y) / 2 + (-dx / len) * 0.12 * len;
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * qx + t * t * b.x,
    y: u * u * a.y + 2 * u * t * qy + t * t * b.y,
    down,
  };
}
