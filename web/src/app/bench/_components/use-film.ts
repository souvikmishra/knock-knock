"use client";

import { MotionGlobalConfig, processFrame } from "motion/react";
import { useEffect, type RefObject } from "react";
import type { BenchFilm } from "../_lib/film-api";
import type { StageHandle } from "./stage";

export type FilmState = BenchFilm["state"];
/** What the bench lets the film do: the same functions the UI calls. */
export type FilmActions = Pick<BenchFilm, "open" | "setMode" | "setView" | "setApart" | "select" | "change">;

/**
 * Film mode: every Motion animation runs in JS on the page's clock, stepped once per animation frame. Motion hands
 * opacity and transform to the browser (WAAPI) otherwise, and those run on the browser's own clock, which the film's
 * fake clock can't reach: the labels and the inspector's cross-fade stayed at their first frame. Set before the film
 * starts anything (running WAAPI animations stay on the browser's clock).
 */
export function useFilmClock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    MotionGlobalConfig.useManualTiming = true;
    let raf = 0;
    const tick = () => {
      processFrame(performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      MotionGlobalConfig.useManualTiming = false;
    };
  }, [on]);
}

/**
 * Install `window.__bench.film`, the handle the film capture and the e2e tests drive the bench with.
 * `getState` and `ready` must be stable (they read refs); the actions and the stage are read from refs when called.
 */
export function useFilm(getState: () => FilmState, ready: () => Promise<void>, actions: RefObject<FilmActions | null>, stage: RefObject<StageHandle | null>) {
  useEffect(() => {
    const act = () => {
      if (!actions.current) throw new Error("__bench.film isn't ready yet");
      return actions.current;
    };
    const film: BenchFilm = {
      ready,
      open: (id) => act().open(id),
      setMode: (m) => act().setMode(m),
      setView: (v, o) => act().setView(v, o),
      setApart: (v, o) => act().setApart(v, o),
      select: (p) => act().select(p),
      change: (path, val) => act().change(path, val),
      rect(target) {
        if (target.startsWith("part:")) return stage.current?.rectOfPart(target.slice(5)) ?? null;
        const el = document.querySelector(target);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width || r.height ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
      },
      get state() {
        return getState();
      },
    };
    window.__bench = { film };
    return () => {
      if (window.__bench?.film === film) delete window.__bench;
    };
  }, [getState, ready, actions, stage]);
}
