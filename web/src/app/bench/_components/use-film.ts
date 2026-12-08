"use client";

import { useEffect } from "react";
import type { BenchFilm } from "../_lib/film-api";

export type FilmState = BenchFilm["state"];

/**
 * Install `window.__bench.film`, the handle the film capture and the e2e tests drive the bench with.
 * So far it has `ready()` and `state`; the rest of the BenchFilm contract comes with the film hooks.
 * `getState` and `ready` must be stable (they read refs).
 */
export function useFilm(getState: () => FilmState, ready: () => Promise<void>) {
  useEffect(() => {
    const notYet = (name: string) => () => {
      throw new Error(`__bench.film.${name}() isn't built yet`);
    };
    const film: BenchFilm = {
      ready,
      open: notYet("open"),
      setMode: notYet("setMode"),
      setView: notYet("setView"),
      setApart: notYet("setApart"),
      select: notYet("select"),
      change: notYet("change"),
      rect: notYet("rect"),
      get state() {
        return getState();
      },
    };
    window.__bench = { film };
    return () => {
      if (window.__bench?.film === film) delete window.__bench;
    };
  }, [getState, ready]);
}
