import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { AudioPlayer, AudioUrl } from "../card/audio";
import type { Curriculum } from "../content/load";
import { recordAnswer } from "../progress/record";
import { emptyProgress } from "../progress/schema";
import { loadProgress, PROGRESS_KEY, saveProgress } from "../progress/store";
import type { UpdateWatch } from "../pwa/offers";
import { ladderCurriculum, memoryStorage } from "../testing";
import { StoryScreen } from "./StoryScreen";

// jsdom does not lay out, so it has no scrolling; the page asks for it while playing.
beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  location.hash = "";
});

const curriculum = ladderCurriculum();
const url = (n: number) => `/audio/u01-l02-s0${String(n)}.mp3`;

/** A player that remembers what it was asked to play; `end()` finishes the latest sound. */
function fakePlayer() {
  const played: string[] = [];
  let onEnd: (() => void) | undefined;
  const play = vi.fn((file: string, _speed: number, ended?: () => void) => {
    played.push(file);
    onEnd = ended;
    return Promise.resolve();
  });
  const stop = vi.fn(() => {
    onEnd = undefined;
  });
  const player: AudioPlayer = { play, stop };
  const end = () =>
    act(() => {
      const ended = onEnd;
      onEnd = undefined;
      ended?.();
    });
  return { player, play, stop, played, end };
}

const show = (
  player: AudioPlayer,
  options: { audioUrl?: AudioUrl; content?: Curriculum; ladderId?: string } = {},
) => {
  const content = options.content ?? curriculum;
  return render(
    <StoryScreen
      ladderId={options.ladderId ?? "u01-l02"}
      curriculum={content}
      need={(_units, then) => then?.(content)}
      loadFailed={false}
      back={{ href: "#/today", label: "Today" }}
      player={player}
      audioUrl={options.audioUrl}
    />,
  );
};
const button = (name: RegExp | string) => screen.getByRole("button", { name });

