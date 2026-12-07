import { cleanup, render, screen, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { INTRO_SEEN_KEY } from "./help/first-run";
import { SCREENS, screenFromHash, storyIdFromHash } from "./screens";

beforeEach(() => {
  localStorage.setItem(INTRO_SEEN_KEY, "1");
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("app shell", () => {
  it("bottom navigation offers only Learn, Patterns and Progress, in that order (no Exam tab)", () => {
    render(<App />);
    const links = within(screen.getByRole("navigation"))
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(links).toEqual(["Learn", "Patterns", "Progress"]);
  });

  it("every navigation link opens a screen that shows its own heading; Learn's says Today", () => {
    for (const s of SCREENS) {
      location.hash = `#/${s.id}`;
      render(<App />);
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        s.id === "today" ? "Today" : s.label,
      );
      cleanup();
    }
  });

  it("opens on Learn, headed Today, and marks it as the current tab", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Today");
    expect(screen.getByRole("link", { name: "Learn" }).getAttribute("aria-current")).toBe("page");
  });

  it("every navigation tab names a screen the hash can open", () => {
    for (const s of SCREENS) expect(screenFromHash(`#/${s.id}`)).toBe(s.id);
  });

  it("a hash below a screen, like a pattern's page, opens that screen", () => {
    expect(screenFromHash("#/patterns/case-where")).toBe("patterns");
  });

  it("an unknown hash opens Today", () => {
    expect(screenFromHash("#/nowhere")).toBe("today");
  });

  it("a story opens from its ladder's hash, and a story hash without a ladder opens Today", () => {
    expect(screenFromHash("#/story/u06-l17")).toBe("story");
    expect(storyIdFromHash("#/story/u06-l17")).toBe("u06-l17");
    expect(screenFromHash("#/story")).toBe("today");
    expect(screenFromHash("#/story/nope")).toBe("today");
    expect(storyIdFromHash("#/patterns/u06-l17")).toBeUndefined();
  });
});

describe("settings", () => {
  it("is reached from Today, not from the bottom navigation, and opens from its hash", () => {
    expect(screenFromHash("#/settings")).toBe("settings");
    expect(SCREENS.map((s) => s.id)).not.toContain("settings");
  });
});
