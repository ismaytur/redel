import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sentence } from "../content/schema.ts";
import type { Mode } from "../srs/schedule.ts";
import type { AudioPlayer } from "./audio.ts";
import type { Recorder, Take } from "./recorder.ts";
import { SentenceCard, type SentenceCardProps } from "./SentenceCard.tsx";
import { BLOCKED_MIC, NO_MIC, TOO_SHORT } from "./speak.ts";
import { saveAutoplay } from "./preferences.ts";

const sentence: Sentence = {
  id: "u01-l01-s03",
  et: "Tere.",
  en: "Hello.",
  words: [{ text: "Tere", base: "tere", parts: [{ text: "Tere", meaning: "hello" }] }],
  patterns: [],
  audio: "voice.mp3",
};

class FakePlayer implements AudioPlayer {
  played: { url: string; speed: number }[] = [];
  end: (() => void) | undefined;
  failWith: Error | undefined;
  stopped = 0;
  primed = 0;
  play(url: string, speed: number, onEnd?: () => void): Promise<void> {
    this.played.push({ url, speed });
    this.end = onEnd;
    return this.failWith ? Promise.reject(this.failWith) : Promise.resolve();
  }
  stop(): void {
    this.stopped++;
  }
  prime(): void {
    this.primed++;
  }
}

class FakeRecorder implements Recorder {
  starts = 0;
  stops = 0;
  cancels = 0;
  failWith: Error | undefined;
  start(): Promise<Take> {
    this.starts++;
    if (this.failWith) return Promise.reject(this.failWith);
    return Promise.resolve({
      stop: () => {
        this.stops++;
        return Promise.resolve(new Blob(["me"]));
      },
      cancel: () => {
        this.cancels++;
      },
    });
  }
}

let player: FakePlayer;
let recorder: FakeRecorder;
let urls: number;
let revoked: string[];

function show(mode: Mode = "read", props: Partial<SentenceCardProps> = {}) {
  return render(
    <SentenceCard
      sentence={sentence}
      mode={mode}
      player={player}
      recorder={recorder}
      audioUrl={() => "/audio/voice.mp3"}
      onGrade={vi.fn()}
      onFlag={vi.fn()}
      {...props}
    />,
  );
}

const hold = () => screen.getByRole("button", { name: /Hold to speak/ });
const says = (text: string) =>
  waitFor(() => {
    expect(screen.getByText(text)).toBeTruthy();
  });
const down = () => fireEvent.pointerDown(hold(), { button: 0 });
const up = () => fireEvent.pointerUp(document.body);
const recording = () => says("Recording. Release when you have said it.");
const played = () => player.played.map((p) => p.url);

beforeEach(() => {
  localStorage.clear();
  saveAutoplay(false);
  player = new FakePlayer();
  recorder = new FakeRecorder();
  urls = 0;
  revoked = [];
  URL.createObjectURL = vi.fn(() => `blob:${String(++urls)}`);
  URL.revokeObjectURL = vi.fn((url: string) => revoked.push(url));
});
// A closed card's effects are cleaned up a moment later; wait, so they don't leak into the next test.
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 50));
});

