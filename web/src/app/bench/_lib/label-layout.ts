export type Side = "l" | "r";
/** A part's centre on the stage, in stage pixels. */
export interface Spot { name: string; x: number; y: number }
/** A spot with its label's column and the height its label sits at (`ly`). */
export interface Placed extends Spot { side: Side; ly: number }

// clear of the readout at the top and the control bar at the bottom; labels at least GAP apart in a column
export const TOP = 104, BOTTOM = 128, GAP = 26;
// how far past the middle a part has to go before its label changes column (a fraction of the stage width)
const STAY = 0.04;

/**
 * Labels in a column on each side of the stage, each as near its part's height as the column allows (bench.mjs
 * drawLabels). `prev` holds the side each label was on last frame: a label only changes side once its part is clearly
 * across the middle, so labels don't flick from side to side while the view turns. Sorted top to bottom.
 */
export function layoutLabels(spots: Spot[], w: number, h: number, prev?: ReadonlyMap<string, Side>): Placed[] {
  const cx = w / 2, stay = w * STAY;
  const placed = spots.map((s): Placed => {
    const was = prev?.get(s.name);
    const side: Side = was === "l" ? (s.x < cx + stay ? "l" : "r") : was === "r" ? (s.x > cx - stay ? "r" : "l") : s.x < cx ? "l" : "r";
    return { ...s, side, ly: s.y };
  });
  for (const side of ["l", "r"] as const) {
    const col = placed.filter((i) => i.side === side).sort((a, b) => a.y - b.y);
    let last = -Infinity;
    for (const i of col) last = i.ly = Math.max(i.y, last + GAP, TOP);
    const over = last - (h - BOTTOM);
    if (over > 0) for (const i of col) i.ly = Math.max(TOP, i.ly - over);
  }
  return placed.sort((a, b) => a.ly - b.ly);
}
