import type { DoorKit, KK3DModule } from "./kit-types";

export interface Kit {
  DK: DoorKit;
  /** null when this browser has no WebGL or the 3D house failed to load: the bench then shows only the drawing. */
  KK3D: KK3DModule | null;
}

declare global {
  interface Window {
    __benchKit?: Promise<Kit>;
    __benchKitGlobals?: { DK: DoorKit; KK3D: KK3DModule };
  }
}

/**
 * Load the plain-JS house kit once per page: /bench/kit.css, /bench/kit.js (the DK and KK3D globals), then the
 * Blender house for KK3D. The promise lives on window so a hot reload of this module never runs kit.js twice
 * (its top-level consts would throw on redeclaration).
 */
export function loadKit(): Promise<Kit> {
  window.__benchKit ??= load();
  return window.__benchKit;
}

async function load(): Promise<Kit> {
  await Promise.all([addCss("/bench/kit.css"), addScript("/bench/kit.js")]);
  // kit.js declares DK and KK3D with top-level `const`: global bindings, but not properties of window.
  // A one-line classic script can see them and hands them over.
  const bridge = document.createElement("script");
  bridge.textContent = "window.__benchKitGlobals = { DK: DK, KK3D: KK3D };";
  document.head.append(bridge);
  const g = window.__benchKitGlobals;
  if (!g) throw new Error("kit.js loaded without DK and KK3D");
  if (!hasWebGL()) return { DK: g.DK, KK3D: null };
  try {
    const [THREE, { GLTFLoader }, glb] = await Promise.all([
      import("three"),
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      fetch("/bench/house.glb").then((r) => {
        if (!r.ok) throw new Error(`house.glb: ${r.status}`);
        return r.arrayBuffer();
      }),
    ]);
    await g.KK3D.init(THREE, GLTFLoader, glb, g.DK.SW);
    return { DK: g.DK, KK3D: g.KK3D };
  } catch (e) {
    console.warn("The 3D house didn't load; showing the drawing only.", e);
    return { DK: g.DK, KK3D: null };
  }
}

function hasWebGL(): boolean {
  const c = document.createElement("canvas");
  const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
  gl?.getExtension("WEBGL_lose_context")?.loseContext(); // only a probe: give the context back
  return !!gl;
}

function addCss(href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.onload = () => resolve();
    l.onerror = () => reject(new Error(`couldn't load ${href}`));
    document.head.append(l);
  });
}

function addScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`couldn't load ${src}`));
    document.head.append(s);
  });
}
