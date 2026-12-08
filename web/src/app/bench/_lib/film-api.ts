export type Mode = "svg" | "gl" | "both";
export interface BenchFilm {
  ready(): Promise<void>;                       // kit, GL view and fonts loaded, first frame drawn
  open(id: string): void;
  setMode(m: Mode): void;
  setView(v: { az?: number; el?: number; zoom?: number }, o?: { animate?: boolean }): void;
  setApart(v: number, o?: { animate?: boolean }): void;
  select(part: string | null): void;
  change(path: string, val: unknown): void;
  rect(target: string): { x: number; y: number; w: number; h: number } | null; // CSS selector, or "part:<name>" on the visible view
  readonly state: { asset: string; mode: Mode; az: number; el: number; zoom: number; apart: number; sel: string | null; spec: unknown };
}
declare global { interface Window { __bench?: { film: BenchFilm } } }
