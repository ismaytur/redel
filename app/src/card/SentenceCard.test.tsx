import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KeyForms, Sentence } from "../content/schema.ts";
import type { Mode, Schedule } from "../srs/schedule.ts";
import type { AudioPlayer } from "./audio.ts";
import { SentenceCard, type SentenceCardProps } from "./SentenceCard.tsx";
import { saveAutoplay } from "./preferences.ts";

const sentence: Sentence = {
  id: "u01-l01-s03",
  et: "Ma käin koolis.",
  en: "I go to school.",
  words: [
    { text: "Ma", base: "mina", parts: [{ text: "Ma", meaning: "I" }] },
    {
      text: "käin",
      base: "käima",
      parts: [
        { text: "käi", meaning: "go" },
        { text: "n", meaning: "I", label: ["1sg"] },
      ],
    },
    {
      text: "koolis",
      base: "kool",
      parts: [
        { text: "kooli", meaning: "school" },
        { text: "s", meaning: "in (inessive)", label: ["in"] },
      ],
    },
  ],
  patterns: ["present", "case-where"],
  notes: [{ pattern: "case-where", text: "-s = in, on the genitive stem: kooli-s." }],
  audio: "u01-l01-s03.mp3",
};
const withoutNote: Sentence = { ...sentence, id: "u01-l01-s04", notes: [] };
const patterns = new Map([["case-where", { title: "In, at" }]]);
const box4: Schedule = {
  box: 4,
  due: "2027-03-01",
  lastReviewed: "2027-02-01T08:00:00.000Z",
  lapses: 0,
};

class FakePlayer implements AudioPlayer {
  played: { url: string; speed: number }[] = [];
  stopped = 0;
  failWith: Error | undefined;
  play(url: string, speed: number): Promise<void> {
    this.played.push({ url, speed });
    return this.failWith ? Promise.reject(this.failWith) : Promise.resolve();
  }
  stop(): void {
    this.stopped++;
  }
}

let player: FakePlayer;
let onGrade: ReturnType<typeof vi.fn<(grade: string) => void>>;
let onFlag: ReturnType<typeof vi.fn<(note: string) => void>>;

function show(mode: Mode, props: Partial<SentenceCardProps> = {}) {
  return render(
    <SentenceCard
      sentence={sentence}
      mode={mode}
      patterns={patterns}
      audioUrl={(s) => (s.audio === undefined ? undefined : `/audio/${s.audio}`)}
      player={player}
      onGrade={onGrade}
      onFlag={onFlag}
      {...props}
    />,
  );
}

const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.body, { key: k, ...init });
const button = (name: RegExp | string) => screen.getByRole("button", { name });

beforeEach(() => {
  localStorage.clear();
  player = new FakePlayer();
  onGrade = vi.fn<(grade: string) => void>();
  onFlag = vi.fn<(note: string) => void>();
});
afterEach(cleanup);

