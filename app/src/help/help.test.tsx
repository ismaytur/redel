import { cleanup, fireEvent, render, screen, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { installOffer, type Device } from "../pwa/offers";
import { appStorage, fixtureCurriculum, memoryStorage } from "../testing";
import { HELP_SECTIONS, helpTopicFromHash } from "./HelpScreen";
import { newSentences } from "./Intro";
import { INTRO_SEEN_KEY, dayMinutes, introSteps } from "./first-run";

const desktop: Device = { userAgent: "Mozilla/5.0 (X11)", maxTouchPoints: 0, standalone: false };
const iphone: Device = { userAgent: "Mozilla/5.0 (iPhone)", maxTouchPoints: 5, standalone: false };
const ipad: Device = { userAgent: "Mozilla/5.0 (Macintosh)", maxTouchPoints: 5, standalone: false };

function open(storage = memoryStorage(), device: Device = desktop) {
  render(
    <App
      storage={storage}
      content={fixtureCurriculum(3)}
      install={installOffer(new EventTarget(), device)}
    />,
  );
  return storage;
}

/** Records the id of each element scrolled into view (jsdom has no scrolling of its own). */
function spyOnScroll(): string[] {
  const ids: string[] = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    ids.push(this.id);
  };
  return ids;
}

const intro = () => screen.queryByRole("region", { name: "Introduction" });
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

