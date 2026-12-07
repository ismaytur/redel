import { describe, expect, it } from "vitest";
import { inCurriculumOrder, type CurriculumSentence } from "../srs/today";
import { ladderCurriculum } from "../testing";
import { cardPlace, storyProgress, storyToOffer } from "./outline";

const curriculum = ladderCurriculum();
const metOnly =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id);
const story = ["u01-l02-s01", "u01-l02-s02", "u01-l02-s03"];

describe("where a card's sentence sits", () => {
  it("names the unit, its title and the ladder's", () => {
    expect(cardPlace("u01-l02-s02", curriculum.order, curriculum.ladders).line).toBe(
      "Unit 1 · Tere · Hommik",
    );
  });

  it("gives the ladder's title as its start only on the ladder's first sentence", () => {
    const place = (id: string) => cardPlace(id, curriculum.order, curriculum.ladders);
    expect(place("u01-l01-s01").ladderStart).toBe("Tervitused");
    expect(place("u01-l01-s02").ladderStart).toBeUndefined();
    expect(place("u01-l02-s01").ladderStart).toBe("Hommik");
  });

  it("takes the first sentence from the order, not from the number s01", () => {
    const order: CurriculumSentence[] = inCurriculumOrder(
      [4, 2, 7].map((position) => ({
        id: `u01-l01-s0${String(position)}`,
        unit: 1,
        ladder: 1,
        position,
        recognitionOnly: false,
      })),
    );
    expect(cardPlace("u01-l01-s02", order, curriculum.ladders).ladderStart).toBe("Tervitused");
    expect(cardPlace("u01-l01-s04", order, curriculum.ladders).ladderStart).toBeUndefined();
  });

  it("says only the unit when its titles are not known", () => {
    expect(cardPlace("u03-l01-s01", [], new Map())).toEqual({ line: "Unit 3" });
  });
});

describe("the story Today offers", () => {
  it("is none until every sentence of the story is met", () => {
    const { order, ladders } = curriculum;
    expect(storyToOffer(order, ladders, metOnly())).toBeUndefined();
    expect(storyToOffer(order, ladders, metOnly(...story.slice(0, 2)))).toBeUndefined();
    expect(storyToOffer(order, ladders, metOnly(...story))?.id).toBe("u01-l02");
  });

  it("counts each story's met sentences, and leaves step ladders out", () => {
    expect(storyProgress(curriculum.order, curriculum.ladders, metOnly(story[0] ?? ""))).toEqual([
      { ladder: curriculum.ladders.get("u01-l02"), met: 1, total: 3 },
    ]);
  });
});
