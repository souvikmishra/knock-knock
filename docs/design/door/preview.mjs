// Preview the door figure closed and open, in both kit themes: node docs/design/door/preview.mjs [--light]
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, P, WIDTH, HEIGHT, APERTURE, staticLayers, leafSvg, spillSvg, LEAF_OPTS } from "./door.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const light = process.argv.includes("--light");
const L = staticLayers();
const figure = (theta, knock = 0) => {
  const o = { ...LEAF_OPTS, theta, knock };
  return k.figureSvg({
    width: WIDTH,
    height: HEIGHT,
    label: "A front door on a porch",
    body: [
      `<defs><clipPath id="kk-aperture"><path d="${APERTURE}"/></clipPath></defs>`,
      L.back,
      L.inside,
      `<g class="kk-leafgroup">${leafSvg(k, P, o)}</g>`,
      L.mid,
      L.front,
      spillSvg(k, P, o),
      L.porch,
    ],
  });
};
const css = `.iso-plate{display:inline-block;width:320px;margin:8px}.kk-ring-face{fill:var(--anatomy-face)}.kk-ring-back{fill:var(--anatomy-shade-0)}
.kk-spill{fill:#ffb54733}.kk-glow{fill:#ffb547;opacity:var(--open,0)}.kk-shine{fill:var(--anatomy-top)}`;
const body = `<style>${css}</style><div style="display:flex;flex-wrap:wrap">${[0, 0.5, 1.4]
  .map((t, i) => `<div class="iso-plate" style="--open:${t / 1.4}">${figure(t, i === 0 ? 0.5 : 0)}</div>`)
  .join("")}</div>`;
mkdirSync(join(HERE, "out"), { recursive: true });
const file = join(HERE, "out", light ? "preview-light.html" : "preview.html");
writeFileSync(file, k.pageHtml({ title: "Door preview", theme: light ? "light" : "dark", body, width: 1100 }));
console.log("wrote", file);
