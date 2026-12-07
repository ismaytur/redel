import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { appStorage } from "../testing";
import { contentSource } from "./source";

afterEach(() => {
  cleanup();
  location.hash = "";
});

const ladder = (unit: number) => {
  const id = `u0${String(unit)}-l01`;
  const word = { text: "Tere", base: "tere", parts: [{ text: "Tere", meaning: "hello" }] };
  return {
    id,
    sentences: [
      {
        id: `${id}-s01`,
        et: `Tere ${String(unit)}`,
        en: `Hello ${String(unit)}`,
        words: [word],
        patterns: [],
      },
    ],
  };
};

/** A unit's chunk as the build makes it: its ladders, the words new in each sentence, key forms. */
const chunk = (unit: number) => ({
  ladders: [ladder(unit)],
  marks: { [`u0${String(unit)}-l01-s01`]: [0] },
  forms: { tere: ["tere", "tere", "teret"] },
});

function twoUnits() {
  const loaders = {
    1: vi.fn(() => Promise.resolve({ default: chunk(1) })),
    2: vi.fn(() => Promise.resolve({ default: chunk(2) })),
  };
  const index = [
    ["u01-l01-s01", 0],
    ["u02-l01-s01", 0],
  ];
  return { loaders, source: contentSource(undefined, index, loaders) };
}

describe("content loaded a unit at a time", () => {
  it("opens Today without loading any unit, and Start loads only the day's", async () => {
    const { loaders, source } = twoUnits();
    const storage = appStorage();
    render(<App storage={storage} content={source} />);
    expect(screen.getByText("2 new · about 1 min")).toBeTruthy();
    expect(loaders[1]).not.toHaveBeenCalled();
    await source.load([]);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByText("2 cards left")).toBeTruthy();
    expect(loaders[1]).toHaveBeenCalledOnce();
    expect(loaders[2]).toHaveBeenCalledOnce();
  });

  it("keeps sentences in unit order whichever unit arrived first", async () => {
    const { source } = twoUnits();
    await source.load([2]);
    const { sentences } = await source.load([1]);
    expect([...sentences.keys()]).toEqual(["u01-l01-s01", "u02-l01-s01"]);
  });

  it("holds every unit that counts as loaded, even when another of the batch fails", async () => {
    const source = contentSource(
      undefined,
      [
        ["u01-l01-s01", 0],
        ["u02-l01-s01", 0],
      ],
      {
        1: () => Promise.resolve({ default: chunk(1) }),
        2: () => Promise.reject(new Error("offline")),
      },
    );
    await expect(source.load([1, 2])).rejects.toThrow("offline");
    expect(source.isLoaded([1])).toBe(true);
    expect([...source.current().sentences.keys()]).toEqual(["u01-l01-s01"]);
  });

  it("stops saying it could not load once a later load works", async () => {
    const { loaders, source } = twoUnits();
    loaders[2].mockImplementationOnce(() => Promise.reject(new Error("offline")));
    location.hash = "#/progress";
    render(<App storage={appStorage()} content={source} />);
    expect(await screen.findByText(/could not be loaded/)).toBeTruthy();
    location.hash = "#/today";
    fireEvent.click(await screen.findByRole("button", { name: "Start" }));
    expect(await screen.findByText("2 cards left")).toBeTruthy();
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
  });

  it("shows Progress once every unit is there", async () => {
    location.hash = "#/progress";
    render(<App storage={appStorage()} content={twoUnits().source} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Progress");
    expect(await screen.findByText("Unit 2")).toBeTruthy();
  });

  it("has the titles from the start and each unit's marks and forms once it is loaded", async () => {
    const outline = [
      { id: "u02", title: "Kodu", ladders: [{ id: "u02-l01", title: "Minu tuba", kind: "step" }] },
    ];
    const source = contentSource(
      undefined,
      [["u02-l01-s01", 0]],
      { 2: () => Promise.resolve({ default: chunk(2) }) },
      outline,
    );
    expect(source.current().ladders.get("u02-l01")).toEqual({
      id: "u02-l01",
      unit: 2,
      unitTitle: "Kodu",
      title: "Minu tuba",
      kind: "step",
    });
    expect(source.current().marks.size).toBe(0);
    expect(source.current().forms.size).toBe(0);
    const loaded = await source.load([2]);
    expect(loaded.marks.get("u02-l01-s01")).toEqual([0]);
    expect(loaded.forms.get("tere")).toEqual(["tere", "tere", "teret"]);
  });

  it("refuses a unit chunk without its marks", async () => {
    const source = contentSource(undefined, [["u01-l01-s01", 0]], {
      1: () => Promise.resolve({ default: [ladder(1)] }),
    });
    await expect(source.load([1])).rejects.toThrow();
  });

  it("says so when a unit cannot be loaded", async () => {
    location.hash = "#/patterns";
    const source = contentSource(undefined, [["u01-l01-s01", 0]], {
      1: () => Promise.reject(new Error("offline")),
    });
    render(<App storage={appStorage()} content={source} />);
    expect(await screen.findByText(/could not be loaded/)).toBeTruthy();
  });
});