describe("Read", () => {
  it("shows the Estonian large and the English below, every word a button", () => {
    show("read");
    expect(screen.getByText("Ma", { selector: "button" })).toBeTruthy();
    expect(screen.getByText("koolis", { selector: "button" })).toBeTruthy();
    expect(screen.getByText("I go to school.")).toBeTruthy();
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
  });

  it("tapping a word opens its base and each part with its meaning, tapping again closes it", () => {
    show("read");
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    const parts = screen.getByRole("region", { name: "Parts of koolis" });
    expect(parts.textContent).toContain("base kool");
    expect(parts.textContent).toContain("kooli = school");
    expect(parts.textContent).toContain("-s = in");
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    expect(screen.queryByRole("region", { name: "Parts of koolis" })).toBeNull();
  });

  it("shows a noun's and a verb's key forms in its parts, in place of the base", () => {
    const forms = new Map<string, KeyForms>([
      ["kool", ["kool", "kooli", "kooli"]],
      ["käima", ["käima", "käia", "käin"]],
    ]);
    show("read", { forms });
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    const noun = screen.getByRole("region", { name: "Parts of koolis" });
    expect(noun.textContent).toContain("Key forms: kool, kooli, kooli");
    expect(noun.textContent).not.toContain("base kool");
    fireEvent.click(screen.getByText("käin", { selector: "button" }));
    const verb = screen.getByRole("region", { name: "Parts of käin" });
    expect(verb.textContent).toContain("Key forms: käima, käia, käin");
    fireEvent.click(screen.getByText("Ma", { selector: "button" }));
    expect(screen.getByRole("region", { name: "Parts of Ma" }).textContent).not.toContain(
      "Key forms",
    );
  });

  it("shows a word's own key forms where its base has two senses", () => {
    const forms = new Map<string, KeyForms>([
      ["kool", ["kool", "kooli", "kooli"]],
      ["kool koolis", ["kool", "koola", "koola"]],
    ]);
    show("read", { forms });
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    expect(screen.getByRole("region", { name: "Parts of koolis" }).textContent).toContain(
      "Key forms: kool, koola, koola",
    );
  });

  it("links a part in a fixed phrase only to a pattern the sentence uses", () => {
    const phrase: Sentence = {
      ...sentence,
      words: sentence.words.map((w) => (w.text === "koolis" ? { ...w, phrase: "koolis" } : w)),
    };
    show("read", { sentence: { ...phrase, patterns: ["present"] } });
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    expect(screen.queryByRole("link", { name: /^in \(inessive\)/ })).toBeNull();
    expect(screen.getByRole("region", { name: "Parts of koolis" }).textContent).toContain(
      "-s = in (inessive)",
    );
  });

  it("links each labelled part to the pattern page that explains it", () => {
    show("read", { patternHref: (id) => `#/p/${id}` });
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    const link = screen.getByRole("link", { name: "in (inessive), pattern: In, at" });
    expect(link.getAttribute("href")).toBe("#/p/case-where");
    expect(link.textContent).toBe("in (inessive)");
    // The stem carries no grammar: no link.
    expect(screen.queryByRole("link", { name: /^school/ })).toBeNull();
    fireEvent.click(screen.getByText("käin", { selector: "button" }));
    expect(screen.getByRole("link", { name: "I, pattern: present" }).getAttribute("href")).toBe(
      "#/p/present",
    );
  });

  it("opens a part's or a note's pattern in place when the host asks, without following the link", () => {
    const opened: string[] = [];
    show("read", {
      onPattern: (id) => {
        opened.push(id);
      },
    });
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    const part = screen.getByRole("link", { name: "in (inessive), pattern: In, at" });
    // fireEvent returns false when the default (following the link) was prevented.
    expect(fireEvent.click(part)).toBe(false);
    expect(fireEvent.click(screen.getByRole("link", { name: "New pattern: In, at" }))).toBe(false);
    expect(opened).toEqual(["case-where", "case-where"]);
  });

  it("opens without its sound when told to be quiet; Replay still plays it", () => {
    show("listen", { quiet: true });
    expect(player.played).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /Replay/ }));
    expect(player.played).toHaveLength(1);
  });

  it("opens with its text showing when told it was revealed", () => {
    show("listen", { revealed: true });
    expect(screen.queryByRole("button", { name: /Show text/ })).toBeNull();
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
  });

  it("takes no keys while something is open over it", () => {
    show("read", { paused: true });
    fireEvent.keyDown(window, { key: "2" });
    expect(onGrade).not.toHaveBeenCalled();
  });

  it("shows a part's note, a name and a fixed phrase in the parts", () => {
    const odd: Sentence = {
      ...sentence,
      words: [
        {
          text: "Ma",
          base: "mina",
          parts: [{ text: "Ma", meaning: "I", note: "irregular" }],
          name: true,
          phrase: "mis on",
        },
        ...sentence.words.slice(1),
      ],
    };
    show("read", { sentence: odd });
    fireEvent.click(screen.getByText("Ma", { selector: "button" }));
    const parts = screen.getByRole("region", { name: "Parts of Ma" });
    expect(parts.textContent).toContain("Ma = I (irregular)");
    expect(parts.textContent).toContain("A name.");
    expect(parts.textContent).toContain("Part of the phrase “mis on”.");
  });

  it("plays the audio once on opening, at normal speed", () => {
    show("read");
    expect(player.played).toEqual([{ url: "/audio/u01-l01-s03.mp3", speed: 1 }]);
  });

  it("does not play by itself once the learner turns the sound off, and remembers that", () => {
    show("read");
    fireEvent.click(screen.getByLabelText("Play sound by itself"));
    cleanup();
    player.played = [];
    show("read");
    expect(player.played).toEqual([]);
    expect(screen.getByLabelText<HTMLInputElement>("Play sound by itself").checked).toBe(false);
  });

  it("plays by itself when no choice was made yet", () => {
    saveAutoplay(true);
    show("read");
    expect(player.played).toHaveLength(1);
  });

  it("Replay plays again at normal speed, Slow at 0.75, and r is Replay", () => {
    show("read");
    player.played = [];
    fireEvent.click(button(/^Replay/));
    fireEvent.click(button(/Slow/));
    key("r");
    expect(player.played.map((p) => p.speed)).toEqual([1, 0.75, 1]);
  });

  it("stops the sound when the card goes away", async () => {
    show("read");
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(player.stopped).toBeGreaterThan(0);
  });

  it("the sentence that first uses a pattern shows its note with a link to the pattern", () => {
    show("read");
    const link = screen.getByRole("link", { name: "New pattern: In, at" });
    expect(link.getAttribute("href")).toBe("#/patterns/case-where");
    expect(document.querySelector(".notes")?.textContent).toContain(
      "-s = in, on the genitive stem",
    );
  });

  it("calls a pattern new only on the sentence's first day", () => {
    show("read", { firstDay: false });
    expect(screen.getByRole("link", { name: "Pattern: In, at" })).toBeTruthy();
  });

  it("a sentence without a note shows no note box", () => {
    show("read", { sentence: withoutNote });
    expect(document.querySelector(".notes")).toBeNull();
  });

  it("with no audio file it says so plainly and works without sound", () => {
    show("read", { audioUrl: () => undefined });
    expect(screen.getByText("There is no sound for this sentence yet.")).toBeTruthy();
    expect(player.played).toEqual([]);
    expect((button(/^Replay/) as HTMLButtonElement).disabled).toBe(true);
    key("r");
    expect(player.played).toEqual([]);
    key("2");
    expect(onGrade).toHaveBeenCalledWith("good");
  });

  it("says so when the browser holds the sound back, and Replay still works", async () => {
    player.failWith = new DOMException("blocked", "NotAllowedError");
    show("read");
    expect(await screen.findByText(/browser held the sound back/)).toBeTruthy();
    player.failWith = undefined;
    fireEvent.click(button(/^Replay/));
    expect(screen.queryByText(/browser held the sound back/)).toBeNull();
  });

  it("says so when the file will not play", async () => {
    player.failWith = new Error("404");
    show("read");
    expect(await screen.findByText(/sound would not play/)).toBeTruthy();
  });

  it("offers the grades at once, and no text input", () => {
    show("read");
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
    expect(document.querySelector("input[type=text]")).toBeNull();
  });
});

