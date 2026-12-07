import { patternIdFromHash, progressUnitFromHash, screenFromHash } from "./screens";

/** Where a Back link goes, and the name of that place. */
export interface Back {
  href: string;
  label: string;
}

/** The hash that resumes the session on its card, rather than showing Learn's Continue. */
export const CARD_HASH = "#/today/card";

/** The most places remembered for Back. */
const TRAIL_LENGTH = 30;

const normal = (hash: string) => (hash === "" || hash === "#" || hash === "#/" ? "#/today" : hash);

/** The page a hash shows: Help's topics are one page, so moving between them is not a step. */
function pageOf(hash: string): string {
  const h = normal(hash);
  if (screenFromHash(h) === "help") return h === "#/help/sounds" ? "help/sounds" : "help";
  return h;
}

/** The name of the place a hash opens, as a Back link says it. */
export function placeName(hash: string): string {
  const h = normal(hash);
  if (h === CARD_HASH) return "Card";
  switch (screenFromHash(h)) {
    case "today":
      return "Learn";
    case "patterns":
      return patternIdFromHash(h) === undefined ? "Patterns" : "Pattern";
    case "grammar":
      return "Grammar at a glance";
    case "progress": {
      const unit = progressUnitFromHash(h);
      return unit === undefined ? "Progress" : `Unit ${String(unit)}`;
    }
    case "story":
      return "Story";
    case "settings":
      return "Settings";
    case "help":
      return pageOf(h) === "help/sounds" ? "Sounds" : "Help";
  }
}

/** Where Back goes from a screen opened directly, with nothing before it. */
export function fallbackFor(hash: string): string {
  const h = normal(hash);
  switch (screenFromHash(h)) {
    case "patterns":
    case "grammar":
      return "#/patterns";
    case "progress":
      return "#/progress";
    case "help":
      return pageOf(h) === "help/sounds" ? "#/help" : "#/today";
    default:
      return "#/today";
  }
}

/**
 * The places visited, the current one last, after moving to `hash`. Going to the place before is a
 * step back. A session left mid-card is remembered as its card, so Back resumes it.
 */
export function nextTrail(trail: readonly string[], hash: string, inSession: boolean): string[] {
  const to = normal(hash);
  const before = trail.slice(0, -1);
  const top = trail.at(-1);
  if (top !== undefined && pageOf(top) === pageOf(to)) return [...before, to];
  if (before.at(-1) === to) return before;
  const left = top !== undefined && inSession && screenFromHash(top) === "today" ? CARD_HASH : top;
  return [...before, ...(left === undefined ? [] : [left]), to].slice(-TRAIL_LENGTH);
}

/** Where Back goes from the last place on the trail: the one before it, else its fallback. */
export function backFor(trail: readonly string[]): Back {
  const current = trail.at(-1) ?? "#/today";
  const href = trail.at(-2) ?? fallbackFor(current);
  return { href, label: placeName(href) };
}
