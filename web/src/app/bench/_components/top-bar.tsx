"use client";

import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Mode } from "../_lib/film-api";
import type { Theme } from "../_lib/theme";

const UI_EASE = [0.23, 1, 0.32, 1] as const;
const MODES: [Mode, string][] = [["svg", "Drawing"], ["gl", "3D"], ["both", "Both"]];
const TIMES: ["day" | "night", string][] = [["day", "Day"], ["night", "Night"]];
const DOORS: ["open" | "closed", string][] = [["open", "Open"], ["closed", "Closed"]];
const SIDES: ["outside" | "inside", string][] = [["outside", "Outside"], ["inside", "Inside"]];
const THEMES: [Theme, string][] = [["system", "System"], ["light", "Light"], ["dark", "Dark"]];

export interface TopBarProps {
  /** The asset on the bench, once the kit has loaded. */
  assetName: string | null;
  /** The mode on screen; null until the bench has loaded. */
  mode: Mode | null;
  /** 3D and Both are off when there's no WebGL or no 3D model for this asset. */
  can3d: boolean;
  onMode(m: Mode): void;
  /** Night or day for the asset on the bench; null until it has loaded. */
  night: boolean | null;
  onNight(night: boolean): void;
  closed: boolean;
  /** Open / Closed only applies to houses. */
  canClose: boolean;
  onClosed(closed: boolean): void;
  /** A house's outside or inside; null for street pieces (and until the bench has loaded). */
  side: "outside" | "inside" | null;
  onSide(side: "outside" | "inside"): void;
  onReset(): void;
  onCopy(): void;
  copyRef?: Ref<HTMLButtonElement>;
  /** The page's own light or dark: null until read from storage; undefined hides the switch (the film is always light). */
  theme?: Theme | null;
  onTheme(t: Theme): void;
}

export function TopBar({ assetName, mode, can3d, onMode, night, onNight, closed, canClose, onClosed, side, onSide, onReset, onCopy, copyRef, theme, onTheme }: TopBarProps) {
  const ready = mode !== null;
  return (
    <header className="col-span-full flex h-14 min-w-0 items-center gap-3 border-b bg-background px-4 max-[900px]:h-auto max-[900px]:flex-wrap max-[900px]:py-2">
      <h1 className="m-0 text-[15px] font-medium tracking-tight text-balance">Asset bench</h1>
      {assetName && <span className="truncate text-sm text-muted-foreground max-[900px]:hidden">{assetName}</span>}
      <span className="flex-1" />
      <Segmented
        label="Side of the house"
        pill="side-pill"
        options={SIDES}
        value={side}
        isDisabled={() => side === null}
        itemProps={(s) => ({ "data-side-toggle": s })}
        onChange={onSide}
      />
      <Segmented
        label="How it's drawn"
        pill="mode-pill"
        options={MODES}
        value={mode}
        isDisabled={(m) => !ready || (m !== "svg" && !can3d)}
        itemProps={(m) => ({ "data-mode-toggle": m })}
        onChange={onMode}
      />
      <Segmented
        label="Time of day"
        pill="time-pill"
        options={TIMES}
        value={night === null ? null : night ? "night" : "day"}
        isDisabled={() => !ready}
        onChange={(t) => onNight(t === "night")}
      />
      <Segmented
        label="Door state"
        pill="door-pill"
        options={DOORS}
        value={ready ? (closed ? "closed" : "open") : null}
        isDisabled={() => !ready || !canClose}
        onChange={(d) => onClosed(d === "closed")}
      />
      <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
      {theme !== undefined && (
      <Segmented
        label="Page theme"
        pill="theme-pill"
        options={THEMES}
        value={theme}
        isDisabled={() => theme === null}
        className="max-[900px]:order-last"
        onChange={onTheme}
      />
      )}
      <Button variant="outline" className="h-8 rounded-[6px] px-3 text-[13px]" disabled={!ready} onClick={onReset}>
        Reset
      </Button>
      <Button ref={copyRef} className="h-8 rounded-[6px] px-3 text-[13px]" disabled={!ready} onClick={onCopy}>
        Copy changes
      </Button>
    </header>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  /** The layoutId of the sliding pill: one per group. */
  pill: string;
  options: [T, string][];
  value: T | null;
  isDisabled(v: T): boolean;
  itemProps?(v: T): Record<string, string>;
  onChange(v: T): void;
  /** Classes merged over the group's, each item's and the pill's. */
  className?: string;
  itemClassName?: string;
  pillClassName?: string;
}

// A single-choice ToggleGroup whose active pill slides to the option picked.
export function Segmented<T extends string>({ label, pill, options, value, isDisabled, itemProps, onChange, className, itemClassName, pillClassName }: SegmentedProps<T>) {
  const reduce = useReducedMotion();
  return (
    <ToggleGroup
      aria-label={label}
      value={value ? [value] : []}
      onValueChange={(v) => v[0] && onChange(v[0] as T)}
      spacing={0.5}
      className={cn("rounded-[8px] bg-muted p-1", className)}
    >
      {options.map(([v, text]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          {...itemProps?.(v)}
          disabled={isDisabled(v)}
          className={cn(
            "relative h-6 rounded-[6px] px-3 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-transparent hover:text-foreground aria-pressed:bg-transparent aria-pressed:text-foreground motion-reduce:transition-none",
            itemClassName,
          )}
        >
          {value === v && (
            <motion.span
              layoutId={pill}
              aria-hidden="true"
              className={cn("absolute inset-0 rounded-[6px] bg-background ring-1 ring-border", pillClassName)}
              transition={reduce ? { duration: 0 } : { duration: 0.2, ease: UI_EASE }}
            />
          )}
          <span className="relative">{text}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
