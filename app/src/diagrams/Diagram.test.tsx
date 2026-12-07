import { cleanup, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import patterns from "../../../content/patterns.json";
import { buildCurriculum } from "../content/load";
import { DIAGRAMS, PatternsFile } from "../content/schema";
import { emptyProgress } from "../progress/schema";
import { PatternsScreen } from "../patterns/PatternsScreen";
import { Diagram } from "./Diagram";
import { handAngles } from "./hands";

afterEach(cleanup);

const named = PatternsFile.parse(patterns).patterns.filter((p) => p.diagram);

describe("diagrams", () => {
  it.each(DIAGRAMS)("%s renders as a drawing with a text alternative", (name) => {
    render(<Diagram name={name} />);
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("aria-label")?.length).toBeGreaterThan(40);
    expect(svg.querySelectorAll("text").length).toBeGreaterThan(0);
  });

  it("are named by the place-case and clock patterns", () => {
    expect(Object.fromEntries(named.map((p) => [p.id, p.diagram]))).toEqual({
      "case-where": "place-cases",
      "case-motion": "place-cases",
      clock: "clock",
    });
  });

  it.each(named)("appears on the $id pattern's page", (pattern) => {
    const curriculum = buildCurriculum({ patterns: [pattern] }, []);
    render(
      <PatternsScreen progress={emptyProgress()} curriculum={curriculum} patternId={pattern.id} />,
    );
    expect(screen.getByRole("img")).toBeTruthy();
  });

  it("show all six place endings with their meanings", () => {
    render(<Diagram name="place-cases" />);
    const svg = screen.getByRole("img");
    const shown = [...svg.querySelectorAll("g")].map((g) =>
      [...g.querySelectorAll("text")].slice(0, 2).map((t) => t.textContent),
    );
    expect(shown).toEqual([
      ["-sse", "into"],
      ["-s", "in"],
      ["-st", "out of"],
      ["-le", "onto"],
      ["-l", "on"],
      ["-lt", "off"],
    ]);
  });

  it("set pool kolm at 2:30 and veerand kolm at 2:15", () => {
    expect(handAngles(2, 30)).toEqual({ hour: 75, minute: 180 });
    expect(handAngles(2, 15)).toEqual({ hour: 67.5, minute: 90 });
    render(<Diagram name="clock" />);
    const svg = screen.getByRole("img");
    const hands = (name: string) =>
      [...svg.querySelectorAll(`[data-hand="${name}"]`)].map((line) => {
        const x = Number(line.getAttribute("x2"));
        const y = Number(line.getAttribute("y2"));
        return (Math.atan2(x, -y) * 180) / Math.PI;
      });
    // The faces in order: pool kolm, then veerand kolm.
    expect(hands("hour").map((a) => Math.round(a * 10) / 10)).toEqual([75, 67.5]);
    expect(hands("minute").map((a) => Math.round(a))).toEqual([180, 90]);
    const label = svg.getAttribute("aria-label");
    expect(label).toContain("pool kolm is 2:30");
    expect(label).toContain("veerand kolm is 2:15");
  });
});
