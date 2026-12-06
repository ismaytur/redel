import { describe, expect, it } from "vitest";
import { AGAIN_GAP, MAX_BOX, RECALL_FROM_BOX } from "./rules";
import type { Schedule } from "./schedule";
import {
  afterAnswer,
  isRecognitionOnly,
  planToday,
  type Card,
  type CurriculumSentence,
} from "./today";

const TODAY = "2027-03-10";

const sentence = (
  unit: number,
  ladder: number,
  position: number,
  recognitionOnly = false,
): CurriculumSentence => ({
  id: `u${String(unit)}-l${String(ladder)}-s${String(position)}`,
  unit,
  ladder,
  position,
  recognitionOnly,
});

const due = (date: string, box = 1): Schedule => ({
  box,
  due: date,
  lastReviewed: "2027-03-01T08:00:00.000Z",
  lapses: 0,
});

const plan = (
  sentences: CurriculumSentence[],
  schedules: Record<string, Schedule>,
  newPerDay = 10,
  newStartedToday = 0,
) => planToday({ sentences, schedules, today: TODAY, newPerDay, newStartedToday });

const ids = (cards: Card[]) => cards.map((c) => c.sentenceId);

describe("today's cards", () => {
  it("due reviews come before new sentences", () => {
    const a = sentence(1, 1, 1);
    const b = sentence(1, 1, 2);
    const cards = plan([a, b], { [b.id]: due(TODAY) });
    expect(ids(cards)).toEqual([b.id, a.id]);
    expect(cards.map((c) => c.isNew)).toEqual([false, true]);
  });

  it("the most overdue review comes first; equally due ones keep curriculum order", () => {
    const [a, b, c] = [sentence(1, 1, 1), sentence(1, 1, 2), sentence(2, 1, 1)];
    const cards = plan([c, b, a], {
      [a.id]: due("2027-03-09"),
      [b.id]: due("2027-03-05"),
      [c.id]: due("2027-03-09"),
    });
    expect(ids(cards)).toEqual([b.id, a.id, c.id]);
  });

  it("sentences not yet due are left out", () => {
    const a = sentence(1, 1, 1);
    expect(plan([a], { [a.id]: due("2027-03-11") })).toEqual([]);
  });

  it("new sentences come in curriculum order: unit, then ladder, then sentence", () => {
    const shuffled = [
      sentence(2, 1, 1),
      sentence(1, 2, 1),
      sentence(1, 1, 10),
      sentence(1, 1, 2),
      sentence(10, 1, 1),
    ];
    expect(ids(plan(shuffled, {}))).toEqual([
      "u1-l1-s2",
      "u1-l1-s10",
      "u1-l2-s1",
      "u2-l1-s1",
      "u10-l1-s1",
    ]);
  });

  it("new sentences stop at the day's limit, counting those already started today", () => {
    const many = Array.from({ length: 20 }, (_, i) => sentence(1, 1, i + 1));
    expect(plan(many, {}, 10, 0)).toHaveLength(10);
    expect(plan(many, {}, 10, 7)).toHaveLength(3);
    expect(plan(many, {}, 10, 10)).toHaveLength(0);
    expect(plan(many, {}, 10, 12)).toHaveLength(0);
  });

  it("new sentences are shown in Read", () => {
    expect(plan([sentence(1, 1, 1)], {})[0]?.mode).toBe("read");
  });

  it("a due sentence is shown in the mode of its box", () => {
    const a = sentence(1, 1, 1);
    expect(plan([a], { [a.id]: due(TODAY, RECALL_FROM_BOX) })[0]?.mode).toBe("recall");
  });

  it("a due recognise-only sentence is never shown in Recall, even in the top box", () => {
    const r = sentence(1, 1, 1, true);
    expect(plan([r], { [r.id]: due(TODAY, MAX_BOX) })[0]?.mode).toBe("listen");
  });

  it("any R pattern makes a sentence recognise-only", () => {
    expect(isRecognitionOnly(["P", "P"])).toBe(false);
    expect(isRecognitionOnly(["P", "R"])).toBe(true);
    expect(isRecognitionOnly([])).toBe(false);
  });
});

describe("the session queue", () => {
  const card = (id: string, mode: Card["mode"] = "listen"): Card => ({
    sentenceId: id,
    mode,
    isNew: false,
    recognitionOnly: false,
  });
  const queue = ["a", "b", "c", "d", "e", "f"].map((id) => card(id));

  it("Again comes back within the session, AGAIN_GAP cards later, in Read", () => {
    const next = afterAnswer(queue, "again");
    expect(ids(next)).toEqual(["b", "c", "d", "a", "e", "f"]);
    expect(next[AGAIN_GAP]).toMatchObject({ sentenceId: "a", mode: "read" });
  });

  it("Again near the end of the session puts the sentence last", () => {
    expect(ids(afterAnswer(queue.slice(4), "again"))).toEqual(["f", "e"]);
  });

  it("Again on the last card brings it straight back", () => {
    expect(ids(afterAnswer([card("a")], "again"))).toEqual(["a"]);
  });

  it("Good and Easy take the card out of the session", () => {
    expect(ids(afterAnswer(queue, "good"))).toEqual(["b", "c", "d", "e", "f"]);
    expect(ids(afterAnswer(queue, "easy"))).toEqual(["b", "c", "d", "e", "f"]);
  });

  it("an answer on an empty queue leaves it empty", () => {
    expect(afterAnswer([], "again")).toEqual([]);
  });
});
