import { buildCurriculum, type Curriculum } from "./content/load";
import { INTRO_SEEN_KEY } from "./help/first-run";
import type { KeyValueStorage } from "./progress/store";

export function memoryStorage(): KeyValueStorage & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
  };
}

/** A curriculum of `count` one-word sentences without audio, ids u01-l01-s01 and on. */
export function fixtureCurriculum(count: number): Curriculum {
  const sentences = Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `u01-l01-s${n}`,
      et: `Tere ${String.fromCharCode(97 + i)}`,
      en: `Hello ${String(i + 1)}`,
      words: [{ text: "Tere", base: "tere", parts: [{ text: "Tere", meaning: "hello" }] }],
      patterns: [],
    };
  });
  return buildCurriculum(undefined, count === 0 ? [] : [{ id: "u01-l01", sentences }]);
}

/** Storage for rendering the whole app past the first-run intro, as on a device that has seen it. */
export function appStorage(): KeyValueStorage & { items: Map<string, string> } {
  const storage = memoryStorage();
  storage.setItem(INTRO_SEEN_KEY, "1");
  return storage;
}
