import { act, cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { App } from "../App";
import { CARD_HASH } from "../back";
import { buildCurriculum } from "../content/load";
import { emptyProgress } from "../progress/schema";
import { loadProgress, saveProgress } from "../progress/store";
import { LISTEN_FROM_BOX } from "../srs/rules";
import { appStorage } from "../testing";
import { UNDO_SECONDS } from "./TodayScreen";

/** Three sentences with sound, each with a note on the pattern "To be". */
const curriculum = buildCurriculum(
  {
    patterns: [
      { id: "olema", title: "To be", explanation: "`olen, oled`.", kind: "P", ladder: "u01-l01" },
    ],
  },
  [
    {
      id: "u01-l01",
      sentences: ["Ma olen kodus.", "Sa oled kodus.", "Ta on kodus."].map((et, i) => ({
        id: `u01-l01-s0${String(i + 1)}`,
        et,
        en: "At home.",
        words: et
          .replace(".", "")
          .split(" ")
          .map((text) => ({ text, base: text.toLowerCase(), parts: [{ text, meaning: text }] })),
        patterns: ["olema"],
        audio: `u01-l01-s0${String(i + 1)}.mp3`,
        notes: [{ pattern: "olema", text: "olen = I am." }],
      })),
    },
  ],
);

let storage = appStorage();
let now = new Date(2027, 2, 1, 9, 0);
const clock = () => now;
let plays: MockInstance;
let scrolls: MockInstance;

const open = () => render(<App storage={storage} clock={clock} content={curriculum} />);
const stored = () => loadProgress(storage, now).progress;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const go = async (hash: string) => {
  await act(() => {
    location.hash = hash;
    dispatchEvent(new HashChangeEvent("hashchange"));
  });
};
const start = async () => {
  open();
  await act(() => {
    fireEvent.click(button("Start"));
  });
};

beforeEach(() => {
  storage = appStorage();
  now = new Date(2027, 2, 1, 9, 0);
  location.hash = "";
  plays = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  scrolls = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  location.hash = "";
});

describe("a pattern opened from a card", () => {
  it("opens in a panel over the card; Escape closes it and the card is as it was, no sound replayed", async () => {
    await start();
    expect(plays).toHaveBeenCalledTimes(1);
    const link = screen.getByRole("link", { name: /New pattern: To be/ });
    link.focus();
    fireEvent.click(link);
    const panel = screen.getByRole("dialog", { name: "To be" });
    expect(panel.textContent).toContain("olen, oled");
    expect(screen.getByText("Card 1 of 3")).toBeTruthy();
    expect(location.hash).toBe("");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Card 1 of 3")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Read card" })).toBeTruthy();
    expect(plays).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(link);
  });

  it("keeps the focus inside: Tab from the last goes to Close, Shift+Tab from Close to the last", async () => {
    await start();
    fireEvent.click(screen.getByRole("link", { name: /New pattern: To be/ }));
    const close = button("Close");
    const last = screen.getByRole("link", { name: /full pattern page/ });
    expect(document.activeElement).toBe(close);
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("closes with Close, and no grade is taken while it is open", async () => {
    await start();
    fireEvent.click(screen.getByRole("link", { name: /New pattern: To be/ }));
    fireEvent.keyDown(window, { key: "2" });
    expect(stored().schedules).toEqual({});
    fireEvent.click(button("Close"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Card 1 of 3")).toBeTruthy();
    fireEvent.keyDown(window, { key: "2" });
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
  });

  it("links to the full pattern page, whose Back returns to the same card without replaying it", async () => {
    await start();
    fireEvent.click(screen.getByRole("link", { name: /New pattern: To be/ }));
    const full = screen.getByRole("link", { name: /full pattern page/ });
    expect(full.getAttribute("href")).toBe("#/patterns/olema");
    await go("#/patterns/olema");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("To be");
    const back = screen.getByRole("link", { name: "Back to Card" });
    expect(back.getAttribute("href")).toBe(CARD_HASH);
    await go(CARD_HASH);
    expect(screen.getByText("Card 1 of 3")).toBeTruthy();
    expect(plays).toHaveBeenCalledTimes(1);
    expect(button(/Replay/)).toBeTruthy();
  });
});

describe("a session left before it is finished", () => {
  it("shows Continue on Learn and resumes on the same card without replaying its sound", async () => {
    await start();
    fireEvent.click(button(/Good/));
    expect(plays).toHaveBeenCalledTimes(2);
    await go("#/progress");
    await go("#/today");
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    await act(() => {
      fireEvent.click(button("Continue · 2 left"));
    });
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
    expect(plays).toHaveBeenCalledTimes(2);
    fireEvent.click(button(/Replay/));
    expect(plays).toHaveBeenCalledTimes(3);
  });

  it("survives a reload the same day", async () => {
    await start();
    fireEvent.click(button(/Good/));
    cleanup();
    open();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    await act(() => {
      fireEvent.click(button("Continue · 2 left"));
    });
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
  });

  it("keeps the card's state: a Listen card's text stays shown", async () => {
    const yesterday = new Date(2027, 1, 28, 9, 0).toISOString();
    saveProgress(
      storage,
      {
        ...emptyProgress(),
        schedules: {
          "u01-l01-s01": {
            box: LISTEN_FROM_BOX,
            due: "2027-03-01",
            lastReviewed: yesterday,
            lapses: 0,
          },
        },
      },
      now,
    );
    await start();
    expect(screen.getByRole("article", { name: "Listen card" })).toBeTruthy();
    fireEvent.click(button(/Show text/));
    await go("#/patterns");
    await go("#/today");
    await act(() => {
      fireEvent.click(button(/^Continue/));
    });
    expect(screen.queryByRole("button", { name: /Show text/ })).toBeNull();
    expect(button(/Good/)).toBeTruthy();
  });

  it("is not offered on a new day: Start begins afresh", async () => {
    await start();
    fireEvent.click(button(/Good/));
    cleanup();
    now = new Date(2027, 2, 2, 9, 0);
    open();
    expect(screen.queryByRole("button", { name: /^Continue/ })).toBeNull();
    expect(button("Start")).toBeTruthy();
  });

  it("is not offered once finished", async () => {
    await start();
    fireEvent.click(button("End session"));
    fireEvent.click(button("Back to Learn"));
    expect(screen.queryByRole("button", { name: /^Continue/ })).toBeNull();
    expect(button("Start")).toBeTruthy();
  });
});

describe("a session and the rest of the app", () => {
  it("is forgotten when progress is reset", async () => {
    await start();
    fireEvent.click(button(/Good/));
    await go("#/settings");
    fireEvent.click(button("Reset progress…"));
    fireEvent.click(button("Yes, erase everything"));
    await go("#/today");
    expect(screen.queryByRole("button", { name: /^Continue/ })).toBeNull();
    expect(button("Start")).toBeTruthy();
  });

  it("once finished, a page opened from the summary goes back to Learn, not to a card", async () => {
    await start();
    fireEvent.click(button("End session"));
    await go("#/help");
    expect(screen.getByRole("link", { name: "Back to Learn" }).getAttribute("href")).toBe(
      "#/today",
    );
  });
});

describe("each new card", () => {
  it("starts at the top with the focus on it, and says which card of how many", async () => {
    await start();
    expect(screen.getByText("Card 1 of 3")).toBeTruthy();
    scrolls.mockClear();
    fireEvent.click(button(/Easy/));
    expect(scrolls).toHaveBeenCalledWith(0, 0);
    expect(document.activeElement).toBe(screen.getByRole("article", { name: "Read card" }));
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
  });
});

describe("Undo", () => {
  it("puts the last card back with progress exactly as before the grade", async () => {
    await start();
    fireEvent.click(button(/Good/));
    const before = stored();
    fireEvent.click(button(/Again/));
    expect(stored()).not.toEqual(before);
    fireEvent.click(button(/Undo/));
    expect(stored()).toEqual(before);
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  });

  it("undoes only the last grade", async () => {
    await start();
    fireEvent.click(button(/Good/));
    fireEvent.click(button(/Good/));
    fireEvent.click(button(/Undo/));
    expect(Object.keys(stored().schedules)).toEqual(["u01-l01-s01"]);
    expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  });

  it("sits at the top, in the Card N of M row, never over the card's grade buttons", async () => {
    await start();
    fireEvent.click(button(/Good/));
    const undo = button(/Undo/);
    const row = undo.closest(".today-top");
    expect(row?.textContent).toContain("Card 2 of 3");
    const card = screen.getByRole("article", { name: "Read card" });
    expect(
      row && row.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps its keys still while the pattern panel is open", async () => {
    await start();
    fireEvent.click(button(/Good/));
    fireEvent.click(screen.getByRole("link", { name: /New pattern: To be/ }));
    fireEvent.keyDown(window, { key: "u" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Card 2 of 3")).toBeTruthy();
    expect(Object.keys(stored().schedules)).toEqual(["u01-l01-s01"]);
  });

  it("goes after about five seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await start();
    fireEvent.click(button(/Good/));
    await act(() => {
      vi.advanceTimersByTime(UNDO_SECONDS * 1000 - 100);
    });
    expect(button(/Undo/)).toBeTruthy();
    await act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("button", { name: /Undo/ })).toBeNull();
  });

  it("answers U, Ctrl+Z and Cmd+Z on a desk", async () => {
    await start();
    for (const keys of [{ key: "u" }, { key: "z", ctrlKey: true }, { key: "z", metaKey: true }]) {
      fireEvent.click(button(/Good/));
      expect(screen.getByText("Card 2 of 3")).toBeTruthy();
      fireEvent.keyDown(window, keys);
      expect(screen.getByText("Card 1 of 3")).toBeTruthy();
      expect(stored().schedules).toEqual({});
    }
  });

  it("brings back the last card from the summary", async () => {
    await start();
    fireEvent.click(button(/Good/));
    fireEvent.click(button(/Good/));
    fireEvent.click(button(/Good/));
    expect(screen.getByRole("heading", { name: "Done for now" })).toBeTruthy();
    fireEvent.click(button(/Undo/));
    expect(screen.getByText("Card 3 of 3")).toBeTruthy();
    expect(Object.keys(stored().schedules)).toHaveLength(2);
  });
});
