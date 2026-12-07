import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { buildCurriculum, type Curriculum } from "../src/content/load.ts";
import { outlineOf } from "../src/content/outline.ts";
import { LadderFile, SoundsFile } from "../src/content/schema.ts";

const INDEX = "virtual:redel-index";
const UNIT = "virtual:redel-unit/unit-";

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

interface UnitFiles {
  files: string[];
  ladders: unknown[];
  /** The unit's plan, when it has one. */
  plan?: unknown;
}

/** Each unit's ladder files, in order, and its plan; units with no ladder yet are left out. */
function readUnits(contentDir: string): Map<number, UnitFiles> {
  const units = new Map<number, UnitFiles>();
  for (const name of readdirSync(join(contentDir, "units")).sort()) {
    const dir = join(contentDir, "units", name);
    const ladderFiles = readdirSync(dir)
      .filter((f) => /^u\d{2}-l\d{2}\.json$/.test(f))
      .sort()
      .map((f) => join(dir, f));
    if (ladderFiles.length === 0) continue;
    const planFile = join(dir, "unit.json");
    const hasPlan = existsSync(planFile);
    units.set(Number(name.slice(1)), {
      files: hasPlan ? [...ladderFiles, planFile] : ladderFiles,
      ladders: ladderFiles.map(readJson),
      ...(hasPlan ? { plan: readJson(planFile) } : {}),
    });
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

/** The whole course, read and worked out once per build (and again when a file changes). */
function readCourse(contentDir: string): { units: Map<number, UnitFiles>; curriculum: Curriculum } {
  const units = readUnits(contentDir);
  const patternsFile = join(contentDir, "patterns.json");
  const formsFile = join(contentDir, "forms.json");
  const curriculum = buildCurriculum(
    existsSync(patternsFile) ? readJson(patternsFile) : undefined,
    [...units.values()].flatMap((u) => u.ladders),
    [...units.values()].flatMap((u) => (u.plan === undefined ? [] : [u.plan])),
    existsSync(formsFile) ? readJson(formsFile) : undefined,
  );
  return { units, curriculum };
}

/**
 * The content as modules: a small index (order, patterns, titles) and one chunk per unit (its
 * ladders and the words new in each sentence).
 */
export function contentModules(contentDir: string): Plugin {
  let course: ReturnType<typeof readCourse> | undefined;
  return {
    name: "redel-content",
    buildStart() {
      course = undefined;
    },
    watchChange() {
      course = undefined;
    },
    resolveId(id) {
      return id === INDEX || id.startsWith(UNIT) ? `\0${id}` : undefined;
    },
    load(id) {
      if (!id.startsWith("\0virtual:redel-")) return undefined;
      course ??= readCourse(contentDir);
      const { units, curriculum } = course;
      // Marks depend on the whole course, so every module watches every content file.
      const patternsFile = join(contentDir, "patterns.json");
      if (existsSync(patternsFile)) this.addWatchFile(patternsFile);
      const formsFile = join(contentDir, "forms.json");
      if (existsSync(formsFile)) this.addWatchFile(formsFile);
      for (const unit of units.values()) for (const f of unit.files) this.addWatchFile(f);
      if (id === `\0${INDEX}`) {
        const patterns = existsSync(patternsFile) ? readJson(patternsFile) : undefined;
        const sentences = curriculum.order.map((s) => [s.id, s.stopsAtListen ? 1 : 0]);
        const outline = outlineOf([...units.values()].flatMap((u) => u.plan ?? []));
        const loaders = [...units.keys()]
          .map((n) => `${String(n)}: () => import("${UNIT}${String(n)}")`)
          .join(",\n");
        return [
          `export const patterns = ${patterns === undefined ? "undefined" : JSON.stringify(patterns)};`,
          `export const sentences = ${JSON.stringify(sentences)};`,
          `export const outline = ${JSON.stringify(outline)};`,
          `export const loaders = {${loaders}};`,
        ].join("\n");
      }
      const unit = units.get(Number(id.slice(`\0${UNIT}`.length)));
      if (!unit) throw new Error(`no such unit: ${id}`);
      const sentences = unit.ladders.flatMap((ladder) => LadderFile.parse(ladder).sentences);
      const marks = Object.fromEntries(
        sentences.flatMap((s) => {
          const words = curriculum.marks.get(s.id);
          return words ? [[s.id, words]] : [];
        }),
      );
      // Only the forms of this unit's words (a word's own, `koor koorega`, and its base's), so
      // a chunk carries no other unit's.
      const forms = Object.fromEntries(
        sentences.flatMap((s) =>
          s.words.flatMap((w) =>
            [w.base, `${w.base} ${w.text.toLowerCase()}`].flatMap((key) => {
              const found = curriculum.forms.get(key);
              return found ? [[key, found]] : [];
            }),
          ),
        ),
      );
      return `export default ${JSON.stringify({ ladders: unit.ladders, marks, forms })};`;
    },
  };
}
