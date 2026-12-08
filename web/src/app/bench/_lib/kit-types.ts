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
