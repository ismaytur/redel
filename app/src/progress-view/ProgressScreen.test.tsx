import { cleanup, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { flagSentence, recordAnswer, recordTime } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { saveProgress } from "../progress/store";
import { appStorage, fixtureCurriculum, ladderCurriculum } from "../testing";
import { ProgressScreen } from "./ProgressScreen";
import { UnitScreen } from "./UnitScreen";

afterEach(cleanup);
const now = new Date(2027, 2, 10, 9, 0);

describe("Progress screen", () => {
  it("shows empty figures for a new learner", () => {
    render(
      <ProgressScreen
        progress={emptyProgress()}
        curriculum={fixtureCurriculum(3)}
        clock={() => now}
      />,
    );
    expect(screen.getByRole("list", { name: "Totals" }).textContent).toBe(
      "0 days in a row0 of 0 patterns met0 words met0 words known",
    );
    expect(screen.getByText("None flagged.")).toBeTruthy();
    expect(
      screen.getByRole("meter", { name: "Unit 1 learned" }).getAttribute("aria-valuemax"),
    ).toBe("3");
  });

  it("shows streak, minutes and flagged sentences with their text", () => {
    let p = recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "d");
    p = recordTime(p, "d", now, 180);
    p = flagSentence(p, "u01-l01-s02", "sounds odd", now);
    render(<ProgressScreen progress={p} curriculum={fixtureCurriculum(3)} clock={() => now} />);
    expect(screen.getByRole("list", { name: "Totals" }).textContent).toContain("1 day in a row");
    expect(screen.getByText("3 min")).toBeTruthy();
    const flagged = within(screen.getByRole("region", { name: "Flagged sentences" }));
    expect(flagged.getByText("Tere b")).toBeTruthy();
    expect(flagged.getByText("sounds odd")).toBeTruthy();
  });

  it("says the current ladder and when the course ends at the learner's pace", () => {
    render(
      <ProgressScreen
        progress={emptyProgress()}
        curriculum={ladderCurriculum()}
        clock={() => now}
      />,
    );
    expect(screen.getByText(/^Now:/).textContent).toBe("Now: Unit 1, ladder 1 of 2");
    expect(screen.getByText(/^At /).textContent).toBe(
      "At 10 a day you reach the end of unit 1 around 10 March 2027.",
    );
  });

  it("says there is no finish date at 0 a day, and when every sentence is started", () => {
    const off = emptyProgress();
    off.settings.newPerDay = { value: 0, at: now.toISOString() };
    const screenFor = (progress: typeof off) =>
      render(
        <ProgressScreen progress={progress} curriculum={fixtureCurriculum(1)} clock={() => now} />,
      );
    screenFor(off);
    expect(screen.getByText("At 0 new a day there is no finish date.")).toBeTruthy();
    cleanup();
    screenFor(recordAnswer(emptyProgress(), "u01-l01-s01", "good", now, "d"));
    expect(screen.getByText("You have started every sentence.")).toBeTruthy();
    expect(screen.queryByText(/^Now:/)).toBeNull();
  });

  it("names each unit with its title and links it to its ladders", () => {
    render(
      <ProgressScreen
        progress={emptyProgress()}
        curriculum={ladderCurriculum()}
        clock={() => now}
      />,
    );
    const link = screen.getByRole("link", { name: /Unit 1/ });
    expect(link.textContent).toContain("Unit 1 · Tere");
    expect(link.getAttribute("href")).toBe("#/progress/u01");
  });
});

describe("a unit on Progress", () => {
  const story = ["u01-l02-s01", "u01-l02-s02", "u01-l02-s03"];
  const meet = (ids: string[]) =>
    ids.reduce((p, id) => recordAnswer(p, id, "good", now, "d"), emptyProgress());
  const unit = (ids: string[]) =>
    render(<UnitScreen unit={1} progress={meet(ids)} curriculum={ladderCurriculum()} />);

  it("lists its ladders with titles and how far each is learned", () => {
    unit([]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Unit 1 · Tere");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "1. Tervitused0 of 3",
      "2. Hommik0 of 3Story: 0 of 3 sentences met",
    ]);
  });

  it("links the story once all its sentences are met", () => {
    unit(story.slice(0, 2));
    expect(screen.queryByRole("link", { name: /story/ })).toBeNull();
    cleanup();
    unit(story);
    expect(screen.getByRole("link", { name: /story/ }).getAttribute("href")).toBe(
      "#/story/u01-l02",
    );
  });

  it("opens from the app, and its story goes back to it", async () => {
    const storage = appStorage();
    saveProgress(storage, meet(story), now);
    location.hash = "#/progress/u01";
    render(<App storage={storage} clock={() => now} content={ladderCurriculum()} />);
    const link = screen.getByRole("link", { name: /story/ });
    location.hash = link.getAttribute("href") ?? "";
    dispatchEvent(new HashChangeEvent("hashchange"));
    await screen.findByRole("heading", { level: 1, name: "Hommik" });
    expect(screen.getByRole("link", { name: "Back to Unit 1" }).getAttribute("href")).toBe(
      "#/progress/u01",
    );
    location.hash = "";
  });
});
