import { beforeEach, describe, expect, it } from "vitest";
import { loadAutoplay, saveAutoplay } from "./preferences.ts";

beforeEach(() => {
  localStorage.clear();
});

describe("autoplay preference", () => {
  it("is on until turned off", () => {
    expect(loadAutoplay()).toBe(true);
  });

  it("remembers off and on", () => {
    saveAutoplay(false);
    expect(loadAutoplay()).toBe(false);
    saveAutoplay(true);
    expect(loadAutoplay()).toBe(true);
  });

  it("a stored value that is not a yes or no counts as on", () => {
    localStorage.setItem("redel.autoplay", '"maybe"');
    expect(loadAutoplay()).toBe(true);
    localStorage.setItem("redel.autoplay", "{not json");
    expect(loadAutoplay()).toBe(true);
  });
});