describe("grade buttons", () => {
  it("show the next interval: a new sentence is today, 1 day, 3 days", () => {
    show("read");
    expect(button(/^Again/).textContent).toContain("today");
    expect(button(/^Good/).textContent).toContain("1 day");
    expect(button(/^Easy/).textContent).toContain("3 days");
  });

  it("show the next interval from the sentence's box", () => {
    show("recall", { schedule: box4 });
    key(" ");
    expect(button(/^Again/).textContent).toContain("today");
    expect(button(/^Good/).textContent).toContain("5 weeks");
    expect(button(/^Easy/).textContent).toContain("2 months");
  });

  it("tapping reports the grade", () => {
    show("read");
    fireEvent.click(button(/^Again/));
    fireEvent.click(button(/^Good/));
    fireEvent.click(button(/^Easy/));
    expect(onGrade.mock.calls.map((c) => c[0])).toEqual(["again", "good", "easy"]);
  });

  it("keys 1, 2, 3 report Again, Good, Easy", () => {
    show("read");
    key("1");
    key("2");
    key("3");
    expect(onGrade.mock.calls.map((c) => c[0])).toEqual(["again", "good", "easy"]);
  });

  it("space reports Good once the card is open to grade", () => {
    show("read");
    key(" ");
    expect(onGrade).toHaveBeenCalledWith("good");
  });

  it("keys with ctrl, cmd or alt held are left to the browser", () => {
    show("read");
    key("1", { ctrlKey: true });
    key("2", { metaKey: true });
    key("3", { altKey: true });
    key("r", { metaKey: true });
    expect(onGrade).not.toHaveBeenCalled();
    expect(player.played).toHaveLength(1);
  });

  it("space on a focused grade button is that button's own, not Good", () => {
    show("read");
    const again = button(/^Again/);
    again.focus();
    fireEvent.keyDown(again, { key: " " });
    expect(onGrade).not.toHaveBeenCalled();
  });
});

