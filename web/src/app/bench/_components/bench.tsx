"use client";

import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { makeAssets, partsHere, VIEWS, type Asset } from "../_lib/bench-data";
import { changesText, KEY, loadSaved, save, type Saved } from "../_lib/changes";
import type { Mode } from "../_lib/film-api";
import { loadKit, type Kit } from "../_lib/kit";
import type { Spec } from "../_lib/kit-types";
import { AssetList } from "./asset-list";
import { CopyBox } from "./copy-box";
import { Inspector } from "./inspector";
import { Stage, type StageHandle } from "./stage";
import { Toast, useToast } from "./toast";
import { TopBar } from "./top-bar";
import { useFilm, type FilmState } from "./use-film";

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const wrap360 = (a: number) => ((a % 360) + 360) % 360;
const UI_EASE = [0.23, 1, 0.32, 1] as const;
const MODE_KEY = KEY + "-mode", OPEN_KEY = KEY + "-open";

interface Loaded { kit: Kit; data: ReturnType<typeof makeAssets> }
/** What's on the bench. Never changed in place: the stage only rebuilds the 3D house when spec or st is a new object. */
interface OnBench { asset: Asset; spec: Spec | null; st: Record<string, unknown> }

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
  const [isolate] = useState(false);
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
      const a = l.data.byId[id] ?? l.data.ASSETS[0], s = savedRef.current;
      // always a copy: the inside asset shares Arjun's spec object
      const spec = a.spec ? (clone(s.specs[a.id] ? merge(a.spec, s.specs[a.id]) : a.spec) as Spec) : null;
      setOn({ asset: a, spec, st: { ...clone(a.st), ...clone(s.st[a.id] ?? {}) } });
      setSel(null);
      setHover(null);
      const v = VIEWS[a.kind][0];
      apart.jump(0);
      az.jump(v[1]);
      el.jump(v[2]);
      zoom.jump(1);
      store(OPEN_KEY, a.id);
    },
    [apart, az, el, zoom, setOn],
  );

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

  // only houses are built in Blender so far, and 3D needs WebGL
  const can3d = glOk && on?.asset.kind === "house";
  const shown: Mode = can3d ? mode : "svg";
  const note = !loaded ? null : !glOk ? "3D needs WebGL" : on && on.asset.kind !== "house" ? "3D: houses only so far" : null;

  const chooseMode = (m: Mode) => {
    setMode(m);
    store(MODE_KEY, m);
  };

  const select = useCallback((p: string | null) => setSel(p), []);

  // a new spec (or st) on every change, saved whole the way the old bench saved it
  const change = useCallback(
    (path: string, val: unknown) => {
      const cur = onRef.current, s = savedRef.current;
      if (!cur) return;
      const id = cur.asset.id;
      if (path.startsWith("@")) {
        const k = path.slice(1);
        setOn({ ...cur, st: { ...cur.st, [k]: val } });
        commit({ ...s, st: { ...s.st, [id]: { ...s.st[id], [k]: val } } });
      } else if (cur.spec) {
        const spec = clone(cur.spec);
        setp(spec, path, val);
        setOn({ ...cur, spec });
        commit({ ...s, specs: { ...s.specs, [id]: spec } });
      }
    },
    [commit, setOn],
  );
  const changeSt = (patch: Obj) => {
    const cur = onRef.current, s = savedRef.current;
    if (!cur) return;
    setOn({ ...cur, st: { ...cur.st, ...patch } });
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

  // Both <-> one view: the panes slide rather than swap
  const splitReady = useRef(false), onAsset = on?.asset ?? null;
  useEffect(() => {
    if (!onAsset) return;
    const target = shown === "both" ? 1 : 0;
    if (!splitReady.current || reduceMotion) {
      splitReady.current = true;
      split.jump(target);
      return;
    }
    const a = animate(split, target, { duration: 0.45, ease: UI_EASE });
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
  useFilm(getState, ready);

  return (
    <div className="grid h-dvh w-full grid-cols-[232px_minmax(0,1fr)_300px] grid-rows-[56px_minmax(0,1fr)] bg-background text-sm text-foreground max-[900px]:h-auto max-[900px]:grid-cols-1 max-[900px]:grid-rows-[auto_auto_60vh_auto]">
      <TopBar
        assetName={on?.asset.name ?? null}
        mode={on ? shown : null}
        can3d={!!can3d}
        onMode={chooseMode}
        night={on ? !!on.st.night : null}
        onNight={(night) => changeSt({ night })}
        closed={!!on?.st.closed}
        canClose={on?.asset.kind === "house"}
        onClosed={(closed) => changeSt({ closed, backAt: closed ? "Back 7 am" : undefined })}
        onReset={reset}
        onCopy={copy}
        copyRef={copyButton}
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
            onPick={select}
            onHover={setHover}
            onDrawn={firstFrame.resolve}
            onGlFail={() => setGlOk(false)}
            onParts={setShownParts}
          />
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
      <Toast shown={toastShown} />
      {copyText !== null && <CopyBox text={copyText} onClose={closeCopy} />}
    </div>
  );
}