describe("the story page", () => {
  it("shows the story's title and all its sentences as one text", () => {
    show(fakePlayer().player);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hommik");
    expect(screen.getByText(/^Unit 1/).textContent).toBe("Unit 1 · Tere · story");
    const texts = document.querySelectorAll(".story-text");
    expect(texts).toHaveLength(1);
    expect(texts[0]?.textContent.trim()).toBe("Mari ärkab. Mari joob kohvi. Mari läheb.");
  });

  it("hides the English until asked", () => {
    show(fakePlayer().player);
    expect(screen.queryByText("Mari drinks coffee.")).toBeNull();
    fireEvent.click(button("Show English"));
    expect(screen.getByText("Mari drinks coffee.")).toBeTruthy();
    fireEvent.click(button("Hide English"));
    expect(screen.queryByText("Mari drinks coffee.")).toBeNull();
  });

  it("opens a word's parts when tapped, and closes them on a second tap", () => {
    show(fakePlayer().player);
    fireEvent.click(button("kohvi"));
    expect(screen.getByRole("region", { name: "Parts of kohvi" })).toBeTruthy();
    fireEvent.click(button("kohvi"));
    expect(screen.queryByRole("region", { name: "Parts of kohvi" })).toBeNull();
  });

  it("plays the sentences' sound files back to back, in the story's order", async () => {
    const { player, played, end } = fakePlayer();
    show(player);
    fireEvent.click(button(/^Play/));
    await end();
    await end();
    expect(played).toEqual([url(1), url(2), url(3)]);
    await end();
    expect(played).toHaveLength(3);
    expect(button(/^Play/)).toBeTruthy();
  });

  it("marks the sentence that is playing", async () => {
    const { player, end } = fakePlayer();
    show(player);
    fireEvent.click(button(/^Play/));
    await end();
    const current = document.querySelector('[aria-current="true"]');
    expect(current?.textContent.trim()).toBe("Mari joob kohvi.");
  });

  it("keeps the sentence playing on screen", async () => {
    const scrolled: (string | null)[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.textContent.trim());
    };
    const { player, end } = fakePlayer();
    show(player);
    fireEvent.click(button(/^Play/));
    await end();
    expect(scrolled).toEqual(["Mari ärkab.", "Mari joob kohvi."]);
  });

  it("pauses, and resumes on the same sentence", async () => {
    const { player, stop, played, end } = fakePlayer();
    show(player);
    fireEvent.click(button(/^Play/));
    await end();
    fireEvent.click(button(/^Pause/));
    expect(stop).toHaveBeenCalled();
    await end(); // a pause leaves nothing to end
    fireEvent.click(button(/^Resume/));
    expect(played).toEqual([url(1), url(2), url(2)]);
  });

  it("starts over from the first sentence", async () => {
    const { player, played, end } = fakePlayer();
    show(player);
    fireEvent.click(button(/^Play/));
    await end();
    fireEvent.click(button(/^From the start/));
    expect(played).toEqual([url(1), url(2), url(1)]);
  });

  it("plays with the keys: space plays and pauses, r starts over", async () => {
    const { player, played } = fakePlayer();
    show(player);
    await act(() => {
      fireEvent.keyDown(document.body, { key: " " });
    });
    expect(played).toEqual([url(1)]);
    await act(() => {
      fireEvent.keyDown(document.body, { key: " " });
    });
    expect(button(/^Resume/)).toBeTruthy();
    await act(() => {
      fireEvent.keyDown(document.body, { key: "r" });
    });
    expect(played).toEqual([url(1), url(1)]);
  });

  it("skips a sentence that has no sound", async () => {
    const { player, played, end } = fakePlayer();
    show(player, {
      audioUrl: (s) => (s.id === "u01-l02-s02" ? undefined : `/audio/${s.id}.mp3`),
    });
    fireEvent.click(button(/^Play/));
    await end();
    expect(played).toEqual([url(1), url(3)]);
  });

  it("says so when the browser holds the sound back, and Play tries the same sentence", async () => {
    const { player, play, played } = fakePlayer();
    play.mockImplementationOnce((file) => {
      played.push(file);
      return Promise.reject(new DOMException("no", "NotAllowedError"));
    });
    show(player);
    fireEvent.click(button(/^Play/));
    expect(await screen.findByText(/held the sound back/)).toBeTruthy();
    fireEvent.click(button(/^Resume/));
    expect(played).toEqual([url(1), url(1)]);
  });

  it("stops the sound when the page closes", async () => {
    const { player, stop } = fakePlayer();
    const { unmount } = show(player);
    fireEvent.click(button(/^Play/));
    stop.mockClear();
    unmount();
    await waitFor(() => {
      expect(stop).toHaveBeenCalled();
    });
  });

  it("says so for a ladder that is not there", () => {
    show(fakePlayer().player, { ladderId: "u09-l01" });
    expect(screen.getByText("There is no such story.")).toBeTruthy();
  });
});

describe("the story page in the app", () => {
  const met = () => {
    let p = emptyProgress();
    const at = new Date(2027, 2, 1, 9, 0);
    for (const id of ["u01-l02-s01", "u01-l02-s02", "u01-l02-s03"])
      p = recordAnswer(p, id, "good", at, "phone");
    return p;
  };

  it("opens from its address, and reading it changes no progress", () => {
    const storage = memoryStorage();
    const now = new Date(2027, 2, 2, 9, 0);
    saveProgress(storage, met(), now);
    const before = storage.items.get(PROGRESS_KEY);
    location.hash = "#/story/u01-l02";
    render(<App storage={storage} clock={() => now} content={curriculum} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hommik");
    fireEvent.click(button("Show English"));
    fireEvent.click(button("kohvi"));
    expect(storage.items.get(PROGRESS_KEY)).toBe(before);
    expect(loadProgress(storage, now).progress.schedules).toEqual(met().schedules);
  });

  it("goes back to the tab it was opened from", async () => {
    location.hash = "#/progress";
    render(<App storage={memoryStorage()} content={curriculum} />);
    await act(() => {
      location.hash = "#/story/u01-l02";
      dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.getByRole("link", { name: "← Progress" }).getAttribute("href")).toBe(
      "#/progress",
    );
    expect(screen.getByRole("link", { name: "Progress" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("holds a new version back while a story is open, and applies it after", async () => {
    const apply = vi.fn();
    const update: UpdateWatch = (tell) => {
      tell({ kind: "ready", apply });
      return () => undefined;
    };
    location.hash = "#/story/u01-l02";
    render(<App storage={memoryStorage()} content={curriculum} update={update} />);
    expect(apply).not.toHaveBeenCalled();
    await act(() => {
      location.hash = "#/today";
      dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(apply).toHaveBeenCalledOnce();
  });
});
