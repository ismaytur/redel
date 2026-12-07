import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { recordAnswer } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { saveProgress } from "../progress/store";
import { fixtureCurriculum, memoryStorage } from "../testing";
import { BACKUP_KEY, backupDue, loadBackup } from "./backup";
import type { SaveFile } from "./saveFile";

const first = new Date(2027, 2, 1, 9, 0);
const studied = recordAnswer(emptyProgress(), "u01-l01-s01", "good", first, "phone");

describe("when a backup is due", () => {
  it("is not without anything to lose", () => {
    expect(backupDue(emptyProgress(), {}, "2028-01-01")).toBe(false);
  });

  it("is 14 days after the first day studied when never exported", () => {
    expect(backupDue(studied, {}, "2027-03-14")).toBe(false);
    expect(backupDue(studied, {}, "2027-03-15")).toBe(true);
  });

  it("is 14 days after the later of the last export and the last dismissal", () => {
    const backup = { exportedOn: "2027-04-01", dismissedOn: "2027-04-10" };
    expect(backupDue(studied, backup, "2027-04-23")).toBe(false);
    expect(backupDue(studied, backup, "2027-04-24")).toBe(true);
    expect(backupDue(studied, { exportedOn: "2027-04-20" }, "2027-04-24")).toBe(false);
  });

  it("forgets a stored record it cannot read", () => {
    const storage = memoryStorage();
    storage.setItem(BACKUP_KEY, '{"exportedOn": 3}');
    expect(loadBackup(storage)).toEqual({});
  });
});

describe("the reminder on Today", () => {
  let storage = memoryStorage();
  const now = new Date(2027, 2, 20, 9, 0);
  const open = (save: SaveFile) =>
    render(<App storage={storage} clock={() => now} content={fixtureCurriculum(3)} save={save} />);
  const reminder = () => screen.queryByRole("complementary", { name: "Backup" });

  beforeEach(() => {
    storage = memoryStorage();
    saveProgress(storage, studied, first);
  });
  afterEach(cleanup);

  it("exports a file named with the date, then goes away", async () => {
    const save = vi.fn<SaveFile>(() => Promise.resolve(true));
    open(save);
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(save.mock.calls[0]?.[0]).toBe("redel-progress-2027-03-20.json");
    expect(save.mock.calls[0]?.[1]).toContain("u01-l01-s01");
    await waitFor(() => {
      expect(reminder()).toBeNull();
    });
    expect(loadBackup(storage)).toEqual({ exportedOn: "2027-03-20" });
  });

  it("stays when the export was not kept", async () => {
    open(() => Promise.resolve(false));
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    await Promise.resolve();
    expect(reminder()).toBeTruthy();
    expect(loadBackup(storage)).toEqual({});
  });

  it("still goes away on Not now when the date cannot be stored", () => {
    const set = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      if (key === BACKUP_KEY) throw new DOMException("full", "QuotaExceededError");
      set(key, value);
    };
    open(() => Promise.resolve(true));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(reminder()).toBeNull();
  });

  it("waits another 14 days after Not now", () => {
    open(() => Promise.resolve(true));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(reminder()).toBeNull();
    expect(loadBackup(storage)).toEqual({ dismissedOn: "2027-03-20" });
  });
});
