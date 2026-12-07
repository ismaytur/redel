// The Sounds page: its content, its sound and its links.
import { existsSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { audioNames } from "../../plugins/content";
import { App } from "../App";
import { contentAudioUrl, type AudioPlayer } from "../card/audio";
import { sounds } from "../content/sounds";
import { PatternsScreen } from "../patterns/PatternsScreen";
import { emptyProgress } from "../progress/schema";
import { appStorage, fixtureCurriculum } from "../testing";
import { SoundsPage } from "./SoundsPage";

const contentDir = `${process.cwd()}/../content`;
const pairs = sounds.groups.flatMap((g) => g.pairs);
const items = pairs.flatMap((p) => p.items);

afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("the Sounds page", () => {
  it("covers õ, ä, ö, ü and length in about 20 pairs", () => {
    expect(sounds.groups.slice(0, 4).map((g) => g.title)).toEqual(["õ", "ä", "ö", "ü"]);
    expect(pairs.length).toBeGreaterThanOrEqual(18);
  });

  it("every pair has both sounds, as different files that exist", () => {
    for (const pair of pairs) {
      const files = pair.items.map((i) => i.audio ?? "");
      expect(new Set(files).size, pair.id).toBe(pair.items.length);
      for (const file of files)
        expect(existsSync(`${contentDir}/audio/${file}`), pair.id).toBe(true);
    }
  });

  it("works offline: every sound is in the list the app downloads", () => {
    const offline = new Set(audioNames(contentDir));
    for (const item of items) expect(offline.has(item.audio ?? ""), item.et).toBe(true);
  });

  it("plays each word's own file and says so when it can't", async () => {
    const play = vi.fn<AudioPlayer["play"]>().mockRejectedValue(new Error("no"));
    render(<SoundsPage player={{ play, stop: () => undefined }} />);
    const buttons = screen.getAllByRole("button", { name: /^Play: / });
    expect(buttons).toHaveLength(items.length);
    const [first] = buttons;
    if (!first) throw new Error("no button");
    fireEvent.click(first);
    expect(play).toHaveBeenCalledWith(contentAudioUrl({ id: "", audio: items[0]?.audio }), 1);
    expect((await screen.findByRole("status")).textContent).toBe("The sound would not play.");
  });

  it("opens at #/help/sounds, and Help links to it", () => {
    location.hash = "#/help";
    render(<App storage={appStorage()} content={fixtureCurriculum(1)} />);
    const link = screen.getByRole("link", { name: /^Hear õ, ä, ö, ü/ });
    expect(link.getAttribute("href")).toBe("#/help/sounds");
    cleanup();
    location.hash = "#/help/sounds";
    render(<App storage={appStorage()} content={fixtureCurriculum(1)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sounds of Estonian");
  });

  it("is linked from the Reading aloud pattern page, and no other", () => {
    const curriculum = fixtureCurriculum(1);
    const patterns = new Map(curriculum.patterns);
    for (const id of ["sounds", "olema"])
      patterns.set(id, { id, title: id, explanation: id, kind: "P", ladder: "u01-l01" });
    const page = (patternId: string) => (
      <PatternsScreen
        progress={emptyProgress()}
        curriculum={{ ...curriculum, patterns }}
        patternId={patternId}
      />
    );
    const link = () => screen.queryByRole("link", { name: /^Hear the sounds of Estonian/ });
    const view = render(page("sounds"));
    expect(link()?.getAttribute("href")).toBe("#/help/sounds");
    view.rerender(page("olema"));
    expect(link()).toBeNull();
  });
});
