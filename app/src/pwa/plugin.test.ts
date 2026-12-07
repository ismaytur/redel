// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { audioNames, contentModules } from "../../plugins/content";
import { Outline } from "../content/outline";
import { UnitChunk } from "../content/source";
import { serviceWorker } from "../../plugins/serviceWorker";

const root = mkdtempSync(join(tmpdir(), "redel-sw-"));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const entry = fileURLToPath(new URL("./sw.ts", import.meta.url));

describe("the build's service worker", () => {
  it("is made only by a build, so dev and tests have none", () => {
    expect(serviceWorker(entry, () => []).apply).toBe("build");
  });

  it("lists the build's and public files, and every sentence's audio, in its manifest", async () => {
    for (const file of ["dist/index.html", "dist/assets/a.js", "dist/audio/x.mp3", "dist/i.png"]) {
      mkdirSync(join(root, file, ".."), { recursive: true });
      writeFileSync(join(root, file), file);
    }
    mkdirSync(join(root, "public"));
    writeFileSync(join(root, "public/i.png"), "");
    const plugin = serviceWorker(entry, () => ["spoken.mp3"]);
    const hook = (name: "configResolved" | "writeBundle" | "closeBundle") =>
      plugin[name] as (...args: unknown[]) => unknown;
    hook("configResolved")({
      base: "/",
      root,
      build: { outDir: "dist" },
      publicDir: join(root, "public"),
    });
    hook("writeBundle")({}, { "index.html": {}, "assets/a.js": {} });
    await hook("closeBundle")();
    const worker = readFileSync(join(root, "dist/sw.js"), "utf8");
    for (const path of ["/assets/a.js", "/i.png"]) expect(worker).toContain(path);
    expect(worker).toContain("spoken.mp3");
    expect(worker).not.toContain("x.mp3");
  });
});

describe("the audio to download", () => {
  it("is every sentence's file, read from the content at build time", () => {
    const content = fileURLToPath(new URL("../../../content", import.meta.url));
    const names = audioNames(content);
    expect(names.length).toBeGreaterThan(1000);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names.slice(0, 20))
      expect(existsSync(join(content, "audio", name))).toBe(true);
  });
});

describe("the content modules", () => {
  const content = fileURLToPath(new URL("../../../content", import.meta.url));
  const load = (id: string): string => {
    const plugin = contentModules(content);
    const call = (hook: unknown, ...args: unknown[]) =>
      String(
        (hook as (this: unknown, ...a: unknown[]) => unknown).call(
          { addWatchFile: () => undefined },
          ...args,
        ),
      );
    return call(plugin.load, call(plugin.resolveId, id));
  };
  const exported = (code: string, name: string): unknown => {
    const line = code.split("\n").find((l) => l.startsWith(`export const ${name} = `)) ?? "";
    return JSON.parse(line.slice(`export const ${name} = `.length, -1));
  };

  it("puts every unit's and ladder's title and kind in the index", () => {
    const outline = Outline.parse(exported(load("virtual:redel-index"), "outline"));
    expect(outline).toHaveLength(12);
    expect(outline[5]?.title).toBe("Toit");
    expect(outline[5]?.ladders.at(-1)).toEqual({
      id: "u06-l17",
      title: "Teeme pikniku!",
      kind: "story",
    });
  });

  it("gives each unit's chunk the words new in its sentences, worked out over the whole course", () => {
    const code = load("virtual:redel-unit/unit-1");
    const chunk = UnitChunk.parse(JSON.parse(code.slice("export default ".length, -1)));
    const sentence = chunk.ladders
      .flatMap((l) => l.sentences)
      .find((s) => s.notes?.some((n) => n.pattern === "case-where"));
    const marked = (chunk.marks[sentence?.id ?? ""] ?? []).map((i) => sentence?.words[i]?.text);
    expect(marked).toContain("Tallinnas");
    // A later unit's chunk knows what the earlier units taught: "ma" is not new there.
    const later = UnitChunk.parse(
      JSON.parse(load("virtual:redel-unit/unit-6").slice("export default ".length, -1)),
    );
    const first = later.ladders[0]?.sentences[0];
    const newThere = (later.marks[first?.id ?? ""] ?? []).map((i) => first?.words[i]?.text);
    expect(newThere).not.toContain("Ma");
  });

  it("gives each unit's chunk the key forms of its own bases only", () => {
    const chunk = (unit: number) =>
      UnitChunk.parse(
        JSON.parse(
          load(`virtual:redel-unit/unit-${String(unit)}`).slice("export default ".length, -1),
        ),
      );
    const first = chunk(1);
    expect(first.forms.keel).toEqual(["keel", "keele", "keelt"]);
    expect(first.forms.elama).toEqual(["elama", "elada", "elan"]);
    const bases = new Set(
      first.ladders.flatMap((l) => l.sentences.flatMap((s) => s.words.map((w) => w.base))),
    );
    expect(Object.keys(first.forms).every((key) => bases.has(key.split(" ")[0] ?? ""))).toBe(true);
  });

  it("carries a word's own key forms with its unit", () => {
    const food = UnitChunk.parse(
      JSON.parse(load("virtual:redel-unit/unit-6").slice("export default ".length, -1)),
    );
    expect(food.forms["koor koorega"]).toEqual(["koor", "koore", "koort"]);
  });

  it("marks the word carrying a pattern even where its ending is common later on", () => {
    const markedIn = (unit: number, id: string) => {
      const code = load(`virtual:redel-unit/unit-${String(unit)}`);
      const chunk = UnitChunk.parse(JSON.parse(code.slice("export default ".length, -1)));
      const sentence = chunk.ladders.flatMap((l) => l.sentences).find((s) => s.id === id);
      return (chunk.marks[id] ?? []).map((i) => sentence?.words[i]?.text);
    };
    expect(markedIn(1, "u01-l02-s02")).toContain("ema"); // the genitive
    expect(markedIn(4, "u04-l04-s20")).toEqual(expect.arrayContaining(["spordist", "muuseumist"]));
    expect(markedIn(7, "u07-l07-s02")).toContain("haigeks"); // -ks, become
  });
});
