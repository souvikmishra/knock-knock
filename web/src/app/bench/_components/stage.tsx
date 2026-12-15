"use client";

import { animate, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { APART, PART, VIEWS, type Asset } from "../_lib/bench-data";
import { camFor } from "../_lib/camera";
import type { Mode } from "../_lib/film-api";
import type { Kit } from "../_lib/kit";
import type { Box, KHouse, KView, Look, Spec } from "../_lib/kit-types";
import type { Spot } from "../_lib/label-layout";
import { Labels, makeLabelPlacer, type LabelItem, type LabelPlacer } from "./labels";
import "./stage.css";

export interface StageHandle {
  /** Where a part is on screen (viewport CSS px) in the visible view: the 3D view when it shows, else the drawing. */
  rectOfPart(name: string): Box | null;
}
export interface StageProps {
  kit: Kit;
  asset: Asset;
  spec: Spec | null;
  st: Record<string, unknown>;
  /** The last change to spec or st was a colour: ease the 3D colours to it rather than switching. */
  blend?: boolean;
  /** The mode on screen (already forced to "svg" when there is no 3D for this asset). */
  mode: Mode;
  az: MotionValue<number>;
  el: MotionValue<number>;
  zoom: MotionValue<number>;
  apart: MotionValue<number>;
  /** 1 = Both (the two panes side by side), 0 = one view fills the stage. */
  split: MotionValue<number>;
  sel: string | null;
  hover: string | null;
  isolate: boolean;
  /** A short note after the readout, e.g. why there's no 3D. */
  note?: string | null;
  onPick(part: string | null): void;
  onHover(part: string | null): void;
  /** After every frame is drawn. */
  onDrawn?(): void;
  /** The 3D view couldn't be made (no WebGL context): fall back to the drawing. */
  onGlFail?(): void;
  /** The parts drawn on screen (the drawing's when it shows, else the model's), each time that set changes. */
  onParts?(parts: Set<string> | null): void;
  /** E: take it apart, or put it back together. */
  onToggleApart?(): void;
  /** I: isolate the selected part, or show them all again. */
  onToggleIsolate?(): void;
  ref?: Ref<StageHandle>;
}
type Drawn = Omit<StageProps, "ref">;

// The SVG kit and the Blender model side by side at the same camera, or one of them filling the stage.
export function Stage({ ref, ...props }: StageProps) {
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const root = useRef<HTMLDivElement>(null), vSvg = useRef<HTMLDivElement>(null), vGl = useRef<HTMLDivElement>(null);
  const pic = useRef<HTMLDivElement>(null), readout = useRef<HTMLSpanElement>(null);
  const engine = useRef<Engine | null>(null);
  const [placer] = useState(makeLabelPlacer);
  const [labels, setLabels] = useState<LabelItem[] | null>(null);

  useEffect(() => {
    const els = { root: root.current!, vSvg: vSvg.current!, vGl: vGl.current!, pic: pic.current!, readout: readout.current! };
    const e = mountStage(els, () => latest.current, placer, setLabels);
    engine.current = e;
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, [placer]);

  // redraw when anything drawn changes (the Motion values subscribe inside the engine)
  const { asset, spec, st, mode, sel, hover, isolate } = props;
  useLayoutEffect(() => engine.current?.changed(!!latest.current.blend), [spec, st]);
  useEffect(() => engine.current?.modeChanged(mode), [mode]);
  useEffect(() => engine.current?.request(), [asset, spec, st, sel, hover, isolate]);

  useImperativeHandle(ref, () => ({ rectOfPart: (name) => engine.current?.rectOfPart(name) ?? null }), []);

  return (
    <>
    <div
      ref={root}
      tabIndex={0}
      role="application"
      aria-label="Model. Drag or use the arrow keys to turn it, plus and minus to zoom, E to take it apart, I to isolate the selected part, double-click to reset."
      className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset data-dragging:cursor-grabbing"
    >
      <div id="v-svg" ref={vSvg} className="absolute inset-y-0 left-0 overflow-hidden">
        <OutlineFilters />
        <div ref={pic} className="bench-pic absolute inset-y-0 left-0" />
        <span data-cap className="pointer-events-none absolute top-10 left-4 z-10 text-xs font-medium text-muted-foreground">
          Drawing (SVG kit)
        </span>
      </div>
      <div id="v-gl" ref={vGl} className="absolute inset-y-0 overflow-hidden border-border">
        <span data-cap className="pointer-events-none absolute top-10 left-4 z-10 text-xs font-medium text-muted-foreground">
          3D (Blender model)
        </span>
      </div>
      <p data-film-hide className="pointer-events-none absolute top-3.5 left-4 z-10 m-0 text-xs text-muted-foreground tabular-nums">
        <span ref={readout} />
        {props.note && (
          <>
            <span aria-hidden="true"> · </span>
            <span>{props.note}</span>
          </>
        )}
      </p>
      <p data-film-hide aria-hidden="true" className="pointer-events-none absolute top-3.5 right-4 z-10 m-0 text-xs text-muted-foreground">
        Drag to turn · scroll to zoom · double-click to reset
      </p>
    </div>
    <Labels placer={placer} items={labels} sel={sel} onPick={props.onPick} onHover={props.onHover} />
    </>
  );
}

// The drawing's selection and hover outlines (stage.css): the part's solid shape, grown and filled with ink, under the
// part. The threshold leaves out soft light (a lantern's pool, a window's glow), which a drop-shadow would turn into a
// dark halo. The radius is in the drawing's units: drawSvg sets it on every frame, so the outline stays 1.5px (1px for
// hover) on screen at any zoom.
function OutlineFilters() {
  const filter = (id: string, ink: string) => (
    <filter id={id} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
      <feComponentTransfer in="SourceAlpha" result="solid">
        <feFuncA type="linear" slope={3} intercept={-0.8} />
      </feComponentTransfer>
      <feMorphology in="solid" operator="dilate" radius={1} result="grown" />
      <feFlood style={{ floodColor: ink }} />
      <feComposite in2="grown" operator="in" result="outline" />
      <feMerge>
        <feMergeNode in="outline" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      {filter("bench-sel", "var(--foreground)")}
      {filter("bench-hover", "var(--muted-foreground)")}
    </svg>
  );
}

// ---- the drawing engine: plain DOM and rAF, outside React, so each frame is one draw and no React render ----

interface Els { root: HTMLDivElement; vSvg: HTMLDivElement; vGl: HTMLDivElement; pic: HTMLDivElement; readout: HTMLSpanElement }
interface Engine {
  request(): void;
  /** spec or st is a new object; `blend` eases the 3D colours to it. */
  changed(blend: boolean): void;
  modeChanged(m: Mode): void;
  rectOfPart(name: string): Box | null;
  dispose(): void;
}

const wrap360 = (a: number) => ((a % 360) + 360) % 360;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
// a colour change: quick, but spread over several frames
const STATE_EASE = { duration: 0.25, ease: "easeOut" } as const;
// the rest of the house dimming round a picked part, or brightening again: most of the house changes, so gentler
const DIM_EASE = { duration: 0.3, ease: "easeInOut" } as const;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The selection colour in 3D: the page's foreground ink. three.js can't read oklch, so a canvas turns it into hex.
function inkColour(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim();
  const c = document.createElement("canvas").getContext("2d");
  if (!c || !v) return "#171717";
  c.fillStyle = "#171717";
  c.fillStyle = v; // stays #171717 if the browser can't parse it
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
}

function mountStage(els: Els, get: () => Drawn, placer: LabelPlacer, onLabels: (l: LabelItem[] | null) => void): Engine {
  const { root, vSvg, vGl, pic, readout } = els;
  const caps = [...root.querySelectorAll<HTMLElement>("[data-cap]")];
  const selGrow = root.querySelector("#bench-sel feMorphology"), hoverGrow = root.querySelector("#bench-hover feMorphology");
  let raf = 0, size = { w: 0, h: 0 }, single: Mode = get().mode === "both" ? "gl" : get().mode, panes = { svg: 0, gl: 0 };
  let svg: SVGSVGElement | null = null, svgParts = new Set<string>(), partsKey: string | null = null, labelsKey = "";
  let accent = inkColour(), blendNext = false, mixing: AnimationPlaybackControls | null = null;
  // the part the 3D house is dimmed round and how far (0..1): it eases in on a pick and out on a clear, keeping the
  // part it was dimmed round until it has faded back
  let dimTo: string | null = null, dimSel: string | null = null, dimT = 0, dimming: AnimationPlaybackControls | null = null;

  // the 3D view, if this browser can make one
  let gl: { view: KView; house: KHouse; canvas: HTMLCanvasElement; spec: Spec | null; st: unknown; look: string } | null = null;
  const K = get().kit.KK3D;
  if (K) {
    const canvas = document.createElement("canvas");
    canvas.className = "block size-full";
    vGl.append(canvas);
    try {
      const view = K.makeView(canvas);
      gl = { view, house: view.add(K.makeHouse()), canvas, spec: null, st: null, look: "" };
    } catch (e) {
      console.warn("No 3D view: showing the drawing.", e);
      canvas.remove();
      queueMicrotask(() => get().onGlFail?.());
    }
  }

  const request = () => {
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
  };

  function draw() {
    const P = get();
    const { w: W, h: H } = size;
    if (!W || !H) return;
    // Both: the drawing takes split/2 of the stage, from the side of the view that stays when it goes back to one
    const s = P.split.get(), svgFrac = single === "svg" ? 1 - s / 2 : s / 2;
    const svgW = Math.round(W * svgFrac), glW = W - svgW;
    panes = { svg: svgW, gl: P.asset.kind !== "furniture" && gl ? glW : 0 };
    vSvg.style.width = svgW + "px";
    vSvg.style.visibility = svgW > 0 ? "" : "hidden";
    vGl.style.left = svgW + "px";
    vGl.style.width = glW + "px";
    vGl.style.borderLeftWidth = svgW > 0 && glW > 0 ? "1px" : "0";
    vGl.style.visibility = panes.gl > 0 ? "" : "hidden";
    for (const c of caps) c.style.opacity = String(s);

    // A pane narrower than its half of Both is sliding in or out: it draws at its Both size, held against the seam and
    // clipped by the pane, so the view slides rather than shrinking to nothing. A wider pane draws at its own size.
    const bothSvg = Math.round(W / 2), bothGl = W - bothSvg - 1; // the GL pane's 1px seam border
    const svgDrawW = svgW > 0 && svgW < bothSvg ? bothSvg : svgW;
    pic.style.left = svgW - svgDrawW + "px";
    pic.style.width = svgDrawW + "px";
    if (svgW > 0) drawSvg(P, svgDrawW, H);
    else svg = null;
    if (panes.gl > 0) {
      const glDrawW = Math.max(vGl.clientWidth, bothGl);
      if (gl) gl.canvas.style.width = glDrawW + "px";
      drawGl(P, glDrawW, H);
    }
    const shown = svg ? svgParts : gl && panes.gl > 0 ? gl.house.parts() : null;
    const key = shown ? [...shown].sort().join("|") : "";
    if (key !== partsKey) {
      partsKey = key;
      P.onParts?.(shown && new Set(shown));
    }
    drawLabels(P, svgW === W ? "svg" : svgW === 0 && panes.gl > 0 ? "gl" : null, W, H);

    const az = P.az.get(), el = P.el.get(), zoom = P.zoom.get(), apart = P.apart.get();
    readout.textContent = `${Math.round(wrap360(az)) % 360}° round · ${Math.round(el)}° up · ${zoom.toFixed(1)}×` + (apart > 0 ? ` · apart ${Math.round(apart * 100)}%` : "");
    P.onDrawn?.();
  }

  function drawSvg(P: Drawn, w: number, h: number) {
    const { kit: { DK }, asset, spec, st, sel, hover, isolate } = P;
    const apart = P.apart.get();
    const over = camFor(asset.kind, { az: wrap360(P.az.get()), el: P.el.get(), zoom: P.zoom.get(), apart }, w, h);
    if (asset.kind === "furniture") pic.innerHTML = DK.furniture(asset.id, { night: st.night, label: "Knock Lane" }, { ...over, labelled: true });
    else {
      const explode: Record<string, number[]> = {};
      if (apart > 0) for (const [p, o] of Object.entries(APART[asset.kind])) explode[p] = o.map((v) => v * apart);
      pic.innerHTML = DK.scene(spec!, { ...st, explode: apart > 0 ? explode : undefined }, asset.kind === "inside" ? "inside" : "porch", "bench", over);
    }
    svg = pic.firstElementChild as SVGSVGElement | null;
    if (!svg) return;
    svg.classList.toggle("has-sel", !!sel);
    svg.classList.toggle("isolate", isolate && !!sel);
    svgParts = new Set();
    svg.querySelectorAll<SVGGElement>("[data-part]").forEach((g) => {
      g.classList.toggle("sel", g.dataset.part === sel);
      g.classList.toggle("hover", g.dataset.part === hover);
      if (g.firstElementChild) svgParts.add(g.dataset.part!);
    });
    if (isolate && sel) fitTo(svg, sel, w, h);
    // the outlines' radius is in the drawing's units: keep them 1.5px (selected) and 1px (hover) on screen
    const k = svg.getScreenCTM()?.a || 1;
    selGrow?.setAttribute("radius", (1.5 / k).toFixed(3));
    hoverGrow?.setAttribute("radius", (1 / k).toFixed(3));
  }

  // labels with leaders while it's apart, over one view (not Both): placed on every frame, shown from 0.55 apart
  function drawLabels(P: Drawn, one: "svg" | "gl" | null, w: number, h: number) {
    let list: LabelItem[] | null = null;
    const apart = P.apart.get();
    if (apart > 0 && one && P.asset.kind !== "furniture") {
      const placed = placer.place(one === "svg" ? svgSpots() : glSpots(), w, h, still());
      if (apart >= 0.55 && !(P.isolate && P.sel) && placed.length) list = placed.map((p) => ({ name: p.name, side: p.side }));
    }
    // React only hears when the set of labels (or a label's side) changes
    const key = list ? list.map((i) => i.name + ":" + i.side).sort().join("|") : "";
    if (key !== labelsKey) {
      labelsKey = key;
      onLabels(list);
    }
  }
  // where each named part's centre is on the stage
  function svgSpots(): Spot[] {
    if (!svg) return [];
    const r = root.getBoundingClientRect(), boxes = new Map<string, { l: number; t: number; r: number; b: number }>();
    for (const g of svg.querySelectorAll<SVGGElement>("[data-part]")) {
      const name = g.dataset.part!;
      if (!PART[name] || !g.firstElementChild) continue;
      const b = g.getBoundingClientRect(), u = boxes.get(name);
      if (b.width < 1 || b.height < 1) continue;
      boxes.set(name, u ? { l: Math.min(u.l, b.left), t: Math.min(u.t, b.top), r: Math.max(u.r, b.right), b: Math.max(u.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom });
    }
    return [...boxes].map(([name, b]) => ({ name, x: (b.l + b.r) / 2 - r.left, y: (b.t + b.b) / 2 - r.top }));
  }
  function glSpots(): Spot[] {
    if (!gl) return [];
    return gl.house.centres(gl.view).filter((c) => PART[c.part]).map((c) => ({ name: c.part, x: panes.svg + c.x, y: c.y }));
  }

  // isolate: frame the selected part
  function fitTo(s: SVGSVGElement, name: string, w: number, h: number) {
    const g = s.querySelector<SVGGraphicsElement>(`[data-part="${CSS.escape(name)}"]`);
    const b = g?.getBBox();
    if (!b?.width) return;
    const pad = Math.max(b.width, b.height) * 0.35 + 12;
    const k = Math.max((b.width + pad * 2) / w, (b.height + pad * 2) / h), vw = w * k, vh = h * k;
    s.setAttribute("viewBox", `${b.x + b.width / 2 - vw / 2} ${b.y + b.height / 2 - vh / 2} ${vw} ${vh}`);
  }

  function drawGl(P: Drawn, w: number, h: number) {
    if (!gl || w < 1) return;
    const { spec, st, sel, hover, isolate } = P;
    const apart = P.apart.get();
    if (gl.spec !== spec || gl.st !== st) {
      // a colour change eases from the colours on screen to the new ones; anything else switches
      const blend = blendNext && gl.spec !== null, house = gl.house;
      blendNext = false;
      mixing?.stop();
      mixing = null;
      house.update(spec!, st, blend ? { blend: true } : undefined);
      if (blend) mixing = animate(0, 1, { ...STATE_EASE, onUpdate: (t) => { house.mix(t); request(); } });
      gl.spec = spec;
      gl.st = st;
    }
    if (sel !== dimTo) {
      dimTo = sel;
      dimming?.stop();
      dimming = null;
      if (sel) dimSel = sel; // from one part to another: the dim stays, round the new part
      const to = sel ? 1 : 0;
      if (still()) {
        dimT = to;
        if (!sel) dimSel = null;
      } else {
        dimming = animate(dimT, to, {
          ...DIM_EASE,
          onUpdate: (v) => { dimT = v; request(); },
          onComplete: () => { if (!dimTo) dimSel = null; request(); },
        });
      }
    }
    const look: Look = { explode: apart, sel: dimSel, dim: dimT, hover, isolate, accent, cutaway: P.asset.kind === "inside" }, key = JSON.stringify(look);
    if (key !== gl.look) {
      gl.house.set(look);
      gl.look = key;
    }
    const cam = camFor(P.asset.kind, { az: wrap360(P.az.get()), el: P.el.get(), zoom: P.zoom.get(), apart }, w, h);
    let focus = cam.focus, k = cam.scale * Math.sqrt(1.6);
    if (isolate && sel) {
      const b = gl.house.bounds(sel);
      if (!b.isEmpty()) {
        const c = b.getCenter(b.min.clone());
        focus = [c.x, c.z, c.y];
        k = (Math.min(w, h) * 0.6) / Math.max(1, b.getSize(b.min.clone()).length());
      }
    }
    gl.view.place({ az: cam.az, el: cam.el, k, w, h, focus });
    gl.view.render();
  }

  function rectOfPart(name: string): Box | null {
    if (gl && panes.gl > 0 && (get().mode === "gl" || panes.svg === 0)) {
      const b = gl.house.box(gl.view, name), r = gl.canvas.getBoundingClientRect();
      return b && { x: r.left + b.x, y: r.top + b.y, w: b.w, h: b.h };
    }
    const g = svg?.querySelector(`[data-part="${CSS.escape(name)}"]`);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return r.width || r.height ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
  }

  // ---- input: drag to turn, wheel to zoom, double-click to reset, keys ----
  const stopCamera = () => { const P = get(); P.az.stop(); P.el.stop(); P.zoom.stop(); };
  const partAt = (e: PointerEvent): string | null => {
    const hit = (e.target as Element).closest?.("[data-part]");
    if (hit && pic.contains(hit)) return hit.getAttribute("data-part");
    if (!gl || !panes.gl || !vGl.contains(e.target as Node)) return null;
    const r = gl.canvas.getBoundingClientRect();
    return gl.view.pick(e.clientX - r.left, e.clientY - r.top)?.part ?? null;
  };
  let drag: { x: number; y: number; az: number; el: number; moved: number; part: string | null } | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    root.setPointerCapture(e.pointerId);
    stopCamera(); // the new input wins: no snap back to a preset's target
    const P = get();
    drag = { x: e.clientX, y: e.clientY, az: P.az.get(), el: P.el.get(), moved: 0, part: partAt(e) };
  };
  const onMove = (e: PointerEvent) => {
    const P = get();
    if (!drag) {
      if (P.asset.kind !== "furniture") { const p = partAt(e); if (p !== P.hover) P.onHover(p); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (drag.moved < 4) return;
    root.dataset.dragging = "";
    P.az.set(wrap360(drag.az - dx * 0.35));
    P.el.set(clamp(drag.el + dy * 0.3, 0, 89));
  };
  const onUp = () => {
    if (!drag) return;
    const d = drag, P = get();
    drag = null;
    delete root.dataset.dragging;
    if (d.moved < 4 && P.asset.kind !== "furniture") P.onPick(d.part);
  };
  const onLeave = () => { if (!drag && get().hover) get().onHover(null); };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const { zoom } = get();
    zoom.stop();
    zoom.set(clamp(zoom.get() * Math.exp(-e.deltaY * 0.0015), 0.5, 3.5));
  };
  const onDbl = () => {
    const P = get(), v = VIEWS[P.asset.kind][0];
    stopCamera();
    P.az.set(v[1]);
    P.el.set(v[2]);
    P.zoom.set(1);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]")) return;
    const P = get(), step = e.shiftKey ? 15 : 5;
    const turn = (mv: MotionValue<number>, v: number) => { mv.stop(); mv.set(v); };
    if (e.key === "ArrowLeft") turn(P.az, wrap360(P.az.get() + step));
    else if (e.key === "ArrowRight") turn(P.az, wrap360(P.az.get() - step));
    else if (e.key === "ArrowUp") turn(P.el, Math.min(89, P.el.get() + step));
    else if (e.key === "ArrowDown") turn(P.el, Math.max(0, P.el.get() - step));
    else if (e.key === "+" || e.key === "=") turn(P.zoom, Math.min(3.5, P.zoom.get() * 1.15));
    else if (e.key === "-") turn(P.zoom, Math.max(0.5, P.zoom.get() / 1.15));
    else if (e.key === "Escape") P.onPick(null);
    else if (e.key === "e" || e.key === "E") P.onToggleApart?.();
    else if (e.key === "i" || e.key === "I") P.onToggleIsolate?.();
    else return;
    e.preventDefault();
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onUp);
  root.addEventListener("pointerleave", onLeave);
  root.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("dblclick", onDbl);
  document.addEventListener("keydown", onKey);

  // redraw on every change of a Motion value or of the stage's size; at most one draw per frame
  const P0 = get();
  const offs = [P0.az, P0.el, P0.zoom, P0.apart, P0.split].map((v) => v.on("change", request));
  const ro = new ResizeObserver(([entry]) => {
    size = { w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height) };
    request();
  });
  ro.observe(root);
  // a change of theme changes the selection ink
  const theme = new MutationObserver(() => {
    const ink = inkColour();
    if (ink !== accent) {
      accent = ink;
      request();
    }
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

  return {
    request,
    changed(blend) {
      blendNext = blend && !!gl && panes.gl > 0 && !still();
      request();
    },
    modeChanged(m) {
      if (m !== "both") single = m;
      request();
    },
    rectOfPart,
    dispose() {
      cancelAnimationFrame(raf);
      mixing?.stop();
      dimming?.stop();
      placer.dispose();
      offs.forEach((off) => off());
      ro.disconnect();
      theme.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("dblclick", onDbl);
      document.removeEventListener("keydown", onKey);
      gl?.view.dispose();
      gl?.canvas.remove();
      pic.textContent = "";
    },
  };
}
