"use client";

import { AnimatePresence, motion, useReducedMotion, type Transition, type Variants } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { label } from "../_lib/bench-data";
import { layoutLabels, type Placed, type Side, type Spot } from "../_lib/label-layout";

const UI_EASE = [0.23, 1, 0.32, 1] as const;
const MARGIN = 20; // from the stage's side to a label
const KNEE = 18; // a leader runs out level from its label this far, then to the part
const JUMP = 12; // a target that moves further than this in one frame (a change of order) is eased to, not jumped to
const TAU = 0.07; // seconds: how quickly an eased label closes on its target (about 95% in 3 TAU)

export interface LabelItem { name: string; side: Side }
interface Els { wrap: HTMLDivElement; tag: HTMLElement; path: SVGPathElement; dot: SVGCircleElement; w: number; h: number }
interface At { x: number; y: number }

/**
 * Where the labels and their leaders are, kept outside React: the stage calls `place` on every frame it draws, and
 * the labels' elements are moved in place (no React render per frame). Each label tracks its part exactly, except
 * when two labels in a column swap order (it eases to its new place over a few frames) or it changes column (it
 * fades in there).
 */
export interface LabelPlacer {
  /** Lay out the labels for these parts; returns them top to bottom, with their side. */
  place(spots: Spot[], w: number, h: number, still: boolean): Placed[];
  register(name: string, els: Omit<Els, "w" | "h">): () => void;
  dispose(): void;
}

