import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { buildCurriculum } from "../content/load";
import { loadProgress, PROGRESS_KEY } from "../progress/store";
import { appStorage } from "../testing";

const now = new Date(2027, 2, 1, 9, 0);
let storage = appStorage();

const sentence = (count: number) => {
  const text = Array.from({ length: count }, () => "tere").join(" ");
  const word = { text: "tere", base: "tere", parts: [{ text: "tere", meaning: "hello" }] };
  return {
    id: "u01-l01-s01",
    et: text,
    en: "Hello",
    words: Array.from({ length: count }, () => word),
    patterns: [],
  };
};

// Progress as stored before Recall had a length limit: a strong sentence, due.
const OLD = JSON.stringify({
  format: "redel-progress",
  version: 1,
  schedules: {
    "u01-l01-s01": {
      box: 6,
      due: "2027-02-28",
      lastReviewed: "2026-12-15T08:00:00.000Z",
      lapses: 1,
    },
  },
  log: {},
  settings: {
    newPerDay: { value: 0, at: "2026-12-15T08:00:00.000Z" },
    examDate: { value: null, at: "1970-01-01T00:00:00.000Z" },
    audioSpeed: { value: 1, at: "1970-01-01T00:00:00.000Z" },
  },
  flags: [],
  mocks: [],
});

const start = (words: number) => {
  const content = buildCurriculum(undefined, [{ id: "u01-l01", sentences: [sentence(words)] }]);
  render(<App storage={storage} clock={() => now} content={content} />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
};
const schedule = () => loadProgress(storage, now).progress.schedules["u01-l01-s01"];

beforeEach(() => {
  storage = appStorage();
  storage.setItem(PROGRESS_KEY, OLD);
  location.hash = "";
});
afterEach(cleanup);

describe("Recall in a session", () => {
  it("shows a long sentence already in a Recall box as Listen, keeping its box and due date", () => {
    start(8);
    expect(screen.getByRole("article", { name: "Listen card" })).toBeTruthy();
    expect(storage.getItem(PROGRESS_KEY)).toBe(OLD);
  });

  it("Again on a Recall card stores the Listen box and brings the card back in Listen", () => {
    start(7);
    fireEvent.click(screen.getByRole("button", { name: /Show answer/ }));
    fireEvent.click(screen.getByRole("button", { name: /Again/ }));
    expect(schedule()).toMatchObject({ box: 2, due: "2027-03-01", lapses: 2 });
    expect(screen.getByRole("article", { name: "Listen card" })).toBeTruthy();
  });
});
