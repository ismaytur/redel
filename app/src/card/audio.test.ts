import { afterEach, describe, expect, it, vi } from "vitest";
import { createHtmlAudioPlayer } from "./audio.ts";

class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  playbackRate = 1;
  defaultPlaybackRate = 1;
  onended: (() => void) | null = null;
  load = vi.fn();
  pause = vi.fn();
  play = vi.fn(() => Promise.resolve());
  constructor() {
    FakeAudio.made.push(this);
  }
}

afterEach(() => {
  FakeAudio.made = [];
  vi.unstubAllGlobals();
});

describe("the browser player", () => {
  it("keeps one element, so a phone's unlock of it lasts", async () => {
    vi.stubGlobal("Audio", FakeAudio);
    const player = createHtmlAudioPlayer();
    player.prime?.();
    await player.play("/a.mp3", 1);
    await player.play("/b.mp3", 0.75);
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0]).toMatchObject({ src: "/b.mp3", playbackRate: 0.75 });
  });

  it("calls onEnd at the end of that sound only, not of one that replaced it", async () => {
    vi.stubGlobal("Audio", FakeAudio);
    const player = createHtmlAudioPlayer();
    const first = vi.fn();
    await player.play("/a.mp3", 1, first);
    await player.play("/b.mp3", 1);
    FakeAudio.made[0]?.onended?.();
    expect(first).not.toHaveBeenCalled();
    await player.play("/a.mp3", 1, first);
    FakeAudio.made[0]?.onended?.();
    expect(first).toHaveBeenCalledTimes(1);
  });
});