export function makeLabelPlacer(): LabelPlacer {
  const els = new Map<string, Els>(), at = new Map<string, At>(), target = new Map<string, Placed>(), easing = new Set<string>();
  let sides = new Map<string, Side>(), W = 0, raf = 0, last = 0, still = false;

  const tagX = (t: Placed, e: Els) => (t.side === "l" ? MARGIN : W - MARGIN - e.w);
  const comeIn = (e: Els, side: Side) => {
    const o = { duration: 200, easing: `cubic-bezier(${UI_EASE.join(", ")})` };
    e.wrap.animate({ opacity: [0, 1], translate: [`${side === "l" ? -6 : 6}px 0`, "0 0"] }, o);
    e.path.animate({ opacity: [0, 1] }, o);
    e.dot.animate({ opacity: [0, 1] }, o);
  };
  function write(e: Els, a: At, t: Placed) {
    e.wrap.style.transform = `translate3d(${a.x.toFixed(1)}px, ${(a.y - e.h / 2).toFixed(1)}px, 0)`;
    const lx = t.side === "l" ? a.x + e.w : a.x, kx = t.side === "l" ? lx + KNEE : lx - KNEE;
    e.path.setAttribute("d", `M${lx.toFixed(1)} ${a.y.toFixed(1)}H${kx.toFixed(1)}L${t.x.toFixed(1)} ${t.y.toFixed(1)}`);
    e.dot.setAttribute("cx", t.x.toFixed(1));
    e.dot.setAttribute("cy", t.y.toFixed(1));
  }
  function step(now: number) {
    const ms = now - last;
    last = now;
    const k = 1 - Math.exp(-(ms > 0 && ms < 50 ? ms : 16.7) / 1000 / TAU);
    for (const [name, e] of els) {
      const t = target.get(name);
      if (!t) continue;
      const x = tagX(t, e), y = t.ly, a = at.get(name);
      if (!a || still || !easing.has(name)) at.set(name, { x, y });
      else {
        a.x += (x - a.x) * k;
        a.y += (y - a.y) * k;
        if (Math.abs(x - a.x) < 0.5 && Math.abs(y - a.y) < 0.5) {
          easing.delete(name);
          at.set(name, { x, y });
        }
      }
      write(e, at.get(name)!, t);
    }
    if (easing.size && !raf) raf = requestAnimationFrame((t) => { raf = 0; step(t); });
  }

  return {
    place(spots, w, h, s) {
      W = w;
      still = s;
      const placed = layoutLabels(spots, w, h, sides);
      sides = new Map(placed.map((p) => [p.name, p.side]));
      for (const p of placed) {
        const was = target.get(p.name), e = els.get(p.name);
        if (was && e && was.side !== p.side) {
          // to the other column: rather than sail across the house, it comes in there the way it first came in
          at.delete(p.name);
          easing.delete(p.name);
          if (!still) comeIn(e, p.side);
        } else if (was && e && Math.abs(was.ly - p.ly) > JUMP) easing.add(p.name);
        target.set(p.name, p);
      }
      step(performance.now());
      return placed;
    },
    register(name, parts) {
      const e: Els = { ...parts, w: parts.tag.offsetWidth, h: parts.tag.offsetHeight };
      els.set(name, e);
      at.delete(name);
      easing.delete(name);
      const t = target.get(name);
      if (t) {
        at.set(name, { x: tagX(t, e), y: t.ly });
        write(e, at.get(name)!, t);
      }
      return () => {
        if (els.get(name) === e) els.delete(name);
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
    },
  };
}

export interface LabelsProps {
  placer: LabelPlacer;
  /** The labels to show, top to bottom; null hides them all. */
  items: LabelItem[] | null;
  sel: string | null;
  onPick(part: string): void;
  onHover(part: string | null): void;
}

// The part labels and their leaders while the house is apart. They come in one after another, each from just outside
// its column, and leave together.
export function Labels({ placer, items, sel, onPick, onHover }: LabelsProps) {
  const reduce = !!useReducedMotion();
  const t: Transition = reduce ? { duration: 0 } : { duration: 0.2, ease: UI_EASE };
  return (
    <AnimatePresence>
      {items && (
        <motion.div
          key="labels"
          className="pointer-events-none absolute inset-0 z-10"
          initial="hidden"
          animate="shown"
          exit={{ opacity: 0, transition: reduce ? { duration: 0 } : { duration: 0.12, ease: UI_EASE } }}
          variants={{ hidden: {}, shown: { transition: { staggerChildren: reduce ? 0 : 0.025 } } }}
        >
          {items.map((i) => (
            <Tag key={i.name} placer={placer} name={i.name} side={i.side} pressed={i.name === sel} t={t} onPick={onPick} onHover={onHover} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const fade: Variants = { hidden: { opacity: 0 }, shown: { opacity: 1 } };
const slide: Variants = { hidden: (side: Side) => ({ x: side === "l" ? -6 : 6 }), shown: { x: 0 } };

interface TagProps { placer: LabelPlacer; name: string; side: Side; pressed: boolean; t: Transition; onPick(part: string): void; onHover(part: string | null): void }

function Tag({ placer, name, side, pressed, t, onPick, onHover }: TagProps) {
  const wrap = useRef<HTMLDivElement>(null), tag = useRef<HTMLButtonElement>(null), path = useRef<SVGPathElement>(null), dot = useRef<SVGCircleElement>(null);
  useLayoutEffect(() => placer.register(name, { wrap: wrap.current!, tag: tag.current!, path: path.current!, dot: dot.current! }), [placer, name]);
  return (
    <motion.div variants={fade} transition={t} className="absolute inset-0">
      <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <path ref={path} fill="none" strokeWidth={1} className="stroke-muted-foreground" />
        <circle ref={dot} r={2.5} strokeWidth={1.5} className="fill-foreground stroke-background" />
      </svg>
      <div ref={wrap} className="absolute top-0 left-0 will-change-transform">
        <motion.div custom={side} variants={slide} transition={t}>
          <Button
            ref={tag}
            data-label={name}
            aria-pressed={pressed}
            variant="outline"
            className="pointer-events-auto h-6 rounded-[6px] px-2 text-[12px] font-medium transition-colors duration-150 active:not-aria-[haspopup]:translate-y-0 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:bg-foreground aria-pressed:hover:text-background motion-reduce:transition-none"
            onClick={() => onPick(name)}
            onPointerEnter={() => onHover(name)}
            onPointerLeave={() => onHover(null)}
          >
            {label(name)}
          </Button>
        </motion.div>
      </div>
    </motion.div>
  );
}
