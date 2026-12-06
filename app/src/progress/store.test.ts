import { describe, expect, it } from "vitest";
import { recordAnswer } from "./record";
import { emptyProgress, type Progress } from "./schema";
import {
  DEVICE_KEY,
  PROGRESS_KEY,
  UNREADABLE_PREFIX,
  deviceId,
  loadProgress,
  saveProgress,
  type KeyValueStorage,
} from "./store";
import { exportProgress, importProgress, syncWith, type SyncRemote } from "./sync";

const nine = new Date(2027, 2, 1, 9, 0);

function memoryStorage(): KeyValueStorage & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
  };
}

function memoryRemote(initial: unknown = null): SyncRemote & { stored: unknown } {
  const remote = {
    stored: initial,
    pull: () => Promise.resolve(remote.stored),
    push: (p: Progress) => {
      remote.stored = JSON.parse(JSON.stringify(p));
      return Promise.resolve();
    },
  };
  return remote;
}

const answered = (id: string, device: string, at = nine) =>
  recordAnswer(emptyProgress(), id, "good", at, device);

describe("the browser store", () => {
  it("with nothing stored, progress loads empty", () => {
    expect(loadProgress(memoryStorage(), nine)).toEqual({ progress: emptyProgress() });
  });

  it("saved progress loads back the same", () => {
    const storage = memoryStorage();
    const p = answered("s1", "phone");
    saveProgress(storage, p);
    expect(loadProgress(storage, nine)).toEqual({ progress: p });
  });

  it("a stored copy that cannot be read is set aside, never lost", () => {
    const storage = memoryStorage();
    const newer = JSON.stringify({ ...answered("s1", "phone"), version: 99 });
    storage.setItem(PROGRESS_KEY, newer);
    const result = loadProgress(storage, nine);
    expect(result.progress).toEqual(emptyProgress());
    expect(result.problem).toMatch(/newer version/);
    expect(storage.items.get(UNREADABLE_PREFIX + nine.toISOString())).toBe(newer);
  });

  it("the device id is made once and then kept", () => {
    const storage = memoryStorage();
    let made = 0;
    const make = () => `device-${String(++made)}`;
    expect(deviceId(storage, make)).toBe("device-1");
    expect(deviceId(storage, make)).toBe("device-1");
    expect(storage.items.get(DEVICE_KEY)).toBe("device-1");
  });
});

describe("sync", () => {
  it("with nothing stored remotely, sync pushes the local copy", async () => {
    const remote = memoryRemote();
    const local = answered("s1", "phone");
    expect(await syncWith(remote, local)).toEqual(local);
    expect(remote.stored).toEqual(local);
  });

  it("sync merges the remote copy in and pushes the merge", async () => {
    const remote = memoryRemote(answered("s2", "desk"));
    const merged = await syncWith(remote, answered("s1", "phone"));
    expect(Object.keys(merged.schedules)).toEqual(["s1", "s2"]);
    expect(remote.stored).toEqual(merged);
  });

  it("a remote copy that cannot be read is not overwritten", async () => {
    const newer = { ...answered("s2", "desk"), version: 99 };
    const remote = memoryRemote(newer);
    await expect(syncWith(remote, answered("s1", "phone"))).rejects.toThrow(/newer version/);
    expect(remote.stored).toBe(newer);
  });
});

describe("export and import", () => {
  it("an exported file imports back to the same progress", () => {
    const p = answered("s1", "phone");
    expect(importProgress(emptyProgress(), exportProgress(p))).toEqual(p);
  });

  it("importing merges into what is here, losing nothing", () => {
    const here = answered("s1", "phone");
    const file = exportProgress(answered("s2", "desk"));
    expect(Object.keys(importProgress(here, file).schedules)).toEqual(["s1", "s2"]);
  });

  it("a file that is not Redel progress is refused", () => {
    expect(() => importProgress(emptyProgress(), '{"hello": 1}')).toThrow(/not a Redel/);
  });
});
