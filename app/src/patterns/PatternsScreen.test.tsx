import { cleanup, fireEvent, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { AudioPlayer } from "../card/audio";
import { buildCurriculum } from "../content/load";
import { recordAnswer } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { saveProgress } from "../progress/store";
import { appStorage } from "../testing";
import { patternsCurriculum } from "./fixture";
import { isLearned, notYetByUnit, summarisePatterns } from "./learned";

const now = new Date(2027, 2, 1, 9, 0);

/** Answers Good `times` times, which moves the sentence up that many boxes. */
function learn(id: string, times: number) {
  let p = emptyProgress();
  for (let i = 0; i < times; i++) p = recordAnswer(p, id, "good", now, "desk");
  return p;
}

const open = (hash: string, storage = appStorage()) => {
  location.hash = hash;
  return render(<App storage={storage} clock={() => now} content={patternsCurriculum} />);
};

afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("learned sentences", () => {
  it("a sentence counts as learned once it has reached Listen, not before", () => {
    expect(isLearned(learn("u01-l01-s01", 1), "u01-l01-s01")).toBe(false);
    expect(isLearned(learn("u01-l01-s01", 2), "u01-l01-s01")).toBe(true);
    expect(isLearned(emptyProgress(), "u01-l01-s01")).toBe(false);
  });

  it("lists patterns in curriculum order with their sentences and learned counts", () => {
    const summary = summarisePatterns(patternsCurriculum, learn("u01-l01-s01", 2));
    expect(summary.map((s) => [s.pattern.id, s.sentenceIds.length, s.learned])).toEqual([
      ["olema", 3, 1],
      ["case-where", 2, 0],
    ]);
  });
});

describe("Patterns list", () => {
  it("shows the met patterns with how many of their sentences are learned, the rest under Not yet", () => {
    const storage = appStorage();
    saveProgress(storage, learn("u01-l01-s01", 2), now);
    open("#/patterns", storage);
    const met = within(screen.getByRole("region", { name: "Met" }));
    expect(met.getAllByRole("link").map((a) => a.textContent)).toEqual([
      "To be1 of 3 sentences learned",
    ]);
    const rest = within(screen.getByRole("region", { name: "Not yet" }));
    expect(rest.getByRole("heading", { level: 3 }).textContent).toBe("Unit 1");
    expect(rest.getByRole("link").textContent).toBe("In, at");
  });

  it("a started sentence is enough to meet its pattern, learned or not", () => {
    const summary = summarisePatterns(patternsCurriculum, learn("u01-l02-s01", 1));
    expect(summary.map((s) => [s.pattern.id, s.met])).toEqual([
      ["olema", false],
      ["case-where", true],
    ]);
  });

  it("groups the patterns not met by the unit that introduces them, in order", () => {
    const entry = (id: string, ladder: string) => ({
      id,
      title: id,
      explanation: "x",
      kind: "P",
      ladder,
    });
    const course = buildCurriculum(
      {
        patterns: [
          entry("c", "u02-l01"),
          entry("a", "u01-l01"),
          entry("d", "u02-l02"),
          entry("b", "u01-l02"),
        ],
      },
      [],
    );
    const groups = notYetByUnit(summarisePatterns(course, emptyProgress()), course);
    expect(groups.map((g) => [g.unit, g.patterns.map((p) => p.id)])).toEqual([
      [1, ["a", "b"]],
      [2, ["c", "d"]],
    ]);
  });

  it("searches as you type, with or without ä, õ, ö, ü, and in English", () => {
    open("#/patterns");
    const box = screen.getByRole("searchbox");
    for (const query of ["käin", "kain", "school"]) {
      fireEvent.input(box, { target: { value: query } });
      const results = within(screen.getByRole("region", { name: "Search results" }));
      expect(results.getByText("1 sentence")).toBeTruthy();
      expect(results.getAllByRole("listitem")).toHaveLength(1);
    }
  });

  it("finds patterns too, and says when nothing matches", () => {
    open("#/patterns");
    const box = screen.getByRole("searchbox");
    fireEvent.input(box, { target: { value: "in, at" } });
    expect(screen.getByText("1 pattern")).toBeTruthy();
    fireEvent.input(box, { target: { value: "zzz" } });
    expect(screen.getByText("Nothing found for “zzz”.")).toBeTruthy();
  });

  it("Escape clears the search, and / jumps to it", () => {
    open("#/patterns");
    const box = screen.getByRole("searchbox");
    fireEvent.input(box, { target: { value: "kodus" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect((box as HTMLInputElement).value).toBe("");
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(box);
  });
});

describe("Pattern page", () => {
  it("shows the explanation and every sentence that uses the pattern", () => {
    open("#/patterns/olema");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("To be");
    expect(
      screen.getByText((_, el) => el?.tagName === "CODE" && el.textContent === "olen, oled"),
    ).toBeTruthy();
    const sentences = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(sentences).toHaveLength(3);
    expect(sentences[0]).toContain("Ma olen kodus.");
    expect(sentences[2]).toContain("Ta on kodus.");
  });

  it("opens a word's parts when tapped", () => {
    open("#/patterns/case-where");
    fireEvent.click(screen.getByRole("button", { name: "koolis" }));
    expect(screen.getByRole("region", { name: "Parts of koolis" })).toBeTruthy();
  });

  it("plays a sentence's audio, and offers no play button without a file", () => {
    const play = vi.fn(() => Promise.resolve());
    const player: AudioPlayer = { play, stop: vi.fn() };
    location.hash = "#/patterns/olema";
    // The screen takes the player directly; the App uses the browser's.
    render(<PatternsScreenWith player={player} />);
    const buttons = screen.getAllByRole("button", { name: /^Play:/ });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons.at(0) ?? document.body);
    expect(play).toHaveBeenCalledWith("/audio/u01-l01-s01.mp3", 1);
  });

  it("links each sentence to its other patterns", () => {
    open("#/patterns/olema");
    const row = screen.getAllByRole("listitem").at(2) ?? document.body;
    expect(within(row).getByRole("link", { name: "In, at" }).getAttribute("href")).toBe(
      "#/patterns/case-where",
    );
  });

  it("an unknown pattern says so and links back", () => {
    open("#/patterns/nope");
    expect(screen.getByText("There is no such pattern.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Patterns" }).getAttribute("href")).toBe(
      "#/patterns",
    );
  });

  it("following a pattern link in the app opens its page", () => {
    open("#/patterns");
    fireEvent.click(screen.getByRole("link", { name: /^In, at/ }));
    location.hash = "#/patterns/case-where";
    dispatchEvent(new HashChangeEvent("hashchange"));
    return screen.findByRole("heading", { level: 1, name: "In, at" });
  });
});

import { PatternsScreen } from "./PatternsScreen";
function PatternsScreenWith({ player }: { player: AudioPlayer }) {
  return (
    <PatternsScreen
      progress={emptyProgress()}
      curriculum={patternsCurriculum}
      patternId="olema"
      player={player}
    />
  );
}
