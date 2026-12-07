import { describe, expect, it } from "vitest";
import { memoryStorage } from "../testing";
import { loadSession, saveSession, SESSION_KEY, type StoredSession } from "./stored-session";

const session: StoredSession = {
  day: "2027-03-01",
  queue: [
    { sentenceId: "u01-l01-s02", mode: "listen", isNew: false, stopsAtListen: false },
    { sentenceId: "u01-l01-s03", mode: "read", isNew: true, stopsAtListen: false },
  ],
  tally: { fresh: 1, reviews: 0, again: 0, seconds: 12.5 },
  revealed: true,
};

describe("the stored session", () => {
  it("comes back as it was kept, on the same day", () => {
    const storage = memoryStorage();
    saveSession(storage, session);
    expect(loadSession(storage, "2027-03-01")).toEqual(session);
  });

  it("is ignored on a new day", () => {
    const storage = memoryStorage();
    saveSession(storage, session);
    expect(loadSession(storage, "2027-03-02")).toBeUndefined();
  });

  it("is forgotten once the session is finished", () => {
    const storage = memoryStorage();
    saveSession(storage, session);
    saveSession(storage, undefined);
    expect(loadSession(storage, "2027-03-01")).toBeUndefined();
  });

  it("is ignored when it cannot be read or is not a session", () => {
    const storage = memoryStorage();
    for (const text of ["{", "42", JSON.stringify({ ...session, queue: [] })]) {
      storage.setItem(SESSION_KEY, text);
      expect(loadSession(storage, "2027-03-01")).toBeUndefined();
    }
    storage.setItem(SESSION_KEY, JSON.stringify({ ...session, tally: { fresh: -1 } }));
    expect(loadSession(storage, "2027-03-01")).toBeUndefined();
  });

  it("holds only the cards, the counts and whether the answer shows: nothing typed or recorded", () => {
    const storage = memoryStorage();
    saveSession(storage, session);
    const kept = JSON.parse(storage.getItem(SESSION_KEY) ?? "{}") as Record<string, unknown>;
    expect(Object.keys(kept).sort()).toEqual(["day", "queue", "revealed", "tally"]);
  });
});