beforeEach(() => {
  location.hash = "";
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("the first-run intro", () => {
  it("opens on a device's first visit, with no bottom navigation", () => {
    open();
    expect(intro()).toBeTruthy();
    expect(heading()).toBe("Estonian from zero to B1, a sentence at a time");
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });

  it("goes through ladder, parts, day and modes, then opens Today", () => {
    open();
    const titles = [heading()];
    for (let i = 0; i < 3; i++) {
      click("Next");
      titles.push(heading());
    }
    expect(titles).toEqual([
      "Estonian from zero to B1, a sentence at a time",
      "Tap any word to see its parts",
      "Your day: one button",
      "Read, then Listen, then Recall",
    ]);
    click("Back");
    expect(heading()).toBe("Your day: one button");
    click("Next");
    click("Start learning");
    expect(intro()).toBeNull();
    expect(heading()).toBe("Today");
  });

  it("is shown once: finished, it does not open again", () => {
    const storage = open();
    for (let i = 0; i < 3; i++) click("Next");
    click("Start learning");
    cleanup();
    open(storage);
    expect(intro()).toBeNull();
    expect(heading()).toBe("Today");
  });

  it("can be skipped from any screen, and skipping counts as seen", () => {
    const storage = open();
    click("Next");
    click("Skip");
    expect(heading()).toBe("Today");
    expect(storage.getItem(INTRO_SEEN_KEY)).not.toBeNull();
    cleanup();
    open(storage);
    expect(intro()).toBeNull();
  });

  it("is not shown on a device that has seen it", () => {
    open(appStorage());
    expect(intro()).toBeNull();
  });

  it("moves with the arrow keys and skips with Escape on a desk", () => {
    open();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(heading()).toBe("Tap any word to see its parts");
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(heading()).toBe("Estonian from zero to B1, a sentence at a time");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(heading()).toBe("Today");
  });

  it("draws the ladder and the three modes as pictures", () => {
    open();
    expect(screen.getByRole("img", { name: /A ladder of four sentences/ })).toBeTruthy();
    for (let i = 0; i < 3; i++) click("Next");
    expect(screen.getByRole("img", { name: /Read, then Listen, then Recall/ })).toBeTruthy();
  });

  it("says the day's new sentences and minutes from the learner's setting", () => {
    open();
    click("Next");
    click("Next");
    expect(intro()?.textContent).toContain("then 10 new ones. At first that takes about 5 minutes");
    expect(intro()?.textContent).toContain("Help explains how sentences come back");
  });

  it("says the day's new sentences in correct English for 0, 1 and more", () => {
    expect(newSentences(0)).toBe("no new ones");
    expect(newSentences(1)).toBe("1 new one");
    expect(newSentences(15)).toBe("15 new ones");
  });

  it("estimates a first day as Today does, one minute at least", () => {
    expect(dayMinutes(10)).toBe(5);
    expect(dayMinutes(15)).toBe(8);
    expect(dayMinutes(0)).toBe(1);
  });
});

describe("the Home Screen step", () => {
  it("comes first on an iPhone browser outside the home-screen app, with Not now", () => {
    open(memoryStorage(), iphone);
    expect(heading()).toBe("Add Redel to your Home Screen first");
    expect(intro()?.textContent).toContain("Add to Home Screen");
    expect(intro()?.textContent).toContain("1 of 5");
    click("Not now");
    expect(heading()).toBe("Estonian from zero to B1, a sentence at a time");
  });

  it("comes first on an iPad, which says it is a Mac", () => {
    open(memoryStorage(), ipad);
    expect(heading()).toBe("Add Redel to your Home Screen first");
  });

  it("is left out in the home-screen app", () => {
    open(memoryStorage(), { ...iphone, standalone: true });
    expect(heading()).toBe("Estonian from zero to B1, a sentence at a time");
    expect(intro()?.textContent).toContain("1 of 4");
  });

  it("is left out off iOS", () => {
    open(memoryStorage(), desktop);
    expect(screen.queryByText("Add Redel to your Home Screen first")).toBeNull();
  });

  it("is the first step only when asked for", () => {
    expect(introSteps(true)).toEqual(["install", "ladder", "parts", "day", "modes"]);
    expect(introSteps(false)).toEqual(["ladder", "parts", "day", "modes"]);
  });
});

describe("Help", () => {
  it("opens from the Today header", () => {
    open(appStorage());
    expect(screen.getByRole("link", { name: "Help" }).getAttribute("href")).toBe("#/help");
    location.hash = "#/help";
    cleanup();
    open(appStorage());
    expect(heading()).toBe("Help");
  });

  it("opens from Settings", () => {
    location.hash = "#/settings";
    open(appStorage());
    expect(screen.getByRole("link", { name: /Help/ }).getAttribute("href")).toBe("#/help");
  });

  it("keeps Learn as the current tab, like Settings", () => {
    location.hash = "#/help";
    open(appStorage());
    expect(screen.getByRole("link", { name: "Learn" }).getAttribute("aria-current")).toBe("page");
  });

  it("covers the method, grades, keys, backup, offline, flags and exam practice", () => {
    location.hash = "#/help";
    open(appStorage());
    const topics = within(screen.getByRole("navigation", { name: "Help topics" }))
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(topics).toEqual([
      "The method",
      "Sounds of Estonian",
      "What the grades mean",
      "How sentences come back",
      "Keyboard shortcuts",
      "Backup and moving devices",
      "Offline",
      "Flagging a sentence",
      "Exam practice",
    ]);
    for (const section of HELP_SECTIONS)
      expect(screen.getByRole("region", { name: section.title })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Exam practice" }).textContent).toContain("Harno");
    expect(screen.getByRole("region", { name: "Exam practice" }).textContent).toContain("Claude");
  });

  it("explains how sentences come back, reachable from the contents and its address", () => {
    const scrolled = spyOnScroll();
    location.hash = "#/help/schedule";
    open(appStorage());
    expect(scrolled).toEqual(["help-schedule"]);
    expect(screen.getByRole("link", { name: "How sentences come back" }).getAttribute("href")).toBe(
      "#/help/schedule",
    );
    const text = screen.getByRole("region", { name: "How sentences come back" }).textContent;
    expect(text).toContain("1, 3, 7, 16, 35, 75, 150 days");
    expect(text).toContain("never stops coming");
    expect(text).toMatch(/Listen \(about day 4\).*Recall \(about day\s+27\)/);
  });

  it("names the Learn tab, and tells of Undo, its keys and Continue", () => {
    location.hash = "#/help";
    open(appStorage());
    const page = document.querySelector(".help")?.textContent ?? "";
    expect(page).not.toMatch(/\bToday\b/);
    expect(screen.getByRole("region", { name: "What the grades mean" }).textContent).toMatch(
      /Undo.*Continue/,
    );
    expect(screen.getByRole("region", { name: "Keyboard shortcuts" }).textContent).toContain(
      "Undo the last grade",
    );
  });

  it("opens the intro again, and closing it returns to Help", () => {
    location.hash = "#/help";
    const storage = open(appStorage());
    click("Show the intro again");
    expect(intro()).toBeTruthy();
    click("Skip");
    expect(heading()).toBe("Help");
    expect(storage.getItem(INTRO_SEEN_KEY)).not.toBeNull();
  });

  it("opens at the section its hash names", () => {
    const scrolled = spyOnScroll();
    location.hash = "#/help/keys";
    open(appStorage());
    expect(scrolled).toEqual(["help-keys"]);
  });

  it("scrolls to a topic each time its link is tapped, even when the hash already names it", () => {
    const scrolled = spyOnScroll();
    location.hash = "#/help/keys";
    open(appStorage());
    scrolled.length = 0;
    const link = screen.getByRole("link", { name: "Keyboard shortcuts" });
    fireEvent.click(link);
    fireEvent.click(link);
    expect(scrolled).toEqual(["help-keys", "help-keys"]);
  });

  it("names a section by its hash, so a link can open Help at it", () => {
    expect(helpTopicFromHash("#/help/keys")).toBe("keys");
    expect(helpTopicFromHash("#/help")).toBeUndefined();
    expect(helpTopicFromHash("#/patterns/keys")).toBeUndefined();
  });
});
