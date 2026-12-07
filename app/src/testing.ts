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

/**
 * A curriculum of `count` one-word sentences without audio, ids u01-l01-s01 and on (or unit
 * `unit`), 50 to a ladder.
 */
export function fixtureCurriculum(count: number, unit = 1): Curriculum {
  const two = (n: number) => String(n).padStart(2, "0");
  const ladders = new Map<string, { id: string; sentences: unknown[] }>();
  for (let i = 0; i < count; i++) {
    const id = `u${two(unit)}-l${two(Math.floor(i / 50) + 1)}`;
    const ladder = ladders.get(id) ?? { id, sentences: [] };
    ladder.sentences.push({
      id: `${id}-s${two((i % 50) + 1)}`,
      et: `Tere ${String.fromCharCode(97 + (i % 26))}`,
      en: `Hello ${String(i + 1)}`,
      words: [{ text: "Tere", base: "tere", parts: [{ text: "Tere", meaning: "hello" }] }],
      patterns: [],
    });
    ladders.set(id, ladder);
  }
  return buildCurriculum(undefined, [...ladders.values()]);
}

/** Storage for rendering the whole app past the first-run intro, as on a device that has seen it. */
export function appStorage(): KeyValueStorage & { items: Map<string, string> } {
  const storage = memoryStorage();
  storage.setItem(INTRO_SEEN_KEY, "1");
  return storage;
}

const word = (text: string, base: string, meaning: string, name?: true) => ({
  text,
  base,
  parts: [{ text, meaning }],
  ...(name ? { name } : {}),
});

/**
 * Unit 1 "Tere" with a step ladder, "Tervitused" (three greetings), and a
 * story ladder, "Hommik", whose sentences have sound (`u01-l02-s0N.mp3`).
 */
export function ladderCurriculum(): Curriculum {
  const unit = {
    id: "u01",
    title: "Tere",
    english: "hello",
    wordTarget: 10,
    length: { min: 1, max: 7 },
    phrases: [],
    anchors: [],
    ladders: [
      { id: "u01-l01", title: "Tervitused", kind: "step", sentences: 3 },
      { id: "u01-l02", title: "Hommik", kind: "story", sentences: 3 },
    ],
  };
  const steps = {
    id: "u01-l01",
    sentences: [
      {
        id: "u01-l01-s01",
        et: "Tere, Mari!",
        en: "Hello, Mari!",
        words: [word("Tere", "tere", "hello"), word("Mari", "Mari", "Mari", true)],
        patterns: [],
      },
      {
        id: "u01-l01-s02",
        et: "Tere, Jüri!",
        en: "Hello, Jüri!",
        words: [word("Tere", "tere", "hello"), word("Jüri", "Jüri", "Jüri", true)],
        patterns: [],
      },
      {
        id: "u01-l01-s03",
        et: "Tere hommikust!",
        en: "Good morning!",
        words: [word("Tere", "tere", "hello"), word("hommikust", "hommik", "morning")],
        patterns: [],
      },
    ],
  };
  const told = (n: number, et: string, en: string, words: ReturnType<typeof word>[]) => ({
    id: `u01-l02-s0${String(n)}`,
    et,
    en,
    words: [word("Mari", "Mari", "Mari", true), ...words],
    patterns: [],
    audio: `u01-l02-s0${String(n)}.mp3`,
  });
  const story = {
    id: "u01-l02",
    sentences: [
      told(1, "Mari ärkab.", "Mari wakes up.", [word("ärkab", "ärkama", "wakes")]),
      told(2, "Mari joob kohvi.", "Mari drinks coffee.", [
        word("joob", "jooma", "drinks"),
        word("kohvi", "kohv", "coffee"),
      ]),
      told(3, "Mari läheb.", "Mari goes.", [word("läheb", "minema", "goes")]),
    ],
  };
  return buildCurriculum(undefined, [steps, story], [unit]);
}
