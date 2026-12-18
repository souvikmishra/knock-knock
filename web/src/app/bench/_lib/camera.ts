import { FOCUS, type Kind } from "./bench-data";

/** The target az (degrees) equivalent to `to` but nearest `from`, so turning never spins the long way round. */
export function shortestTurn(from: number, to: number): number {
  return from + ((((to - from) % 360) + 540) % 360) - 180;
}

export interface CamInput { az: number; el: number; zoom: number; apart: number }
export interface Cam { az: number; el: number; scale: number; size: [number, number]; focus: [number, number, number] }

// Taking it apart needs more room: pull back and look a little higher up. az and el are never rounded.
export function camFor(kind: Kind, { az, el, zoom, apart }: CamInput, w: number, h: number): Cam {
  const f = FOCUS[kind];
  const focus: [number, number, number] = kind === "house" ? [f[0], f[1], f[2] + 18 * apart] : [f[0], f[1], f[2]];
  return { az, el, scale: (Math.min(w, h) / 330) * zoom * (1 - 0.36 * apart), size: [w, h], focus };
}
