"use client";

import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { makeAssets, VIEWS, type Asset } from "../_lib/bench-data";
import { KEY, loadSaved, type Saved } from "../_lib/changes";
import type { Mode } from "../_lib/film-api";
import { loadKit, type Kit } from "../_lib/kit";
import type { Spec } from "../_lib/kit-types";
import { Stage, type StageHandle } from "./stage";
import { TopBar } from "./top-bar";
import { useFilm, type FilmState } from "./use-film";

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const wrap360 = (a: number) => ((a % 360) + 360) % 360;
const UI_EASE = [0.23, 1, 0.32, 1] as const;
const MODE_KEY = KEY + "-mode", OPEN_KEY = KEY + "-open";

interface Loaded { kit: Kit; data: ReturnType<typeof makeAssets>; saved: Saved }
interface OnBench { asset: Asset; spec: Spec | null; st: Record<string, unknown> }

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {}
}
const isMode = (m: unknown): m is Mode => m === "svg" || m === "gl" || m === "both";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

// The asset bench: owns what's on the bench and the camera (Motion values), and lays out the top bar, the lists,
// the stage and the inspector.
export function Bench() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [glOk, setGlOk] = useState(true);
  const [mode, setMode] = useState<Mode>("gl");
  const [on, setOn] = useState<OnBench | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [isolate] = useState(false);
  const az = useMotionValue(62), el = useMotionValue(22), zoom = useMotionValue(1), apart = useMotionValue(0);
  const split = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  const stage = useRef<StageHandle>(null);
  const [firstFrame] = useState(deferred);

  const open = useCallback(
    (l: Loaded, id: string) => {
      const a = l.data.byId[id] ?? l.data.ASSETS[0];
      setOn({ asset: a, spec: a.spec ? clone(l.saved.specs[a.id] ?? a.spec) : null, st: { ...clone(a.st), ...(l.saved.st[a.id] ?? {}) } });
      setSel(null);
      setHover(null);
      const v = VIEWS[a.kind][0];
      apart.jump(0);
      az.jump(v[1]);
      el.jump(v[2]);
      zoom.jump(1);
      store(OPEN_KEY, a.id);
    },
    [apart, az, el, zoom],
  );

  useEffect(() => {
    let live = true;
    loadKit().then(
      (kit) => {
        if (!live) return;
        const l: Loaded = { kit, data: makeAssets(kit.DK), saved: loadSaved() };
        const m = readStored(MODE_KEY);
        if (isMode(m)) setMode(m);
        setGlOk(!!kit.KK3D);
        setLoaded(l);
        open(l, readStored(OPEN_KEY) ?? "riya");
      },
      (e: Error) => live && setFailed(e.message),
    );
    return () => {
      live = false;
    };
  }, [open]);

  // only houses are built in Blender so far, and 3D needs WebGL
  const can3d = glOk && on?.asset.kind === "house";
  const shown: Mode = can3d ? mode : "svg";
  const note = !loaded ? null : !glOk ? "3D needs WebGL" : on && on.asset.kind !== "house" ? "3D: houses only so far" : null;

  const chooseMode = (m: Mode) => {
    setMode(m);
    store(MODE_KEY, m);
  };

  // Both <-> one view: the panes slide rather than swap
  const splitReady = useRef(false);
  useEffect(() => {
    if (!on) return;
    const target = shown === "both" ? 1 : 0;
    if (!splitReady.current || reduceMotion) {
      splitReady.current = true;
      split.jump(target);
      return;
    }
    const a = animate(split, target, { duration: 0.45, ease: UI_EASE });
    return () => a.stop();
  }, [on, shown, reduceMotion, split]);

  // the film handle reads the latest state through a ref
  const now = useRef<Pick<FilmState, "asset" | "mode" | "sel" | "spec"> | null>(null);
  useLayoutEffect(() => {
    if (on) now.current = { asset: on.asset.id, mode: shown, sel, spec: on.spec };
  });
  const getState = useCallback((): FilmState => {
    const s = now.current;
    return { asset: s?.asset ?? "", mode: s?.mode ?? "gl", az: wrap360(az.get()), el: el.get(), zoom: zoom.get(), apart: apart.get(), sel: s?.sel ?? null, spec: s?.spec ?? null };
  }, [apart, az, el, zoom]);
  const ready = useCallback(
    () => firstFrame.promise.then(() => document.fonts.ready).then(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))),
    [firstFrame],
  );
  useFilm(getState, ready);

  return (
    <div className="grid h-dvh w-full grid-cols-[232px_minmax(0,1fr)_300px] grid-rows-[56px_minmax(0,1fr)] bg-background text-sm text-foreground">
      <TopBar assetName={on?.asset.name ?? null} mode={on ? shown : null} can3d={!!can3d} onMode={chooseMode} />
      <nav aria-label="Assets and parts" className="min-h-0 border-r bg-background" />
      <main aria-label="Model" data-stage className="relative min-h-0 min-w-0 overflow-hidden bg-muted">
        {loaded && on ? (
          <Stage
            ref={stage}
            kit={loaded.kit}
            asset={on.asset}
            spec={on.spec}
            st={on.st}
            mode={shown}
            az={az}
            el={el}
            zoom={zoom}
            apart={apart}
            split={split}
            sel={sel}
            hover={hover}
            isolate={isolate}
            note={note}
            onPick={setSel}
            onHover={setHover}
            onDrawn={firstFrame.resolve}
            onGlFail={() => setGlOk(false)}
          />
        ) : (
          <p className="m-0 grid h-full place-items-center text-muted-foreground">{failed ? `The house kit didn't load: ${failed}` : "Loading the house kit…"}</p>
        )}
      </main>
      <aside aria-label="Inspector" className="min-h-0 border-l bg-background" />
    </div>
  );
}
