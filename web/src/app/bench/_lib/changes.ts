import { label, type Asset } from "./bench-data";

export interface Saved {
  specs: Record<string, Record<string, unknown>>;
  st: Record<string, Record<string, unknown>>;
  notes: Record<string, Record<string, string>>;
}
export const KEY = "kk-bench-v1";

export function loadSaved(): Saved {
  const empty: Saved = { specs: {}, st: {}, notes: {} };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) return { ...empty, ...(raw as Partial<Saved>) };
  } catch {}
  return empty;
}
export function save(saved: Saved): void {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
}

export function diff(a: unknown, b: unknown, path = "", out: string[] = []): string[] {
  const ao = (a ?? {}) as Record<string, unknown>, bo = (b ?? {}) as Record<string, unknown>;
  for (const k of new Set([...Object.keys(ao), ...Object.keys(bo)])) {
    const p = path ? path + "." + k : k, x = ao[k], y = bo[k];
    if (x && y && typeof x === "object" && typeof y === "object") diff(x, y, p, out);
    else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(`  ${p}: ${JSON.stringify(x)} -> ${JSON.stringify(y)}`);
  }
  return out;
}

// `assets` comes from makeAssets(DK).ASSETS: the asset list can't exist before the kit loads.
export function changesText(saved: Saved, assets: Asset[]): string {
  const lines = ["Asset bench changes (Knock Knock)", ""];
  for (const a of assets) {
    const d = a.spec && saved.specs[a.id] ? diff(a.spec, saved.specs[a.id]) : [];
    const st = saved.st[a.id] ? diff(a.st, { ...a.st, ...saved.st[a.id] }).map((l) => l.replace("  ", "  state.")) : [];
    const notes = Object.entries(saved.notes[a.id] ?? {}).map(([p, n]) => `  note on ${p === "whole" ? "the whole thing" : label(p)}: ${n.trim().replace(/\s+/g, " ")}`);
    if (d.length || st.length || notes.length) lines.push(`${a.name} (${a.id})`, ...d, ...st, ...notes, "");
  }
  return lines.length > 2 ? lines.join("\n") : "";
}
