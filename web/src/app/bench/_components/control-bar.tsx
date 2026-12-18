"use client";

import { useMotionValueEvent, type MotionValue } from "motion/react";
import { useId, useState } from "react";
import { Kbd } from "@/components/ui/kbd";
import { Slider } from "@/components/ui/slider";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Segmented } from "./top-bar";

export interface ControlBarProps {
  views: [name: string, az: number, el: number][];
  /** The preset on screen (or being turned to); null when the view is none of them. */
  view: string | null;
  onView(name: string): void;
  apart: MotionValue<number>;
  /** Street pieces aren't split into parts yet: no Apart or Isolate for them. */
  parted: boolean;
  /** The Apart slider, 0..1: sets it directly. */
  onApart(v: number): void;
  isolate: boolean;
  onIsolate(): void;
}

// Bottom centre of the stage: the view presets, how far apart the house is, and Isolate.
export function ControlBar({ views, view, onView, apart, parted, onApart, isolate, onIsolate }: ControlBarProps) {
  const id = useId();
  // the slider follows apart however it moves (E, the film, a drag), re-rendering only when the whole percent changes
  const [pct, setPct] = useState(() => Math.round(apart.get() * 100));
  useMotionValueEvent(apart, "change", (v) => setPct(Math.round(v * 100)));
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
      <div
        role="group"
        aria-label="View"
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-[8px] border bg-background p-1 shadow-xs"
      >
        <Segmented
          label="View presets"
          pill="view-pill"
          options={views.map(([name]): [string, string] => [name, name])}
          value={view}
          isDisabled={() => false}
          itemProps={(name) => ({ "data-view": name })}
          onChange={onView}
          className="bg-transparent p-0"
          itemClassName="h-7 px-2.5"
          pillClassName="bg-muted ring-0"
        />
        {parted && (
          <>
            <Divider />
            <Tooltip>
              <TooltipTrigger render={<div className="flex h-7 items-center gap-3 px-2" />}>
                <span id={id} className="text-[13px] font-medium text-muted-foreground">
                  Apart
                </span>
                <Slider data-apart aria-labelledby={id} value={[pct]} min={0} max={100} format={PERCENT} onValueChange={(v) => onApart((Array.isArray(v) ? v[0] : (v as number)) / 100)} className="data-horizontal:w-24" />
              </TooltipTrigger>
              <TooltipContent className="motion-reduce:animate-none">
                Take it apart <Kbd>E</Kbd>
              </TooltipContent>
            </Tooltip>
            <Divider />
            <Tooltip>
              <TooltipTrigger
                render={
                  <Toggle
                    pressed={isolate}
                    onPressedChange={() => onIsolate()}
                    className="h-7 rounded-[6px] px-2.5 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
                  />
                }
              >
                Isolate
              </TooltipTrigger>
              <TooltipContent className="motion-reduce:animate-none">
                Show only the selected part <Kbd>I</Kbd>
              </TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </div>
  );
}

// screen readers hear "40%" rather than a bare "40"
const PERCENT: Intl.NumberFormatOptions = { style: "unit", unit: "percent" };
const Divider = () => <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />;