describe("Listen", () => {
  it("plays the audio first and hides the text and the English", () => {
    show("listen");
    expect(player.played).toHaveLength(1);
    expect(screen.queryByText("I go to school.")).toBeNull();
    expect(document.querySelector(".card-et")).toBeNull();
    expect(screen.queryByRole("group", { name: "How did it go?" })).toBeNull();
  });

  it("plays even when the sound was turned off for Read", () => {
    saveAutoplay(false);
    show("listen");
    expect(player.played).toHaveLength(1);
  });

  it("has Replay and 0.75x", () => {
    show("listen");
    player.played = [];
    fireEvent.click(button(/^Replay/));
    fireEvent.click(button(/Slow 0.75/));
    expect(player.played.map((p) => p.speed)).toEqual([1, 0.75]);
  });

  it("shows the text, the English and the grades on tap", () => {
    show("listen");
    fireEvent.click(button(/Show text/));
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
    expect(screen.getByText("I go to school.")).toBeTruthy();
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
  });

  it("space shows the text, then space grades Good; the number keys wait for the text", () => {
    show("listen");
    key("1");
    expect(onGrade).not.toHaveBeenCalled();
    key(" ");
    expect(document.querySelector(".card-et")).not.toBeNull();
    expect(onGrade).not.toHaveBeenCalled();
    key("3");
    expect(onGrade).toHaveBeenCalledWith("easy");
  });

  it("r replays before the text is shown", () => {
    show("listen");
    player.played = [];
    key("r");
    expect(player.played).toHaveLength(1);
  });

  it("with no audio it shows the text at once and says there is no sound", () => {
    show("listen", { audioUrl: () => undefined });
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
    expect(screen.getByText("There is no sound for this sentence yet.")).toBeTruthy();
  });

  it("a sentence with a recognise-only pattern in Listen stays a Listen card, with no typing", () => {
    show("listen", { sentence: { ...sentence, patterns: ["quot"] } });
    expect(document.querySelector("input[type=text]")).toBeNull();
    expect(screen.getByRole("article", { name: "Listen card" })).toBeTruthy();
  });
});