describe("Speak", () => {
  it("records while held and on release plays the recording, then the voice", async () => {
    show("read", { speed: 0.75 });
    down();
    await recording();
    expect(player.stopped).toBeGreaterThan(0);
    up();
    expect(player.primed).toBe(1);
    await says("Your recording, then the voice.");
    expect(played()).toEqual(["blob:1"]);
    player.end?.();
    expect(player.played.at(-1)).toEqual({ url: "/audio/voice.mp3", speed: 0.75 });
  });

  it("records while the s key is held", async () => {
    show();
    fireEvent.keyDown(document.body, { key: "s" });
    await recording();
    fireEvent.keyDown(document.body, { key: "s", repeat: true });
    fireEvent.keyUp(document.body, { key: "s" });
    await waitFor(() => {
      expect(played()).toEqual(["blob:1"]);
    });
    expect(recorder.starts).toBe(1);
  });

  it("does not record while s is typed into the flag note", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Flag this sentence" }));
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "s" });
    expect(recorder.starts).toBe(0);
  });

  it("says nothing of a voice cut off by the recording", async () => {
    saveAutoplay(true);
    player.failWith = new DOMException("cut", "AbortError");
    show();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("is on a Listen card before the text shows", () => {
    show("listen");
    expect(hold()).toBeTruthy();
  });

  const showAnswer = () => fireEvent.click(screen.getByRole("button", { name: /Show answer/ }));

  it("records in Recall before the answer, and plays nothing until it shows", async () => {
    show("recall", { speed: 0.75 });
    down();
    await recording();
    up();
    await says("Recorded. Show the answer to hear it.");
    expect(played()).toEqual([]);
    expect(screen.queryByRole("button", { name: "Hear again" })).toBeNull();
    showAnswer();
    expect(screen.getByText("Tere")).toBeTruthy();
    expect(played()).toEqual(["blob:1"]);
    player.end?.();
    expect(player.played.at(-1)).toEqual({ url: "/audio/voice.mp3", speed: 0.75 });
  });

  it("plays the take, not the voice first, when sound plays by itself in Recall", async () => {
    saveAutoplay(true);
    show("recall");
    down();
    await recording();
    up();
    await says("Recorded. Show the answer to hear it.");
    showAnswer();
    expect(played()).toEqual(["blob:1"]);
  });

  it("plays the voice alone on a Recall answer with no take", () => {
    saveAutoplay(true);
    show("recall");
    showAnswer();
    expect(played()).toEqual(["/audio/voice.mp3"]);
  });

  it("plays a take cut short by showing the answer once it is saved", async () => {
    show("recall");
    down();
    await recording();
    showAnswer();
    await waitFor(() => {
      expect(played()).toEqual(["blob:1"]);
    });
  });

  it("records with the s key in Recall before the answer, outside the text field", async () => {
    show("recall");
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "s" });
    expect(recorder.starts).toBe(0);
    fireEvent.keyDown(document.body, { key: "s" });
    await recording();
    expect(screen.queryByRole("button", { name: /Replay/ })).toBeNull();
  });

  it("with no audio file plays only the recording", async () => {
    show("read", { audioUrl: () => undefined });
    down();
    await recording();
    up();
    await says("Your recording. It has no voice yet.");
    player.end?.();
    expect(played()).toEqual(["blob:1"]);
  });

  it("offers Hear again, which is the way on when the browser holds the sound back", async () => {
    show();
    player.failWith = new DOMException("no", "NotAllowedError");
    down();
    await recording();
    up();
    await says("The browser held the sound back. Tap Hear again.");
    player.failWith = undefined;
    fireEvent.click(screen.getByRole("button", { name: "Hear again" }));
    expect(played()).toEqual(["blob:1", "blob:1"]);
  });

  it("revokes the old recording on a new take and the last one when the card closes", async () => {
    const view = show();
    for (let take = 0; take < 2; take++) {
      down();
      await recording();
      up();
      await says("Your recording, then the voice.");
    }
    expect(revoked).toEqual(["blob:1"]);
    view.unmount();
    await waitFor(() => {
      expect(revoked).toEqual(["blob:1", "blob:2"]);
    });
  });

  it("frees the microphone when the card closes mid-recording, and keeps nothing", async () => {
    const view = show();
    down();
    await recording();
    view.unmount();
    await waitFor(() => {
      expect(recorder.cancels).toBe(1);
    });
    expect(urls).toBe(0);
  });

  it("frees a microphone that opens after the press was let go", async () => {
    show();
    down();
    up();
    await says(TOO_SHORT);
    expect(recorder.cancels).toBe(1);
  });

  it("ends the take when the window is left", async () => {
    show();
    down();
    await recording();
    fireEvent.blur(window);
    await says("Your recording, then the voice.");
    expect(recorder.stops).toBe(1);
  });

  it("says the microphone is blocked even when refused after the let-go", async () => {
    recorder.failWith = new DOMException("no", "NotAllowedError");
    show();
    down();
    up();
    await says(BLOCKED_MIC);
  });

  it.each([
    ["NotAllowedError", BLOCKED_MIC],
    ["NotFoundError", NO_MIC],
  ])("says plainly when the microphone gives %s", async (name, message) => {
    recorder.failWith = new DOMException("no", name);
    show();
    down();
    await says(message);
  });
});
