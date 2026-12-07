import { describe, expect, it } from "vitest";
import { backFor, CARD_HASH, nextTrail } from "./back";

/** The trail after visiting each hash in turn; `session` marks those left mid-session. */
const visit = (...steps: (string | { hash: string; inSession: true })[]) =>
  steps.reduce<string[]>(
    (trail, step) =>
      typeof step === "string"
        ? nextTrail(trail, step, false)
        : nextTrail(trail, step.hash, step.inSession),
    [],
  );

describe("Back", () => {
  it("from a pattern page opened mid-session goes back to the card", () => {
    const trail = visit("#/today", { hash: "#/patterns/case-where", inSession: true });
    expect(backFor(trail)).toEqual({ href: CARD_HASH, label: "Card" });
  });

  it("from a pattern page opened from Patterns goes back to Patterns", () => {
    expect(backFor(visit("#/patterns", "#/patterns/olema"))).toEqual({
      href: "#/patterns",
      label: "Patterns",
    });
  });

  it("from a pattern page opened from Grammar at a glance goes back to it", () => {
    expect(backFor(visit("#/patterns", "#/grammar", "#/patterns/olema")).href).toBe("#/grammar");
  });

  it("from a unit goes back to Progress", () => {
    expect(backFor(visit("#/progress", "#/progress/u02"))).toEqual({
      href: "#/progress",
      label: "Progress",
    });
  });

  it("from a story goes back to Learn or to the unit it was opened from", () => {
    expect(backFor(visit("#/today", "#/story/u01-l02"))).toEqual({
      href: "#/today",
      label: "Learn",
    });
    expect(backFor(visit("#/progress", "#/progress/u01", "#/story/u01-l02"))).toEqual({
      href: "#/progress/u01",
      label: "Unit 1",
    });
  });

  it("from Help goes back to Learn or Settings", () => {
    expect(backFor(visit("#/today", "#/help")).label).toBe("Learn");
    expect(backFor(visit("#/today", "#/settings", "#/help"))).toEqual({
      href: "#/settings",
      label: "Settings",
    });
  });

  it("from Grammar at a glance goes back to Patterns or Help", () => {
    expect(backFor(visit("#/patterns", "#/grammar")).label).toBe("Patterns");
    expect(backFor(visit("#/today", "#/help", "#/grammar")).label).toBe("Help");
  });

  it("from Sounds goes back to Help or the pattern it was opened from", () => {
    expect(backFor(visit("#/help", "#/help/sounds")).label).toBe("Help");
    expect(backFor(visit("#/patterns/sounds", "#/help/sounds"))).toEqual({
      href: "#/patterns/sounds",
      label: "Pattern",
    });
  });

  it("does not count moving between Help's topics as a step", () => {
    expect(backFor(visit("#/settings", "#/help", "#/help/grades", "#/help/keys")).label).toBe(
      "Settings",
    );
  });

  it("steps back one place at a time", () => {
    const trail = visit("#/patterns", "#/grammar", "#/patterns/olema", "#/grammar");
    expect(trail).toEqual(["#/patterns", "#/grammar"]);
    expect(backFor(trail).label).toBe("Patterns");
  });

  it("from a screen opened directly goes to the screen above it", () => {
    expect(backFor(visit("#/patterns/olema")).href).toBe("#/patterns");
    expect(backFor(visit("#/grammar")).href).toBe("#/patterns");
    expect(backFor(visit("#/progress/u03")).href).toBe("#/progress");
    expect(backFor(visit("#/story/u01-l02")).href).toBe("#/today");
    expect(backFor(visit("#/help")).href).toBe("#/today");
    expect(backFor(visit("#/help/sounds")).href).toBe("#/help");
    expect(backFor(visit("#/settings")).href).toBe("#/today");
  });

  it("remembers Learn as itself when no session was going", () => {
    expect(backFor(visit("#/today", "#/patterns/olema")).href).toBe("#/today");
  });
});
