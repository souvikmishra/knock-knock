"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Mode } from "../_lib/film-api";

const MODES: [Mode, string][] = [["svg", "Drawing"], ["gl", "3D"], ["both", "Both"]];

export interface TopBarProps {
  /** The asset on the bench, once the kit has loaded. */
  assetName: string | null;
  /** The mode on screen; null until the bench has loaded. */
  mode: Mode | null;
  /** 3D and Both are off when there's no WebGL or no 3D model for this asset. */
  can3d: boolean;
  onMode(m: Mode): void;
}

export function TopBar({ assetName, mode, can3d, onMode }: TopBarProps) {
  return (
    <header className="col-span-full flex h-14 min-w-0 items-center gap-3 border-b bg-background px-4">
      <h1 className="m-0 text-[15px] font-medium tracking-tight">Asset bench</h1>
      {assetName && <span className="truncate text-sm text-muted-foreground">{assetName}</span>}
      <span className="flex-1" />
      <ToggleGroup
        aria-label="How it's drawn"
        value={mode ? [mode] : []}
        onValueChange={(v) => v[0] && onMode(v[0] as Mode)}
        spacing={0.5}
        className="rounded-[8px] bg-muted p-0.5"
      >
        {MODES.map(([m, label]) => (
          <ToggleGroupItem
            key={m}
            value={m}
            data-mode-toggle={m}
            disabled={!mode || (m !== "svg" && !can3d)}
            className="h-7 rounded-[6px] px-3 text-[13px] text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-border"
          >
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </header>
  );
}
