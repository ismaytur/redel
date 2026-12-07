import { describe, expect, it } from "vitest";
import {
  BLOCKED_MIC,
  CANNOT_RECORD,
  MIC_FAILED,
  micMessage,
  NO_MIC,
  speakReducer,
  TOO_SHORT,
  type SpeakEvent,
  type SpeakPhase,
} from "./speak.ts";

const run = (events: SpeakEvent[]): SpeakPhase =>
  events.reduce<SpeakPhase>(speakReducer, { name: "idle" });

describe("a take", () => {
  it("goes press, recording, release, ready", () => {
    expect(
      run([
        { type: "press" },
        { type: "started" },
        { type: "release" },
        { type: "recorded", size: 10 },
      ]),
    ).toEqual({ name: "ready" });
  });

  it("released before the microphone opened asks to hold again, and a late start changes nothing", () => {
    expect(run([{ type: "press" }, { type: "release" }, { type: "started" }])).toEqual({
      name: "problem",
      message: TOO_SHORT,
    });
  });

  it("with nothing recorded asks to hold again", () => {
    const events: SpeakEvent[] = [
      { type: "press" },
      { type: "started" },
      { type: "release" },
      { type: "recorded", size: 0 },
    ];
    expect(run(events)).toEqual({ name: "problem", message: TOO_SHORT });
  });

  it("refused after the let-go still says the microphone is blocked", () => {
    const error = new DOMException("no", "NotAllowedError");
    expect(run([{ type: "press" }, { type: "release" }, { type: "failed", error }])).toEqual({
      name: "problem",
      message: BLOCKED_MIC,
    });
  });

  it("ignores a second press and a release without a press", () => {
    expect(run([{ type: "press" }, { type: "started" }, { type: "press" }])).toEqual({
      name: "recording",
    });
    expect(run([{ type: "release" }])).toEqual({ name: "idle" });
  });
});

describe("a microphone that fails is said in plain words", () => {
  it.each([
    ["NotAllowedError", BLOCKED_MIC],
    ["SecurityError", BLOCKED_MIC],
    ["NotFoundError", NO_MIC],
    ["NotSupportedError", CANNOT_RECORD],
    ["NotReadableError", MIC_FAILED],
  ])("%s", (name, message) => {
    expect(micMessage(new DOMException("x", name))).toBe(message);
  });
});
