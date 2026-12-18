// Timeline and camera maths for the 29 s bench teaser. Pure, deterministic, no dependencies.
// Task 8 (capture) resolves beat actions and camera specs; Task 9 (compose) uses cameraAt and cursorAt.

export const FPS = 30;
export const TOTAL = 870;

/** Where the cursor rests at frame 0, in page px: out of the opening shot, over the inspector's empty lower part. */
export const CURSOR_START = [1290, 700];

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
 *   { at, key: "Escape" }
 *   { at, move: target, frames }
 *   { at, sfx }                         sound only: capture skips it
 * Any action may also carry `sfx: [{ sound, offset?, gain? }]`: a sound from sounds/manifest.json whose hit lands
 * `offset` frames after `at` (gain in dB, on top of the manifest's). sound.mjs adds the mouse and key sounds itself from
 * the click, drag and key actions, so `sfx` holds only what the picture does: a blend landing, parts lifting apart, a snap.
 * Setup and key actions may sit on negative frames: capture plays them as a pre-roll that is never shot, so the
 * film opens on a settled bench. Mouse actions start at frame 0 or later.
 *
 * Camera specs `cam`: { frame, zoom, focus, ease? } where focus is a page-CSS point [x, y] or a
 * target string, resolved at that frame to { frame, zoom, cx, cy, ease? } in comp px via pageToComp.
 * A key's ease shapes the move into it. Two keys with the same zoom and focus hold the camera still.
 *
 * Tuned against the bench at 1440x810 (Task 10). Where things are, in page px:
 *   stage x 232-1140, y 56-810, centre (686, 433); inspector x 1140-1440
 *   the 3D toggle (854, 27); the Apart thumb (859, 775) at 0, 84 px further right at 100
 *   whole-house inspector: Finish chips y 431, wall swatches y 501-537, door swatches y 608-643
 *   the house at 40°/28°: x 465-885, y 155-742; apart, the labels sit in columns at x 252 and x ~1110
 *   the lantern's inspector: Style chips y 185
 * At zoom z the camera sees 1728/z x 972/z page px.
 */
const THUMB = '[data-apart] [data-slot="slider-thumb"]';
const STAGE = "stage:center";
const TOGGLE_3D = '[data-mode-toggle="gl"]';
// Every focus keeps the view inside the frame on its own: cameraAt clamps a view that would leave it, and a move that
// runs into the clamp stops dead on one axis, which reads as a jolt. So no key aims at the toggle itself.
/** Up by the top bar: the mode toggle near the top of the frame, the houses still in view. */
const TOP_BAR = { zoom: 1.2, focus: [850, 315] };
/** The house and the whole-house inspector side by side. */
const CUSTOMISE = { zoom: 1.5, focus: [945, 450] };
/** The whole stage, labels and Apart slider included. */
const WHOLE_STAGE = { zoom: 1.25, focus: STAGE };
/** The lantern, its Style chips and the Apart slider, with room above the chips and below the slider. */
const LANTERN = { zoom: 1.4, focus: [960, 465] };
/** The whole window: the composition's centre, (960, 540), in page px. */
const WINDOW_VIEW = { zoom: 1, focus: [720, 392.4] };

/** Frames a click is held before it lands on `at`, and frames a drag holds still before releasing (capture.mjs). */
export const CLICK_PRESS = 3;
export const DRAG_HOLD = 2;

/** The opening pull-out: the camera holds on the seam, then pulls out to the window. It is fastest midway. */
const PULL = [12, 104];

export const BEATS = [
  {
    // Riya's house, drawn and built, side by side; everything settled before frame 0
    id: "promise", from: 0, to: 105,
    actions: [
      { at: -45, setup: ["open", "riya"] },
      { at: -45, setup: ["setMode", "both"] },
      { at: -45, setup: ["setView", { az: 90, el: 7, zoom: 1 }] },
      { at: -45, setup: ["change", "@night", false] },
      { at: (PULL[0] + PULL[1]) / 2, sfx: [{ sound: "whoosh-long" }] }, // peaks where the pull-out is fastest
    ],
    cam: [
      { frame: 0, zoom: 1.7, focus: STAGE }, // the seam between the drawing and the model
      { frame: PULL[0], zoom: 1.7, focus: STAGE },
      { frame: PULL[1], ...WINDOW_VIEW },
    ],
  },
  {
    // up to the top bar, click 3D: the drawing slides away and the model takes the stage
    id: "into3d", from: 105, to: 180,
    actions: [
      { at: 108, move: TOGGLE_3D, frames: 20 },
      { at: 134, click: TOGGLE_3D, sfx: [{ sound: "swoosh", offset: 7 }] }, // the drawing slides out, fastest ~7 f on
      { at: 142, move: STAGE, frames: 30 }, // down with the camera, ready for the drag
    ],
    cam: [
      { frame: 106, ...WINDOW_VIEW },
      { frame: 130, ...TOP_BAR },
      { frame: 138, ...TOP_BAR },
      { frame: 180, zoom: 1.15, focus: STAGE },
    ],
  },
  {
    // a drag across the stage turns it from straight on (90°, 7°) to three-quarter (40°, 28°): 0.35°/px and 0.3°/px
    id: "tilt", from: 180, to: 285,
    actions: [
      // no whoosh under the turn: the drag's press and release are enough (an air whoosh here didn't earn its place)
      { at: 192, drag: { from: STAGE, by: [143, 70], frames: 72 } },
    ],
    cam: [
      { frame: 262, zoom: 1.3, focus: STAGE },
    ],
  },
  {
    // the whole-house inspector, nothing selected so nothing is dimmed: Brick -> Plaster, a sky wall, an oxblood door
    id: "customise", from: 285, to: 435,
    actions: [
      { at: 318, click: '[data-field="wall.style"][data-value="plaster"]' },
      // each colour blend lands about 6 frames after its click; the finish swaps on the click itself
      { at: 361, click: '[data-field="wall.color"][data-value="sky"]', sfx: [{ sound: "pop", offset: 6 }] },
      { at: 404, click: '[data-field="leaf.color"][data-value="oxblood"]', sfx: [{ sound: "pop", offset: 6 }] },
    ],
    cam: [
      { frame: 270, zoom: 1.3, focus: STAGE },
      { frame: 312, ...CUSTOMISE },
      { frame: 422, ...CUSTOMISE },
    ],
  },
  {
    // a real drag on the Apart thumb, 0 -> 100: the parts separate, then the labels stagger in from 55%
    id: "apart", from: 435, to: 525,
    actions: [
      // the parts start to move 6 frames into the drag and are fully apart by ~505: three soft wooden lifts, rising
      { at: 458, drag: { from: THUMB, by: [84, 0], frames: 50 }, sfx: [{ sound: "lift", offset: 6 }] },
    ],
    cam: [
      { frame: 455, ...WHOLE_STAGE },
    ],
  },
  {
    // the Lantern label, then Globe; Escape clears the selection so nothing stays dimmed
    id: "onething", from: 525, to: 630,
    actions: [
      { at: 545, click: '[data-label="lantern"]' },
      { at: 592, click: '[data-field="lantern"][data-value="globe"]', sfx: [{ sound: "clink", offset: 1 }] }, // swaps on 592
      { at: 610, key: "Escape" },
    ],
    cam: [
      { frame: 548, ...WHOLE_STAGE },
      { frame: 585, ...LANTERN },
      { frame: 606, ...LANTERN }, // the Globe click reads, then the pull-out of beat 7 sets off
    ],
  },
  {
    // the thumb back to 0: the parts return and the house settles at three-quarter; the camera, pulling out since 606
    // (the thumb stays in view all the way), lands still before the cut
    id: "together", from: 630, to: 705,
    actions: [
      // the parts rush back fastest mid-drag (~659) and land together on ~672, before the thumb reaches 0
      { at: 637, drag: { from: THUMB, by: [-84, 0], frames: 45 }, sfx: [{ sound: "rush", offset: 22 }, { sound: "snap", offset: 35 }] },
    ],
    cam: [
      { frame: 700, ...WINDOW_VIEW },
    ],
  },
  {
    // the end card holds 5.5 s (the founder asked for 3 s more than the first cut): the knock, then the music plays out
    id: "endcard", from: 705, to: 870,
    actions: [],
    cam: [], // drawn by compose, no capture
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
