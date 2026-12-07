import { LADDER_ID, UNIT_ID } from "./content/schema";

export const SCREENS = [
  { id: "today", label: "Today" },
  { id: "patterns", label: "Patterns" },
  { id: "progress", label: "Progress" },
] as const;

/** Settings is reached from Today, not from the bottom navigation. */
export const SETTINGS_SCREEN = { id: "settings", label: "Settings" } as const;

/** Help is reached from Today and Settings, not from the bottom navigation. */
export const HELP_SCREEN = { id: "help", label: "Help" } as const;

/** Grammar at a glance is reached from Patterns and Help; Patterns stays lit in the navigation. */
export const GRAMMAR_SCREEN = { id: "grammar", label: "Grammar at a glance" } as const;

/** A story, read as one text: reached from Today and Progress, `#/story/u06-l17`. */
export const STORY_SCREEN = { id: "story", label: "Story" } as const;

export type ScreenId =
  | (typeof SCREENS)[number]["id"]
  | typeof SETTINGS_SCREEN.id
  | typeof HELP_SCREEN.id
  | typeof GRAMMAR_SCREEN.id
  | typeof STORY_SCREEN.id;

/** The screen a location hash names (`#/patterns/case-where` names Patterns); Today when none. */
export function screenFromHash(hash: string): ScreenId {
  const id = hash.replace(/^#\/?/, "").split("/")[0];
  if (id === STORY_SCREEN.id && storyIdFromHash(hash) === undefined) return "today";
  return (
    [...SCREENS, SETTINGS_SCREEN, HELP_SCREEN, STORY_SCREEN, GRAMMAR_SCREEN].find(
      (s) => s.id === id,
    )?.id ?? "today"
  );
}

/** The story ladder a hash opens (`#/story/u06-l17`), or undefined. */
export function storyIdFromHash(hash: string): string | undefined {
  const [screen, id] = hash.replace(/^#\/?/, "").split("/");
  return screen === STORY_SCREEN.id && id !== undefined && LADDER_ID.test(id) ? id : undefined;
}

export const unitHash = (unit: number) => `#/progress/u${String(unit).padStart(2, "0")}`;

/** The unit a hash opens on Progress (`#/progress/u02`), or undefined for the overview. */
export function progressUnitFromHash(hash: string): number | undefined {
  const [screen, id] = hash.replace(/^#\/?/, "").split("/");
  return screen === "progress" && id !== undefined && UNIT_ID.test(id)
    ? Number(id.slice(1))
    : undefined;
}

/** The pattern a hash opens (`#/patterns/case-where`), or undefined for the list. */
export function patternIdFromHash(hash: string): string | undefined {
  const [screen, id] = hash.replace(/^#\/?/, "").split("/");
  return screen === "patterns" && id ? decodeURIComponent(id) : undefined;
}
