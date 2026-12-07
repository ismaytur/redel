import { describe, expect, it } from "vitest";
import { AGAIN_GAP, MAX_BOX, RECALL_FROM_BOX, REVIEW_CAP } from "./rules";
import type { Schedule } from "./schedule";
import {
  afterAnswer,
  moreNew,
  planDay,
  planToday,
  type Card,
  type CurriculumSentence,
} from "./today";

const TODAY = "2027-03-10";

const sentence = (
  unit: number,
  ladder: number,
  position: number,
  stopsAtListen = false,
): CurriculumSentence => ({
  id: `u${String(unit)}-l${String(ladder)}-s${String(position)}`,
  unit,
  ladder,
  position,
  stopsAtListen,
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
});

describe("the session queue", () => {
  const card = (id: string, mode: Card["mode"] = "listen"): Card => ({
    sentenceId: id,
    mode,
    isNew: false,
    stopsAtListen: false,
  });
  const queue = ["a", "b", "c", "d", "e", "f"].map((id) => card(id));

  it("Again comes back within the session, AGAIN_GAP cards later, in Read", () => {
    const next = afterAnswer(queue, "again");
    expect(ids(next)).toEqual(["b", "c", "d", "a", "e", "f"]);
    expect(next[AGAIN_GAP]).toMatchObject({ sentenceId: "a", mode: "read" });
  });

  it("Again on a Recall card brings it back in Listen", () => {
    const next = afterAnswer([card("a", "recall")], "again");
    expect(next[0]).toMatchObject({ sentenceId: "a", mode: "listen" });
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

describe("the review cap", () => {
  const many = (count: number) => Array.from({ length: count }, (_, i) => sentence(1, 1, i + 1));
  // Sentence i is due i days before TODAY's month start, so later positions are more overdue.
  const overdue = (sentences: CurriculumSentence[]) =>
    Object.fromEntries(
      sentences.map((s, i) => [s.id, due(`2027-0${i < 50 ? "3" : "2"}-0${String((i % 9) + 1)}`)]),
    );

  it("a session takes at most REVIEW_CAP due reviews, the most overdue first", () => {
    const sentences = many(REVIEW_CAP + 30);
    const schedules = overdue(sentences);
    const result = planDay({
      sentences,
      schedules,
      today: TODAY,
      newPerDay: 10,
      newStartedToday: 0,
    });
    expect(result.cards).toHaveLength(REVIEW_CAP);
    expect(result.dueTotal).toBe(REVIEW_CAP + 30);
    const dues = result.cards.map((c) => schedules[c.sentenceId]?.due ?? "");
    expect(dues).toEqual([...dues].sort());
    // Every review left out is due no earlier than the last one taken.
    const taken = new Set(ids(result.cards));
    const lastTaken = dues[dues.length - 1] ?? "";
    for (const s of sentences)
      if (!taken.has(s.id)) expect((schedules[s.id]?.due ?? "") >= lastTaken).toBe(true);
  });

  it("while more than REVIEW_CAP reviews are due, no new sentences come", () => {
    const reviews = many(REVIEW_CAP + 1);
    const fresh = sentence(2, 1, 1);
    const schedules = Object.fromEntries(reviews.map((s) => [s.id, due(TODAY)]));
    const result = planDay({
      sentences: [...reviews, fresh],
      schedules,
      today: TODAY,
      newPerDay: 10,
      newStartedToday: 0,
    });
    expect(result.newHeld).toBe(true);
    expect(result.cards.some((c) => c.isNew)).toBe(false);
  });

  it("with exactly REVIEW_CAP reviews due, the day's new sentences still come", () => {
    const reviews = many(REVIEW_CAP);
    const fresh = sentence(2, 1, 1);
    const schedules = Object.fromEntries(reviews.map((s) => [s.id, due(TODAY)]));
    const result = planDay({
      sentences: [...reviews, fresh],
      schedules,
      today: TODAY,
      newPerDay: 10,
      newStartedToday: 0,
    });
    expect(result.newHeld).toBe(false);
    expect(ids(result.cards.filter((c) => c.isNew))).toEqual([fresh.id]);
  });
});

describe("learning more past the limit", () => {
  it("moreNew gives the next unmet sentences in curriculum order, in Read", () => {
    const sentences = [sentence(1, 1, 3), sentence(1, 1, 1), sentence(1, 1, 2), sentence(2, 1, 1)];
    const cards = moreNew(sentences, { [sentence(1, 1, 1).id]: due("2027-03-12") }, 2);
    expect(ids(cards)).toEqual([sentence(1, 1, 2).id, sentence(1, 1, 3).id]);
    expect(cards.every((c) => c.isNew && c.mode === "read")).toBe(true);
  });
});
