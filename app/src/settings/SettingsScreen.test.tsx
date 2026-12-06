import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { changeSetting, recordAnswer } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { loadProgress, saveProgress } from "../progress/store";
import { fixtureCurriculum, memoryStorage } from "../testing";

let storage = memoryStorage();
const now = new Date(2027, 2, 1, 9, 0);
const stored = () => loadProgress(storage, now).progress;

const open = () => {
  location.hash = "#/settings";
  return render(<App storage={storage} clock={() => now} content={fixtureCurriculum(5)} />);
};

beforeEach(() => {
  storage = memoryStorage();
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("Settings", () => {
  it("starts at 15 new sentences a day, no exam date, normal speed", () => {
    open();
    expect(screen.getByLabelText<HTMLInputElement>("New sentences per day").value).toBe("15");
    expect(screen.getByLabelText<HTMLInputElement>("Exam date").value).toBe("");
    expect(screen.getByLabelText<HTMLInputElement>("Normal").checked).toBe(true);
  });

  it("saves new sentences per day through the progress store", () => {
    open();
    fireEvent.input(screen.getByLabelText("New sentences per day"), { target: { value: "20" } });
    expect(stored().settings.newPerDay.value).toBe(20);
  });

  it("refuses a number out of range, says so, and saves nothing", () => {
    open();
    fireEvent.input(screen.getByLabelText("New sentences per day"), { target: { value: "99" } });
    expect(screen.getByText(/whole number from 0 to 50/)).toBeTruthy();
    expect(stored().settings.newPerDay.value).toBe(15);
  });

  it("saves the exam date, and an emptied field clears it", () => {
    open();
    fireEvent.input(screen.getByLabelText("Exam date"), { target: { value: "2027-08-10" } });
    expect(stored().settings.examDate.value).toBe("2027-08-10");
    fireEvent.input(screen.getByLabelText("Exam date"), { target: { value: "" } });
    expect(stored().settings.examDate.value).toBeNull();
  });

  it("saves the default audio speed", () => {
    open();
    fireEvent.click(screen.getByLabelText("Slow (0.75×)"));
    expect(stored().settings.audioSpeed.value).toBe(0.75);
  });

  it("the new limit is what the next session uses", async () => {
    open();
    fireEvent.input(screen.getByLabelText("New sentences per day"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("link", { name: "← Today" }));
    expect(await screen.findByText("3 new")).toBeTruthy();
  });
});

describe("Reset progress", () => {
  const withProgress = () => {
    const p = changeSetting(emptyProgress(), "newPerDay", 7, now);
    saveProgress(storage, recordAnswer(p, "u01-l01-s01", "good", now, "phone"), now);
  };

  it("asks in the page first and erases nothing until confirmed", () => {
    withProgress();
    open();
    fireEvent.click(screen.getByRole("button", { name: "Reset progress…" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("Erase all progress?");
    expect(Object.keys(stored().schedules)).toHaveLength(1);
  });

  it("keeping the progress leaves everything as it was", () => {
    withProgress();
    open();
    fireEvent.click(screen.getByRole("button", { name: "Reset progress…" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep my progress" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(Object.keys(stored().schedules)).toHaveLength(1);
  });

  it("confirming erases what was learned and keeps the settings", () => {
    withProgress();
    open();
    fireEvent.click(screen.getByRole("button", { name: "Reset progress…" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, erase everything" }));
    expect(screen.getByRole("status").textContent).toBe("Progress erased.");
    expect(stored().schedules).toEqual({});
    expect(stored().log).toEqual({});
    expect(stored().settings.newPerDay.value).toBe(7);
  });
});
