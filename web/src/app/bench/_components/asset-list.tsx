"use client";

import { cn } from "cn";
import { useId } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { label, type Asset } from "../_lib/bench-data";
import type { Saved } from "../_lib/changes";
import type { DoorKit, Spec } from "../_lib/kit-types";

export interface AssetListProps {
  assets: Asset[];
  saved: Saved;
  SW: DoorKit["SW"];
  current: string | null;
  onOpen(id: string): void;
  /** The parts of the asset on the bench, in list order. */
  parts: string[];
  /** The parts drawn in the view on screen (others are listed as off); null until the first frame. */
  shownParts: Set<string> | null;
  sel: string | null;
  onSelect(part: string): void;
  onHover(part: string | null): void;
}

const ITEM =
  "flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=true]:bg-muted aria-[current=true]:font-medium motion-reduce:transition-none";
const HEADING = "m-0 px-2 pb-2 text-[13px] font-medium text-balance text-muted-foreground";

// The assets, grouped as on the street, then the parts of the one on the bench.
export function AssetList({ assets, saved, SW, current, onOpen, parts, shownParts, sel, onSelect, onHover }: AssetListProps) {
  const groups = [...new Set(assets.map((a) => a.group))];
  const partsId = useId(), noteId = useId(), offId = useId();
  const notes = current ? saved.notes[current] : undefined;
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="px-3 pt-3 pb-6">
        {groups.map((g) => (
          <section key={g} className="mt-4 first:mt-1" aria-labelledby={`${partsId}-${g}`}>
            <h2 id={`${partsId}-${g}`} className={HEADING}>{g}</h2>
            <ul role="list" className="m-0 flex list-none flex-col gap-px p-0">
              {assets.filter((a) => a.group === g).map((a) => {
                const s = (saved.specs[a.id] ?? a.spec) as Spec | undefined;
                const edited = !!saved.specs[a.id] || Object.keys(saved.notes[a.id] ?? {}).length > 0;
                return (
                  <li key={a.id}>
                    <button type="button" className={ITEM} aria-current={a.id === current} onClick={() => onOpen(a.id)}>
                      {s && <Dot wall={colourOf(SW.wall, s.wall, "#ccc")} door={colourOf(SW.door, s.leaf, "#888")} />}
                      <span className="truncate">{a.name}</span>
                      {edited && <span className="ml-auto text-[13px] font-normal text-muted-foreground">edited</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {parts.length > 0 && (
          <section className="mt-4" aria-labelledby={`${partsId}-parts`}>
            <h2 id={`${partsId}-parts`} className={HEADING}>Parts</h2>
            <span id={noteId} hidden>Has a note.</span>
            <span id={offId} hidden>Not drawn in this view.</span>
            <ul role="list" className="m-0 flex list-none flex-col gap-px p-0" onPointerLeave={() => onHover(null)}>
              {parts.map((p) => {
                const off = !!shownParts && !shownParts.has(p), noted = !!notes?.[p];
                const describedBy = [noted && noteId, off && offId].filter(Boolean).join(" ") || undefined;
                // keyboard focus outlines the part on the model, the way hovering it does
                return (
                  <li key={p}>
                    <button
                      type="button"
                      className={cn(ITEM, off && "text-muted-foreground")}
                      aria-label={label(p)}
                      aria-describedby={describedBy}
                      aria-current={p === sel}
                      onClick={() => onSelect(p)}
                      onPointerEnter={() => onHover(p)}
                      onFocus={(e) => e.currentTarget.matches(":focus-visible") && onHover(p)}
                      onBlur={() => onHover(null)}
                    >
                      <span className="truncate">{label(p)}</span>
                      {noted && <span aria-hidden="true" className="size-1.5 flex-none rounded-full bg-foreground/60" />}
                      {off && <span aria-hidden="true" className="ml-auto text-[13px] font-normal text-muted-foreground">off</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </ScrollArea>
  );
}

function colourOf(set: Record<string, string>, part: unknown, fallback: string): string {
  const key = (part as { color?: string } | undefined)?.color;
  return (key && set[key]) || fallback;
}

// The asset's colours at a glance: wall | door.
function Dot({ wall, door }: { wall: string; door: string }) {
  return (
    <span aria-hidden="true" className="relative flex size-3.5 flex-none overflow-hidden rounded-[4px]">
      <span className="h-full w-[55%]" style={{ background: wall }} />
      <span className="h-full flex-1" style={{ background: door }} />
      <span className="absolute inset-0 rounded-[inherit] ring-1 ring-black/10 ring-inset" />
    </span>
  );
}
