import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { KIT } from "../door/door.mjs";
import { exportWeb } from "./export-web.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const tmp = () => mkdtempSync(join(tmpdir(), "bench-export-"));

describe("exportWeb", () => {
  it("writes kit.js, kit.css and house.glb", async () => {
    const out = tmp();
    const { files } = await exportWeb(out);
    expect(files.sort()).toEqual(["house.glb", "kit.css", "kit.js"]);
    const js = readFileSync(join(out, "kit.js"), "utf8");
    expect(js).toContain("const DK = (");
    expect(js).toContain("const KK3D = (");
    expect(js).not.toMatch(/^export /m);
    // the anatomy kit is MIT: its copyright and permission notice go with the copy, in both files
    const licence = readFileSync(join(KIT, "LICENSE"), "utf8").trim();
    expect(licence).toMatch(/^MIT License/);
    for (const f of ["kit.js", "kit.css"]) {
      const head = readFileSync(join(out, f), "utf8").split("*/")[0];
      expect(head).toContain(licence);
    }
    const door = readFileSync(join(HERE, "..", "door", "door.css"), "utf8");
    const firstSelector = door.match(/^\s*([^\s{/][^{]*)\{/m)[1].trim();
    expect(readFileSync(join(out, "kit.css"), "utf8")).toContain(firstSelector);
    expect(readFileSync(join(out, "house.glb")).equals(readFileSync(join(HERE, "..", "models", "house.glb")))).toBe(true);
  });

  it("is deterministic", async () => {
    const a = tmp();
    const b = tmp();
    await exportWeb(a);
    await exportWeb(b);
    for (const f of readdirSync(a)) expect(readFileSync(join(a, f)).equals(readFileSync(join(b, f)))).toBe(true);
  });
});
