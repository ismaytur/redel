import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { loadProgress, saveProgress } from "../progress/store";
import { changeSetting, recordAnswer } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { appStorage, fixtureCurriculum, ladderCurriculum } from "../testing";

let storage = appStorage();
let now = new Date(2027, 2, 1, 9, 0);
const clock = () => now;

const open = (count: number) =>
  render(<App storage={storage} clock={clock} content={fixtureCurriculum(count)} />);
const stored = () => loadProgress(storage, now).progress;

beforeEach(() => {
  storage = appStorage();
  now = new Date(2027, 2, 1, 9, 0);
  location.hash = "";
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("Today, before a session", () => {
  it("shows the streak, today's counts and Start", () => {
    open(30);
    expect(screen.getByText(/in a row/).textContent).toBe("0 days in a row");
    expect(screen.getByRole("list", { name: "Done today" }).textContent).toBe("0 cards0 min");
    expect(screen.getByRole("heading", { name: "Done today" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
    expect(screen.getByText("15 new")).toBeTruthy();
  });

  it("counts what was done earlier today, on any device", () => {
    saveProgress(storage, recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "desk"), now);
    open(30);
    expect(screen.getByRole("list", { name: "Done today" }).textContent).toBe("1 card0 min");
    expect(screen.getByText(/day in a row/).textContent).toBe("1 day in a row");
  });

  it("says there are no sentences when there is no content, and offers no Start", () => {
    open(0);
    expect(screen.getByRole("status").textContent).toContain("no sentences yet");
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
  });

  it("says every sentence is met when all are introduced and none due", () => {
    saveProgress(storage, recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "phone"), now);
    open(1);
    expect(screen.getByRole("status").textContent).toContain("met every sentence");
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
  });

  it("says the day's new sentences are done when the limit is used up", () => {
    const p = changeSetting(emptyProgress(), "newPerDay", 1, now);
    saveProgress(storage, recordAnswer(p, "u01-l01-s01", "good", now, "phone"), now);
    open(5);
    expect(screen.getByRole("status").textContent).toContain("today's new sentences are done");
  });

  it("links to Settings", () => {
    open(3);
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("#/settings");
  });
});

describe("a session", () => {
  it("shows the cards one by one, saves each answer, and ends with a summary", () => {
    open(2);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("2 cards left")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(screen.getByText("1 card left")).toBeTruthy();
    expect(Object.keys(stored().schedules)).toEqual(["u01-l01-s01"]);
    fireEvent.click(screen.getByRole("button", { name: /Easy/ }));
    expect(screen.getByRole("heading", { name: "Done for now" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "This session" }).textContent).toBe(
      "0 reviews2 new0 min",
    );
    expect(screen.getByText(/day in a row/).textContent).toBe("1 day in a row");
    expect(Object.keys(stored().schedules)).toHaveLength(2);
  });

  it("Again brings the card back in the same session", () => {
    open(1);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Again/ }));
    expect(screen.getByText("1 card left")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(screen.getByText(/1 answer was Again/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "This session" }).textContent).toBe(
      "1 review1 new0 min",
    );
  });

  it("logs study time between cards, never more than two minutes a card", () => {
    open(2);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    now = new Date(now.getTime() + 20_000);
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    now = new Date(now.getTime() + 3_600_000);
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(Object.values(stored().log["2027-03-01"] ?? {})[0]?.seconds).toBe(140);
  });

  it("does the due reviews first, oldest first, then new sentences", () => {
    const earlier = new Date(2027, 1, 20, 9, 0);
    let p = changeSetting(emptyProgress(), "newPerDay", 1, earlier);
    p = recordAnswer(p, "u01-l01-s03", "good", earlier, "phone");
    p = recordAnswer(p, "u01-l01-s02", "good", new Date(2027, 1, 25, 9, 0), "phone");
    saveProgress(storage, p, earlier);
    open(5);
    expect(screen.getByText("2 to review, 1 new")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const answered: string[] = [];
    for (let i = 0; i < 3; i++) {
      answered.push(screen.getByText(/^Hello \d$/).textContent);
      fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    }
    expect(answered).toEqual(["Hello 3", "Hello 2", "Hello 1"]);
  });

  it("the keyboard answers: 2 is Good", () => {
    open(1);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.keyDown(document.body, { key: "2" });
    expect(screen.getByRole("heading", { name: "Done for now" })).toBeTruthy();
  });

  it("End session stops early with what was done so far", () => {
    open(3);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(screen.getByRole("list", { name: "This session" }).textContent).toBe(
      "0 reviews1 new0 min",
    );
    fireEvent.click(screen.getByRole("button", { name: "Back to Today" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });
});

describe("the summary and the card's labels", () => {
  it("tells how many cards tomorrow holds: what is due by then and the next new ones", () => {
    saveProgress(storage, changeSetting(emptyProgress(), "newPerDay", 2, now), now);
    open(3);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    fireEvent.click(screen.getByRole("button", { name: /Easy/ }));
    // One due tomorrow, one in three days, one not yet met.
    expect(screen.getByText(/^Tomorrow/).textContent).toBe("Tomorrow: about 2 cards");
  });

  it("says card, not cards, for one tomorrow", () => {
    open(1);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(screen.getByText(/^Tomorrow/).textContent).toBe("Tomorrow: about 1 card");
  });
});

describe("a pattern note in a session", () => {
  it("says New pattern all through the first day, and Pattern the day after", () => {
    const content = fixtureCurriculum(1);
    const sentence = content.sentences.get("u01-l01-s01");
    if (sentence) sentence.notes = [{ pattern: "case-where", text: "-s = in." }];
    render(<App storage={storage} clock={clock} content={content} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Again/ }));
    expect(screen.getByRole("link", { name: /^New pattern:/ })).toBeTruthy();
    cleanup();
    now = new Date(2027, 2, 2, 9, 0);
    render(<App storage={storage} clock={clock} content={content} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("link", { name: /^Pattern:/ })).toBeTruthy();
  });
});

describe("the exam task", () => {
  it("is not offered, whatever the exam date", () => {
    saveProgress(storage, changeSetting(emptyProgress(), "examDate", "2027-07-20", now), now);
    open(1);
    expect(screen.getByText("1 new")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(screen.getByRole("heading", { name: "Done for now" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Open Exam" })).toBeNull();
  });
});

describe("the card's place in the course, and what is new", () => {
  const openLadders = () =>
    render(<App storage={storage} clock={clock} content={ladderCurriculum()} />);
  const start = () => {
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
  };
  const good = () => {
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
  };
  const ladderHeading = () => screen.queryByRole("heading", { level: 2, name: /New ladder/ });

  it("heads each card with its unit and ladder", () => {
    openLadders();
    start();
    expect(screen.getByText("Unit 1 · Tere · Tervitused")).toBeTruthy();
    for (let i = 0; i < 3; i++) good();
    expect(screen.getByText("Unit 1 · Tere · Hommik")).toBeTruthy();
  });

  it("shows a new ladder's title on its first new sentence only", () => {
    openLadders();
    start();
    expect(ladderHeading()?.textContent).toBe("New ladderTervitused");
    good();
    expect(ladderHeading()).toBeNull();
    good();
    good();
    expect(ladderHeading()?.textContent).toBe("New ladderHommik");
  });

  it("shows no ladder heading when the first sentence comes back as a review", () => {
    saveProgress(storage, recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "phone"), now);
    now = new Date(2027, 2, 2, 9, 0);
    openLadders();
    start();
    expect(screen.getByText("Unit 1 · Tere · Tervitused")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Read card" })).toBeTruthy();
    expect(ladderHeading()).toBeNull();
  });

  it("marks the word new in the course on a new sentence", () => {
    openLadders();
    start();
    expect(screen.getByRole("button", { name: "Tere, new" }).classList).toContain("word--new");
    expect(screen.getByRole("button", { name: "Mari" }).classList).not.toContain("word--new");
    good();
    // "Tere" is known now, and a name is not a word to learn.
    expect(document.querySelectorAll(".word--new")).toHaveLength(0);
    good();
    expect(screen.getByRole("button", { name: "hommikust, new" })).toBeTruthy();
  });

  it("marks nothing on a review", () => {
    saveProgress(storage, recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "phone"), now);
    now = new Date(2027, 2, 2, 9, 0);
    openLadders();
    start();
    expect(screen.getByRole("button", { name: "Tere" })).toBeTruthy();
    expect(document.querySelectorAll(".word--new")).toHaveLength(0);
  });
});

describe("the story offer", () => {
  const story = ["u01-l02-s01", "u01-l02-s02", "u01-l02-s03"];
  const meet = (ids: string[]) => {
    let p = emptyProgress();
    for (const id of ids) p = recordAnswer(p, id, "good", now, "phone");
    saveProgress(storage, p, now);
  };
  const offer = () => screen.queryByRole("link", { name: "Read and listen to the whole story" });

  it("is made once every sentence of a story has been met", () => {
    meet(story);
    render(<App storage={storage} clock={clock} content={ladderCurriculum()} />);
    expect(offer()?.getAttribute("href")).toBe("#/story/u01-l02");
    expect(screen.getByText(/^Unit 1:/).textContent).toBe("Unit 1: Hommik");
  });

  it("is not made while a sentence of the story is still unmet", () => {
    meet(story.slice(0, 2));
    render(<App storage={storage} clock={clock} content={ladderCurriculum()} />);
    expect(offer()).toBeNull();
  });

  it("is made in the summary of the session that met the last sentence", () => {
    meet(["u01-l01-s01", "u01-l01-s02", "u01-l01-s03", ...story.slice(0, 2)]);
    render(<App storage={storage} clock={clock} content={ladderCurriculum()} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: /Good/ }));
    expect(screen.getByRole("heading", { name: "Done for now" })).toBeTruthy();
    expect(offer()).toBeTruthy();
  });
});
