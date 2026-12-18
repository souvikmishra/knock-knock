"use client";

import { animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { insideOf, isSwatchPath, makeAssets, partsHere, VIEWS, type Asset } from "../_lib/bench-data";
import { shortestTurn } from "../_lib/camera";
import { changesText, KEY, loadSaved, save, type Saved } from "../_lib/changes";
import type { Mode } from "../_lib/film-api";
import { loadKit, type Kit } from "../_lib/kit";
import type { Spec } from "../_lib/kit-types";
import { isDark, isTheme, THEME_KEY, type Theme } from "../_lib/theme";
import { AssetList } from "./asset-list";
import { ControlBar } from "./control-bar";
import { CopyBox } from "./copy-box";
import { Inspector } from "./inspector";
import { Stage, type StageHandle } from "./stage";
import { Toast, useToast } from "./toast";
import { TopBar } from "./top-bar";
import { useFilm, useFilmClock, type FilmActions, type FilmState } from "./use-film";

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const wrap360 = (a: number) => ((a % 360) + 360) % 360;
const UI_EASE = [0.23, 1, 0.32, 1] as const;
// presets turn the camera on a spring that settles in about half a second, without overshoot
const PRESET = { type: "spring", visualDuration: 0.5, bounce: 0 } as const;
const MODE_KEY = KEY + "-mode", OPEN_KEY = KEY + "-open", SIDE_KEY = KEY + "-side";
// read when a move starts, so it follows the setting even if it changes while the bench is open
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Loaded { kit: Kit; data: ReturnType<typeof makeAssets> }
/**
 * What's on the bench. Never changed in place: the stage only rebuilds the 3D house when spec or st is a new object.
 * `blend` marks a colour change, which the 3D view eases to.
 */
interface OnBench { asset: Asset; spec: Spec | null; st: Record<string, unknown>; blend?: boolean }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const setp = (o: Obj, path: string, val: unknown) => {
  const ks = path.split("."), last = ks.pop()!;
  ks.reduce<Obj>((v, k) => (isObj(v[k]) ? v[k] : (v[k] = {})) as Obj, o)[last] = val;
};
// a saved spec over the asset's own, so one saved before the kit grew a key still draws
const merge = (base: Obj, over: Obj): Obj => {
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(base[k]) ? merge(base[k], v) : v;
  return out;
};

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

// film mode: nothing moves on its own, and nothing but the bench is on screen (Next's dev badge is a custom element)
const FILM_CSS = `*, *::before, *::after { transition: none !important; animation: none !important; }
[data-film-hide], nextjs-portal { display: none !important; }`;

const noSubscribe = () => () => {};

// the theme pick, read from storage: this tab's changes and other tabs' (the storage event)
const themeListeners = new Set<() => void>();
const readTheme = (): Theme => {
  const t = readStored(THEME_KEY);
  return isTheme(t) ? t : "system";
};
function subscribeTheme(l: () => void) {
  themeListeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    themeListeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
const filmFromUrl = () => new URLSearchParams(window.location.search).get("film") === "1";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

// The asset bench: owns what's on the bench, the saved changes and the camera (Motion values), and lays out the top
// bar, the lists, the stage and the inspector.
export function Bench() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [glOk, setGlOk] = useState(true);
  const [mode, setMode] = useState<Mode>("gl");
  const [on, setOnState] = useState<OnBench | null>(null);
  const [saved, setSavedState] = useState<Saved>({ specs: {}, st: {}, notes: {} });
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [isolate, setIsolate] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [shownParts, setShownParts] = useState<Set<string> | null>(null);
  const [copyText, setCopyText] = useState<string | null>(null);
  const [toastShown, toast] = useToast();
  const copyButton = useRef<HTMLButtonElement>(null);
  const az = useMotionValue(62), el = useMotionValue(22), zoom = useMotionValue(1), apart = useMotionValue(0);
  const split = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  const stage = useRef<StageHandle>(null);
  const [firstFrame] = useState(deferred);

  // the latest bench and saved changes, for handlers that run twice before React renders (the film calls them back to back)
  const onRef = useRef<OnBench | null>(null), savedRef = useRef(saved);
  // a house's outside or inside: the same asset and spec, from the street or from the hall
  // (the film is always the outside, as approved)
  const sideRef = useRef<"outside" | "inside">(typeof window !== "undefined" && !filmFromUrl() && readStored(SIDE_KEY) === "inside" ? "inside" : "outside");
  // where apart is heading, and the camera turn that goes with taking it apart from straight on
  const apartTo = useRef(0), apartTurn = useRef<AnimationPlaybackControls[]>([]);
  const setOn = useCallback((next: OnBench) => {
    onRef.current = next;
    setOnState(next);
  }, []);
  const commit = useCallback((next: Saved) => {
    savedRef.current = next;
    setSavedState(next);
    save(next);
  }, []);

  const open = useCallback(
    (l: Loaded, id: string) => {
      const base = l.data.byId[id] ?? l.data.ASSETS[0], s = savedRef.current;
      const a = sideRef.current === "inside" ? insideOf(base) : base;
      // always a copy: saved changes are kept by asset id, so a house's outside and inside share them
      const spec = a.spec ? (clone(s.specs[a.id] ? merge(a.spec, s.specs[a.id]) : a.spec) as Spec) : null;
      setOn({ asset: a, spec, st: { ...clone(a.st), ...clone(s.st[a.id] ?? {}) } });
      setSel(null);
      setHover(null);
      setIsolate(false);
      const v = VIEWS[a.kind][0];
      apartTo.current = 0;
      apart.jump(0);
      az.jump(v[1]);
      el.jump(v[2]);
      zoom.jump(1);
      store(OPEN_KEY, a.id);
    },
    [apart, az, el, zoom, setOn],
  );

  // Outside / Inside: keep the spec, the state and the selection's colours; only the camera and what's drawn change
  const chooseSide = (side: "outside" | "inside") => {
    const cur = onRef.current;
    if (!loaded || !cur || side === sideRef.current) return;
    sideRef.current = side;
    store(SIDE_KEY, side);
    const base = loaded.data.byId[cur.asset.id];
    if (!base || base.kind === "furniture") return;
    const asset = side === "inside" ? insideOf(base) : base;
    setOn({ ...cur, asset, st: side === "inside" ? { ...cur.st, theta: 0 } : cur.st });
    setSel(null);
    setHover(null);
    setIsolate(false);
    const v = VIEWS[asset.kind][0];
    apartTo.current = 0;
    apart.jump(0);
    az.jump(v[1]);
    el.jump(v[2]);
    zoom.jump(1);
  };

  useEffect(() => {
    let live = true;
    loadKit().then(
      (kit) => {
        if (!live) return;
        const l: Loaded = { kit, data: makeAssets(kit.DK) };
        const s = loadSaved();
        savedRef.current = s;
        setSavedState(s);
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

  // only houses (outside and inside) are built in Blender so far, and 3D needs WebGL
  const can3d = glOk && !!on && on.asset.kind !== "furniture";
  const shown: Mode = can3d ? mode : "svg";
  const note = !loaded ? null : !glOk ? "3D needs WebGL" : on && on.asset.kind === "furniture" ? "3D: houses only so far" : null;

  const chooseMode = (m: Mode) => {
    setMode(m);
    store(MODE_KEY, m);
  };

  // nothing picked: nothing to isolate
  const select = useCallback((p: string | null) => {
    setSel(p);
    if (!p) setIsolate(false);
  }, []);
  const toggleIsolate = () => {
    if (on?.asset.kind === "furniture") return;
    if (!sel) return toast("Pick a part first");
    setIsolate((i) => !i);
  };

  // ---- the camera: presets, taking it apart. az is never wrapped while it moves (only for display), so a turn
  // through 0° never jumps ----

  // spring to a preset the short way round; any drag, key or wheel stops it where it is
  const goView = useCallback(
    (name: string) => {
      const cur = onRef.current, v = cur && VIEWS[cur.asset.kind].find((x) => x[0] === name);
      if (!v) return;
      setView(name);
      if (still()) {
        az.jump(v[1]);
        el.jump(v[2]);
        zoom.jump(1);
        return;
      }
      animate(az, shortestTurn(az.get(), v[1]), PRESET);
      animate(el, v[2], PRESET);
      animate(zoom, 1, PRESET);
    },
    [az, el, zoom],
  );
  // the preset pressed: the one being turned to, else the one the camera is exactly at. Also checked when a move ends
  // or is stopped: a key that stops one axis mid-turn leaves the other turning, and its last change comes while it is
  // still animating. In a microtask, so a move that replaces another (a second preset) has started by then.
  useEffect(() => {
    const sync = () => {
      const cur = onRef.current;
      if (!cur || az.isAnimating() || el.isAnimating()) return;
      const a = Math.round(wrap360(az.get())) % 360, e = Math.round(el.get());
      setView(VIEWS[cur.asset.kind].find((v) => v[1] === a && v[2] === e)?.[0] ?? null);
    };
    const settled = () => queueMicrotask(sync);
    const offs = [az, el].flatMap((mv) => [mv.on("change", sync), mv.on("animationComplete", settled), mv.on("animationCancel", settled)]);
    return () => offs.forEach((off) => off());
  }, [az, el]);

  // Take it apart (1) or put it together (0), with the UI ease. From straight on, the parts that come toward you
  // hide each other, so a house also turns to a three-quarter view as it comes apart.
  const setApart = useCallback(
    (target: number) => {
      const cur = onRef.current;
      if (!cur || cur.asset.kind === "furniture") return;
      apartTo.current = target;
      apartTurn.current.forEach((a) => a.stop());
      apartTurn.current = [];
      const turn = target > 0 && cur.asset.kind === "house" && el.get() < 15 && Math.abs(wrap360(az.get()) - 90) < 25;
      if (turn) setView(null);
      if (still()) {
        apart.jump(target);
        if (turn) {
          az.jump(40);
          el.jump(28);
        }
        return;
      }
      const t = { duration: (300 + Math.abs(target - apart.get()) * 200 + (turn ? 150 : 0)) / 1000, ease: UI_EASE };
      animate(apart, target, t);
      if (turn) apartTurn.current = [animate(az, shortestTurn(az.get(), 40), t), animate(el, 28, t)];
    },
    [apart, az, el],
  );
  const toggleApart = () => setApart(apartTo.current > 0.5 ? 0 : 1);
  // the slider sets apart directly: whatever was moving it stops first
  const dragApart = (v: number) => {
    apart.stop();
    apartTurn.current.forEach((a) => a.stop());
    apartTurn.current = [];
    apartTo.current = v;
    apart.set(v);
  };

  // a new spec (or st) on every change, saved whole the way the old bench saved it
  const change = useCallback(
    (path: string, val: unknown) => {
      const cur = onRef.current, s = savedRef.current;
      if (!cur) return;
      const id = cur.asset.id;
      if (path.startsWith("@")) {
        const k = path.slice(1);
        setOn({ ...cur, st: { ...cur.st, [k]: val }, blend: false });
        commit({ ...s, st: { ...s.st, [id]: { ...s.st[id], [k]: val } } });
      } else if (cur.spec) {
        const spec = clone(cur.spec);
        setp(spec, path, val);
        setOn({ ...cur, spec, blend: isSwatchPath(path) });
        commit({ ...s, specs: { ...s.specs, [id]: spec } });
      }
    },
    [commit, setOn],
  );
  const changeSt = (patch: Obj) => {
    const cur = onRef.current, s = savedRef.current;
    if (!cur) return;
    setOn({ ...cur, st: { ...cur.st, ...patch }, blend: false });
    commit({ ...s, st: { ...s.st, [cur.asset.id]: { ...s.st[cur.asset.id], ...patch } } });
  };
  const setNote = (part: string, text: string) => {
    const cur = onRef.current, s = savedRef.current;
    if (!cur) return;
    const mine = { ...s.notes[cur.asset.id] };
    if (text.trim()) mine[part] = text;
    else delete mine[part];
    const notes = { ...s.notes, [cur.asset.id]: mine };
    if (!Object.keys(mine).length) delete notes[cur.asset.id];
    commit({ ...s, notes });
  };
  // back to the street's version; notes stay
  const reset = () => {
    const cur = onRef.current, s = savedRef.current;
    if (!cur || !loaded) return;
    const specs = { ...s.specs }, st = { ...s.st };
    delete specs[cur.asset.id];
    delete st[cur.asset.id];
    commit({ ...s, specs, st });
    open(loaded, cur.asset.id);
    toast("Back to how it's drawn on the street");
  };
  const copy = async () => {
    if (!loaded) return;
    const text = changesText(savedRef.current, loaded.data.ASSETS);
    if (!text) return toast("No changes or notes yet");
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied. Paste it into the chat");
    } catch {
      setCopyText(text);
    }
  };
  const closeCopy = () => {
    setCopyText(null);
    copyButton.current?.focus();
  };

  // Both <-> one view: the panes slide rather than swap. Ease-in-out: the slide rescales both views, the whole stage,
  // and an ease-out did most of that in its first two frames.
  const splitReady = useRef(false), onAsset = on?.asset ?? null;
  useEffect(() => {
    if (!onAsset) return;
    const target = shown === "both" ? 1 : 0;
    if (!splitReady.current || reduceMotion) {
      splitReady.current = true;
      split.jump(target);
      return;
    }
    const a = animate(split, target, { duration: 0.5, ease: "easeInOut" });
    return () => a.stop();
  }, [onAsset, shown, reduceMotion, split]);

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
  const loadedRef = useRef<Loaded | null>(null);
  useLayoutEffect(() => {
    loadedRef.current = loaded;
  });
  // the film's hands: the same functions the UI calls, plus camera and apart moves with or without the spring
  const filmActions = useRef<FilmActions | null>(null);
  useLayoutEffect(() => {
    filmActions.current = {
      open: (id) => loadedRef.current && open(loadedRef.current, id),
      setMode: chooseMode,
      setView: (v, o) => {
        const moves: [typeof az, number | undefined][] = [[az, v.az === undefined ? undefined : shortestTurn(az.get(), v.az)], [el, v.el], [zoom, v.zoom]];
        for (const [mv, to] of moves) {
          if (to === undefined) continue;
          mv.stop();
          if (o?.animate && !still()) animate(mv, to, PRESET);
          else mv.jump(to);
        }
      },
      setApart: (v, o) => {
        if (o?.animate) return setApart(v);
        if (onRef.current?.asset.kind === "furniture") return; // as setApart: street pieces don't come apart
        apartTurn.current.forEach((a) => a.stop());
        apartTurn.current = [];
        apart.stop();
        apartTo.current = v;
        apart.jump(v);
      },
      select,
      change,
    };
  });
  const film = useSyncExternalStore(noSubscribe, filmFromUrl, () => false);

  // page chrome only: System follows the OS; the <head> script set the class before first paint
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  useEffect(() => {
    if (!theme) return;
    const html = document.documentElement;
    const apply = () => html.classList.toggle("dark", isDark(theme, film));
    apply();
    const os = matchMedia("(prefers-color-scheme: dark)");
    os.addEventListener("change", apply);
    return () => os.removeEventListener("change", apply);
  }, [theme, film]);
  // leaving the bench: the rest of the app has no dark mode yet
  useEffect(() => () => document.documentElement.classList.remove("dark"), []);
  const chooseTheme = (t: Theme) => {
    if (t === "system") {
      try {
        localStorage.removeItem(THEME_KEY);
      } catch {}
    } else store(THEME_KEY, t);
    themeListeners.forEach((l) => l());
  };
  useFilm(getState, ready, filmActions, stage);
  useFilmClock(film);

  return (
    <div
      data-film={film ? "" : undefined}
      className="grid h-dvh w-full grid-cols-[232px_minmax(0,1fr)_300px] grid-rows-[56px_minmax(0,1fr)] bg-background text-sm text-foreground max-[900px]:h-auto max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_auto_60vh_auto]">
      <TopBar
        assetName={on?.asset.name ?? null}
        mode={on ? shown : null}
        can3d={!!can3d}
        onMode={chooseMode}
        night={on ? !!on.st.night : null}
        onNight={(night) => changeSt({ night })}
        closed={!!on?.st.closed}
        canClose={on?.asset.kind === "house" || on?.asset.kind === "inside"}
        side={on && on.asset.kind !== "furniture" ? (on.asset.kind === "inside" ? "inside" : "outside") : null}
        onSide={chooseSide}
        onClosed={(closed) => changeSt({ closed, backAt: closed ? "Back 7 am" : undefined })}
        onReset={reset}
        onCopy={copy}
        copyRef={copyButton}
        theme={film ? undefined : theme}
        onTheme={chooseTheme}
      />
      <nav aria-label="Assets and parts" className="flex min-h-0 flex-col border-r bg-background max-[900px]:max-h-[40vh] max-[900px]:border-r-0 max-[900px]:border-b">
        {loaded && on && (
          <AssetList
            assets={loaded.data.ASSETS}
            saved={saved}
            SW={loaded.kit.DK.SW}
            current={on.asset.id}
            onOpen={(id) => open(loaded, id)}
            parts={partsHere(on.asset, on.spec, loaded.kit.DK)}
            shownParts={shownParts}
            sel={sel}
            onSelect={select}
            onHover={setHover}
          />
        )}
      </nav>
      <main aria-label="Model" data-stage className="relative min-h-0 min-w-0 overflow-hidden bg-muted">
        {loaded && on ? (
          <>
          <Stage
            ref={stage}
            kit={loaded.kit}
            asset={on.asset}
            spec={on.spec}
            st={on.st}
            blend={on.blend}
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
            onPick={select}
            onHover={setHover}
            onDrawn={firstFrame.resolve}
            onGlFail={() => setGlOk(false)}
            onParts={setShownParts}
            onToggleApart={toggleApart}
            onToggleIsolate={toggleIsolate}
          />
          <ControlBar
            views={VIEWS[on.asset.kind]}
            view={view}
            onView={goView}
            apart={apart}
            parted={on.asset.kind !== "furniture"}
            onApart={dragApart}
            isolate={isolate}
            onIsolate={toggleIsolate}
          />
          </>
        ) : (
          <p className="m-0 grid h-full place-items-center text-muted-foreground">{failed ? `The house kit didn't load: ${failed}` : "Loading the house kit…"}</p>
        )}
      </main>
      <aside aria-label="Inspector" className="flex min-h-0 flex-col border-l bg-background max-[900px]:border-t max-[900px]:border-l-0">
        {loaded && on && (
          <Inspector
            asset={on.asset}
            spec={on.spec}
            st={on.st}
            sel={sel}
            SW={loaded.kit.DK.SW}
            notes={saved.notes[on.asset.id]}
            onChange={change}
            onNote={setNote}
            onDone={() => select(null)}
          />
        )}
      </aside>
      {film && <style>{FILM_CSS}</style>}
      <Toast shown={toastShown} />
      {copyText !== null && <CopyBox text={copyText} onClose={closeCopy} />}
    </div>
  );
}
