import { describe, expect, it } from "vitest";
import { nextPlayback, STOPPED, type Playback, type PlaybackEvent } from "./playback";

const run = (events: PlaybackEvent[], tracks = 3): Playback =>
  events.reduce((state, event) => nextPlayback(state, event, tracks), STOPPED);

describe("playing a story back to back", () => {
  it("plays each track in order and stops after the last", () => {
    expect(run(["play"])).toMatchObject({ status: "playing", index: 0 });
    expect(run(["play", "ended"])).toMatchObject({ status: "playing", index: 1 });
    expect(run(["play", "ended", "ended", "ended"])).toMatchObject({
      status: "stopped",
      index: 0,
    });
  });

  it("pauses on a track and resumes on the same one", () => {
    expect(run(["play", "ended", "pause"])).toMatchObject({ status: "paused", index: 1 });
    expect(run(["play", "ended", "pause", "play"])).toMatchObject({ status: "playing", index: 1 });
  });

  it("ignores a track ending while paused", () => {
    expect(run(["play", "pause", "ended"])).toMatchObject({ status: "paused", index: 0 });
  });

  it("starts over from the first track, as a new take even when already there", () => {
    const first = run(["play"]);
    const again = nextPlayback(first, "restart", 3);
    expect(again).toMatchObject({ status: "playing", index: 0 });
    expect(again.take).toBe(first.take + 1);
    expect(run(["play", "ended", "ended", "restart"])).toMatchObject({ index: 0 });
  });

  it("pauses when a sound fails, so Play tries that track again", () => {
    expect(run(["play", "ended", "failed"])).toMatchObject({ status: "paused", index: 1 });
  });

  it("stays stopped with no tracks", () => {
    expect(run(["play", "restart"], 0)).toEqual(STOPPED);
  });
});
