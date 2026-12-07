import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { buildCurriculum } from "../src/content/load.ts";
import { LadderFile, SoundsFile } from "../src/content/schema.ts";

const INDEX = "virtual:redel-index";
const UNIT = "virtual:redel-unit/unit-";

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** Each unit's ladder files, in order; units with no ladder yet are left out. */
function readUnits(contentDir: string): Map<number, { files: string[]; ladders: unknown[] }> {
  const units = new Map<number, { files: string[]; ladders: unknown[] }>();
  for (const name of readdirSync(join(contentDir, "units")).sort()) {
    const dir = join(contentDir, "units", name);
    const files = readdirSync(dir)
      .filter((f) => /^u\d{2}-l\d{2}\.json$/.test(f))
      .sort()
      .map((f) => join(dir, f));
    if (files.length > 0) units.set(Number(name.slice(1)), { files, ladders: files.map(readJson) });
  }
  return units;
}

/** The audio file of every sentence and Sounds word, each once: what the app downloads for offline use. */
export function audioNames(contentDir: string): string[] {
  const names = new Set<string>();
  for (const unit of readUnits(contentDir).values())
    for (const ladder of unit.ladders)
      for (const sentence of LadderFile.parse(ladder).sentences)
        if (sentence.audio !== undefined) names.add(sentence.audio);
  const soundsFile = join(contentDir, "sounds.json");
  if (existsSync(soundsFile))
    for (const group of SoundsFile.parse(readJson(soundsFile)).groups)
      for (const pair of group.pairs)
        for (const item of pair.items) if (item.audio !== undefined) names.add(item.audio);
  return [...names].sort();
}

/** The content as modules: a small index (order, patterns) and one chunk per unit. */
export function contentModules(contentDir: string): Plugin {
  return {
    name: "redel-content",
    resolveId(id) {
      return id === INDEX || id.startsWith(UNIT) ? `\0${id}` : undefined;
    },
    load(id) {
      if (!id.startsWith("\0virtual:redel-")) return undefined;
      const units = readUnits(contentDir);
      if (id === `\0${INDEX}`) {
        const patternsFile = join(contentDir, "patterns.json");
        const patterns = existsSync(patternsFile) ? readJson(patternsFile) : undefined;
        if (patterns !== undefined) this.addWatchFile(patternsFile);
        for (const unit of units.values()) for (const f of unit.files) this.addWatchFile(f);
        const { order } = buildCurriculum(
          patterns,
          [...units.values()].flatMap((u) => u.ladders),
        );
        const sentences = order.map((s) => [s.id, s.recognitionOnly ? 1 : 0]);
        const loaders = [...units.keys()]
          .map((n) => `${String(n)}: () => import("${UNIT}${String(n)}")`)
          .join(",\n");
        return [
          `export const patterns = ${patterns === undefined ? "undefined" : JSON.stringify(patterns)};`,
          `export const sentences = ${JSON.stringify(sentences)};`,
          `export const loaders = {${loaders}};`,
        ].join("\n");
      }
      const unit = units.get(Number(id.slice(`\0${UNIT}`.length)));
      if (!unit) throw new Error(`no such unit: ${id}`);
      for (const f of unit.files) this.addWatchFile(f);
      return `export default ${JSON.stringify(unit.ladders)};`;
    },
  };
}