describe("Recall", () => {
  const type = (text: string) =>
    fireEvent.input(screen.getByLabelText(/Type the Estonian/), { target: { value: text } });

  it("shows the English and a field, not the Estonian, and plays no sound yet", () => {
    show("recall");
    expect(screen.getByText("I go to school.")).toBeTruthy();
    expect(document.querySelector(".card-et")).toBeNull();
    expect(screen.queryByText(/koolis/)).toBeNull();
    expect(player.played).toEqual([]);
    expect(screen.queryByRole("group", { name: "How did it go?" })).toBeNull();
  });

  it("opens with the field focused, ready to type", () => {
    show("recall");
    expect(document.activeElement).toBe(screen.getByLabelText(/Type the Estonian/));
  });

  it("Check waits for something typed", () => {
    show("recall");
    expect((button("Check") as HTMLButtonElement).disabled).toBe(true);
    type("ma");
    expect((button("Check") as HTMLButtonElement).disabled).toBe(false);
  });

  it("a right answer, whatever its case and punctuation, matches, plays the sound and offers the grades", () => {
    show("recall");
    type("ma KÄIN koolis");
    fireEvent.click(button("Check"));
    expect(screen.getByRole("status").textContent).toBe("Matches.");
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
    expect(player.played).toHaveLength(1);
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
    expect(document.querySelector(".grade--suggested")?.textContent).toContain("Good");
  });

  it("Enter on an empty field shows the answer, so it can be revealed after saying it aloud", () => {
    show("recall");
    fireEvent.submit(screen.getByLabelText(/Type the Estonian/));
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
    expect(document.querySelector(".compare")).toBeNull();
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
  });

  it("space after a Recall check takes the outlined grade: Again for a wrong answer", () => {
    show("recall");
    type("ma käin kolis");
    fireEvent.click(button("Check"));
    key(" ");
    expect(onGrade).toHaveBeenCalledWith("again");
  });

  it("space after a Recall check that only lacks ä, õ, ö, ü marks takes Good", () => {
    show("recall");
    type("ma kain koolis");
    fireEvent.click(button("Check"));
    expect(document.querySelector(".grade--suggested")?.textContent).toContain("Good");
    key(" ");
    expect(onGrade).toHaveBeenCalledWith("good");
  });

  it("another word order is Also correct, shows the course's wording and outlines Good", () => {
    show("recall");
    type("koolis käin ma");
    fireEvent.click(button("Check"));
    expect(screen.getByRole("status").textContent).toBe("Also correct.");
    expect(document.querySelector(".compare")?.textContent).toContain(
      "The course says: Ma käin koolis.",
    );
    expect(document.querySelector(".compare-row")).toBeNull();
    expect(document.querySelector(".grade--suggested")?.textContent).toContain("Good");
    key(" ");
    expect(onGrade).toHaveBeenCalledWith("good");
  });

  it("an alt the sentence gives is Also correct", () => {
    show("recall", { sentence: { ...sentence, alt: ["Ma lähen kooli."] } });
    type("ma lähen kooli");
    fireEvent.click(button("Check"));
    expect(screen.getByRole("status").textContent).toBe("Also correct.");
  });

  it("Enter submits the typed answer", () => {
    show("recall");
    type("ma käin koolis");
    fireEvent.submit(screen.getByLabelText(/Type the Estonian/));
    expect(screen.getByRole("status").textContent).toBe("Matches.");
  });

  it("a wrong answer is marked letter by letter in both lines", () => {
    show("recall");
    type("ma käin kolis");
    fireEvent.click(button("Check"));
    expect(screen.getByRole("status").textContent).toMatch(/^Not quite/);
    expect(document.querySelector(".compare-cells .ch--missing")?.textContent).toBe("o");
    expect(document.querySelector(".grade--suggested")?.textContent).toContain("Again");
  });

  it("a missing ä is called out by name", () => {
    show("recall");
    type("ma kain koolis");
    fireEvent.click(button("Check"));
    expect(screen.getByRole("status").textContent).toMatch(/missing their marks/);
    expect(screen.getByText('Missing ä (a with two dots) in "käin"')).toBeTruthy();
    expect(document.querySelector(".ch--wrong")?.textContent).toMatch(/[aä]/);
  });

  it("Show answer reveals without typing: the sentence, its parts, the sound and the grades", () => {
    show("recall");
    fireEvent.click(button(/Show answer/));
    expect(document.querySelector(".card-et")?.textContent).toBe("Ma käin koolis.");
    expect(document.querySelector(".compare")).toBeNull();
    expect(player.played).toHaveLength(1);
    expect(screen.getByRole("group", { name: "How did it go?" })).toBeTruthy();
  });

  it("does not play the answer when the sound is turned off", () => {
    saveAutoplay(false);
    show("recall");
    fireEvent.click(button(/Show answer/));
    expect(player.played).toEqual([]);
  });

  it("keys belong to the field while typing: space, 1, 2, 3 and r do nothing else", () => {
    show("recall");
    const field = screen.getByLabelText(/Type the Estonian/);
    for (const k of [" ", "1", "2", "3", "r"]) fireEvent.keyDown(field, { key: k });
    expect(onGrade).not.toHaveBeenCalled();
    expect(document.querySelector(".card-et")).toBeNull();
    expect(player.played).toEqual([]);
  });

  it("space outside the field shows the answer, and 1/2/3 and r work after it", () => {
    show("recall");
    key("r");
    expect(player.played).toEqual([]);
    key(" ");
    expect(document.querySelector(".card-et")).not.toBeNull();
    player.played = [];
    key("r");
    expect(player.played).toHaveLength(1);
    key("1");
    expect(onGrade).toHaveBeenCalledWith("again");
  });

  it("words of the answer open their parts after the reveal", () => {
    show("recall");
    fireEvent.click(button(/Show answer/));
    fireEvent.click(screen.getByText("käin", { selector: "button" }));
    expect(screen.getByRole("region", { name: "Parts of käin" }).textContent).toContain("-n = I");
  });
});

