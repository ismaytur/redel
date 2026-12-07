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

export type ScreenId =
  | (typeof SCREENS)[number]["id"]
  | typeof SETTINGS_SCREEN.id
  | typeof HELP_SCREEN.id
  | typeof GRAMMAR_SCREEN.id;

/** The screen a location hash names (`#/patterns/case-where` names Patterns); Today when none. */
export function screenFromHash(hash: string): ScreenId {
  const id = hash.replace(/^#\/?/, "").split("/")[0];
  return (
    [...SCREENS, SETTINGS_SCREEN, HELP_SCREEN, GRAMMAR_SCREEN].find((s) => s.id === id)?.id ??
    "today"
  );
}

/** The pattern a hash opens (`#/patterns/case-where`), or undefined for the list. */
export function patternIdFromHash(hash: string): string | undefined {
  const [screen, id] = hash.replace(/^#\/?/, "").split("/");
  return screen === "patterns" && id ? decodeURIComponent(id) : undefined;
}
