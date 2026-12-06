import { cleanup, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { flagSentence, recordAnswer, recordTime } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { fixtureCurriculum } from "../testing";
import { ProgressScreen } from "./ProgressScreen";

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
      "0 days in a row0 of 0 patterns met0 words known",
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
});
