import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { changeSetting, recordAnswer } from "../progress/record";
import { emptyProgress, type Progress } from "../progress/schema";
import { PROGRESS_KEY, loadProgress, saveProgress } from "../progress/store";
import { exportProgress } from "../progress/sync";
import { fixtureCurriculum, memoryStorage } from "../testing";
import { BACKUP_KEY, loadBackup } from "./backup";
import type { SaveFile } from "./saveFile";

const now = new Date(2027, 2, 20, 9, 0);
let storage = memoryStorage();
const stored = () => loadProgress(storage, now).progress;

const here = recordAnswer(emptyProgress(), "u01-l01-s01", "good", new Date(2027, 2, 10), "desk");
const there = changeSetting(
  recordAnswer(emptyProgress(), "u01-l01-s02", "good", new Date(2027, 2, 2), "phone"),
  "newPerDay",
  7,
  now,
);

const open = (save: SaveFile = () => Promise.resolve(true)) => {
  location.hash = "#/settings";
  return render(
    <App storage={storage} clock={() => now} content={fixtureCurriculum(3)} save={save} />,
  );
};

const pick = (text: string) => {
  const file = new File([text], "redel-progress-2027-03-02.json", { type: "application/json" });
  fireEvent.change(screen.getByLabelText("Backup file"), { target: { files: [file] } });
};
const pickProgress = (progress: Progress) => {
  pick(exportProgress(progress, "2027-03-04"));
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const merged = () => screen.findByRole("status");

beforeEach(() => {
  storage = memoryStorage();
  saveProgress(storage, here, now);
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("Export in Settings", () => {
  it("is there when no backup is due, saves the dated file and counts as a backup", async () => {
    const save = vi.fn<SaveFile>(() => Promise.resolve(true));
    open(save);
    click("Export");
    expect(save.mock.calls[0]?.[0]).toBe("redel-progress-2027-03-20.json");
    expect(save.mock.calls[0]?.[1]).toContain("u01-l01-s01");
    expect(save.mock.calls[0]?.[1]).toContain('"madeOn": "2027-03-20"');
    await waitFor(() => {
      expect(loadBackup(storage)).toEqual({ exportedOn: "2027-03-20" });
    });
  });

  it("says when it did not work", async () => {
    open(() => Promise.reject(new Error("no")));
    click("Export");
    expect((await screen.findByRole("alert")).textContent).toContain("did not work");
  });
});

describe("Import in Settings", () => {
  it("opens a picker for .json files from its button", () => {
    open();
    const input = screen.getByLabelText<HTMLInputElement>("Backup file");
    const opened = vi.spyOn(input, "click").mockImplementation(() => undefined);
    click("Import…");
    expect(opened).toHaveBeenCalled();
    expect(input.accept).toContain(".json");
  });

  it("shows what the file holds and changes nothing before Merge", async () => {
    open();
    const before = storage.getItem(PROGRESS_KEY);
    pickProgress(there);
    const preview = await screen.findByRole("group", {
      name: "Merge redel-progress-2027-03-02.json?",
    });
    expect(preview.textContent).toContain(
      "1 sentence studied · last studied 2027-03-02 · backup made 2027-03-04",
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Merge" }));
    expect(storage.getItem(PROGRESS_KEY)).toBe(before);
  });

  it("changes nothing on Cancel", async () => {
    open();
    const before = storage.getItem(PROGRESS_KEY);
    pickProgress(there);
    await screen.findByRole("group");
    click("Cancel");
    expect(screen.queryByRole("group", { name: /^Merge/ })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Import…" }));
    expect(storage.getItem(PROGRESS_KEY)).toBe(before);
  });

  it("merges on Merge, keeps both and says the new totals", async () => {
    open();
    pickProgress(there);
    await screen.findByRole("button", { name: "Merge" });
    click("Merge");
    expect((await merged()).textContent).toContain(
      "Merged. This device now holds:2 sentences studied · last studied 2027-03-10",
    );
    expect(Object.keys(stored().schedules)).toEqual(["u01-l01-s01", "u01-l01-s02"]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Import…" }));
  });

  it("shows an imported setting in its field", async () => {
    open();
    pickProgress(there);
    await screen.findByRole("button", { name: "Merge" });
    click("Merge");
    await merged();
    expect(screen.getByLabelText<HTMLInputElement>("New sentences per day").value).toBe("7");
  });

  it("merges an older file without the day, and never stores the day", async () => {
    open();
    pick(JSON.stringify(there));
    await screen.findByRole("button", { name: "Merge" });
    click("Merge");
    await merged();
    expect(Object.keys(stored().schedules)).toHaveLength(2);
    cleanup();
    open();
    pickProgress(there);
    await screen.findByRole("button", { name: "Merge" });
    click("Merge");
    await merged();
    expect(storage.getItem(PROGRESS_KEY)).not.toContain("madeOn");
  });

  it("does not count as a backup", async () => {
    open();
    pickProgress(there);
    await screen.findByRole("button", { name: "Merge" });
    click("Merge");
    await merged();
    expect(storage.getItem(BACKUP_KEY)).toBeNull();
  });

  it.each([
    ["not a backup", "hello", "not a Redel backup"],
    ["from a newer version", JSON.stringify({ ...there, version: 2 }), "newer version"],
    ["damaged", JSON.stringify({ ...there, log: 3 }), "damaged"],
  ])("says plainly that a file is %s and changes nothing", async (_, text, message) => {
    open();
    const before = storage.getItem(PROGRESS_KEY);
    pick(text);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(message);
    expect(alert.textContent).toContain("Nothing was changed.");
    expect(screen.queryByRole("button", { name: "Merge" })).toBeNull();
    expect(storage.getItem(PROGRESS_KEY)).toBe(before);
  });

  it("says when the merged progress cannot be stored, not Merged", async () => {
    open();
    pickProgress(there);
    await screen.findByRole("button", { name: "Merge" });
    storage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    click("Merge");
    expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
