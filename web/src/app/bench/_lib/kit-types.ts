// Minimal hand-written types for the plain-JS door kit (web/public/bench/kit.js): only what the bench uses.
export interface Spec {
  roofStyle?: string;
  name?: string;
  [key: string]: unknown;
}
export interface Template extends Spec {
  label: string;
}
export interface DoorKit {
  TEMPLATES: Record<string, Template>;
  SW: Record<string, Record<string, string>>;
  OUTSIDE_PARTS: string[];
  INSIDE_PARTS: string[];
  scene(spec: Spec, st?: Record<string, unknown>, view?: string, id?: string, over?: unknown): string;
  furniture(kind: string, st?: Record<string, unknown>, over?: unknown): string;
}

// The three.js houses (KK3D in kit.js; the full API is in the header of docs/design/three/kk3d.js).
export interface Box { x: number; y: number; w: number; h: number }
export interface KView {
  place(o: { az: number; el: number; k: number; w: number; h: number; focus: [number, number, number]; at?: [number, number] }): void;
  render(): void;
  pick(x: number, y: number): { part: string } | null;
  add(house: KHouse): KHouse;
  dispose(): void;
}
export interface Look { explode?: number; sel?: string | null; /** 0..1: how far the parts other than sel are dimmed (1 by default) */ dim?: number; hover?: string | null; isolate?: boolean; accent?: string; /** the back and the roof cut away, to look from the hall */ cutaway?: boolean; only?: string[] | null }
export interface KHouse {
  update(spec: Spec, st: Record<string, unknown>, opts?: { blend?: boolean }): KHouse;
  mix(t: number): KHouse;
  set(look: Look): KHouse;
  parts(): Set<string>;
  box(view: KView, part?: string): Box | null;
  centres(view: KView): { part: string; x: number; y: number }[];
  bounds(part?: string): import("three").Box3;
}
export interface KK3DModule {
  init(three: unknown, gltfLoader: unknown, glb: string | ArrayBuffer, swatches: DoorKit["SW"]): Promise<void>;
  makeView(canvas: HTMLCanvasElement, opts?: { pixelRatio?: number }): KView;
  makeHouse(): KHouse;
}
