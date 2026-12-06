export const SCREENS = [
  { id: "today", label: "Today" },
  { id: "patterns", label: "Patterns" },
  { id: "exam", label: "Exam" },
  { id: "progress", label: "Progress" },
] as const;

export type ScreenId = (typeof SCREENS)[number]["id"];

/** The screen a location hash names; Today when it names none. */
export function screenFromHash(hash: string): ScreenId {
  const id = hash.replace(/^#\/?/, "");
  return SCREENS.find((s) => s.id === id)?.id ?? "today";
}