describe("the sound checkbox", () => {
  it("does not take the card's keys: 1, 2, 3 and r work while it has focus", () => {
    show("read");
    const box = screen.getByLabelText("Play sound by itself");
    box.focus();
    player.played = [];
    fireEvent.keyDown(box, { key: "r" });
    fireEvent.keyDown(box, { key: "1" });
    fireEvent.keyDown(box, { key: "2" });
    fireEvent.keyDown(box, { key: "3" });
    expect(player.played).toHaveLength(1);
    expect(onGrade.mock.calls.map((c) => c[0])).toEqual(["again", "good", "easy"]);
  });

  it("space on it toggles the box and does not grade", () => {
    show("read");
    const box = screen.getByLabelText("Play sound by itself");
    const notStopped = fireEvent.keyDown(box, { key: " " });
    const keyup = fireEvent.keyUp(box, { key: " " });
    expect(notStopped).toBe(true);
    expect(keyup).toBe(true);
    expect(onGrade).not.toHaveBeenCalled();
  });
});

describe("Flag", () => {
  it("sends the note and then says it is flagged", () => {
    show("read");
    fireEvent.click(button("Flag this sentence"));
    fireEvent.input(screen.getByLabelText(/What looks wrong/), {
      target: { value: "  odd word order " },
    });
    fireEvent.click(button("Send flag"));
    expect(onFlag).toHaveBeenCalledWith("odd word order");
    expect(screen.getByText("Flagged. It is kept for a later fix.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Flag this sentence" })).toBeNull();
  });

  it("can be sent with no note, and cancelled", () => {
    show("read");
    fireEvent.click(button("Flag this sentence"));
    fireEvent.click(button("Cancel"));
    expect(onFlag).not.toHaveBeenCalled();
    fireEvent.click(button("Flag this sentence"));
    fireEvent.click(button("Send flag"));
    expect(onFlag).toHaveBeenCalledWith("");
  });

  it("works in every mode before the answer is shown", () => {
    for (const mode of ["listen", "recall"] as const) {
      show(mode);
      expect(screen.getByRole("button", { name: "Flag this sentence" })).toBeTruthy();
      cleanup();
    }
  });

  it("typing a note does not trigger the card's keys, and space in the form is the form's", () => {
    show("read");
    fireEvent.click(button("Flag this sentence"));
    const note = screen.getByLabelText(/What looks wrong/);
    for (const k of [" ", "1", "2", "3", "r"]) fireEvent.keyDown(note, { key: k });
    const send = button("Send flag");
    fireEvent.keyDown(send, { key: " " });
    expect(onGrade).not.toHaveBeenCalled();
    expect(player.played).toHaveLength(1);
  });
});

describe("a new sentence or mode starts a fresh card", () => {
  it("rendering another sentence closes the open word and starts its sound", () => {
    const view = show("read");
    fireEvent.click(screen.getByText("koolis", { selector: "button" }));
    view.rerender(
      <SentenceCard
        sentence={withoutNote}
        mode="read"
        player={player}
        audioUrl={() => "/a.mp3"}
        onGrade={onGrade}
        onFlag={onFlag}
      />,
    );
    expect(screen.queryByRole("region", { name: /Parts of/ })).toBeNull();
    expect(player.played).toHaveLength(2);
  });
});

describe("the line under the grade buttons", () => {
  it("says what each grade means in Read", () => {
    show("read");
    const group = screen.getByRole("group", { name: "How did it go?" });
    const line = document.getElementById(group.getAttribute("aria-describedby") ?? "");
    expect(line?.textContent).toBe(
      "Again: didn't follow it · Good: understood it with the help · Easy: knew it already",
    );
  });

  it("says in Listen that Good means understood before seeing the text", () => {
    show("listen");
    fireEvent.click(button(/Show text/));
    expect(screen.getByText("Good: understood it before seeing the text")).toBeTruthy();
    expect(screen.queryByText(/understood it with the help/)).toBeNull();
  });

  it("says in Recall that Good means said or wrote it right", () => {
    show("recall", { schedule: box4 });
    fireEvent.click(button(/Show answer/));
    expect(screen.getByText("Good: said or wrote it right")).toBeTruthy();
  });

  it("is not shown before the answer, with the grade buttons", () => {
    show("recall", { schedule: box4 });
    expect(screen.queryByText("Good: said or wrote it right")).toBeNull();
  });

  it("Listen's prompt says to understand it, then show the text", () => {
    show("listen");
    expect(screen.getByText("Listen and try to understand it. Then show the text.")).toBeTruthy();
  });
});
