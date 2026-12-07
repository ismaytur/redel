import { cleanup, fireEvent, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { buildCurriculum } from "../content/load";
import type { Pattern } from "../content/schema";
import { readUnitTitles } from "../content/units";
import { appStorage } from "../testing";
import { glanceUnits } from "./glance";
import { FIRST_SENTENCES } from "./PatternsScreen";

const now = new Date(2027, 2, 1, 9, 0);

const pattern = (id: string, ladder: string, extra: Partial<Pattern> = {}): Pattern => ({
  id,
  title: `Title ${id}`,
  explanation: `Rule of ${id}.`,
  kind: "P",
  ladder,
  ...extra,
});

const sentence = (n: number, patterns: string[]) => {
  const id = `u01-l01-s${String(n).padStart(2, "0")}`;
  return {
    id,
    et: `Lause ${String(n)}.`,
    en: `Sentence ${String(n)}.`,
    words: [
      { text: "Lause", base: "lause", parts: [{ text: "Lause", meaning: "sentence" }] },
      { text: String(n), base: String(n), parts: [{ text: String(n), meaning: String(n) }] },
    ],
    patterns,
  };
};

const UNITS = readUnitTitles([
  [1, "Mina ja minu pere", "me and my family"],
  [2, "Kodu ja kodukoht", "home and hometown"],
]);

/** One pattern with 25 sentences and details; patterns listed out of teaching order. */
const curriculum = buildCurriculum(
  {
    patterns: [
      pattern("plural", "u02-l06"),
      pattern("existential", "u02-l02", { kind: "R" }),
      pattern("case-where", "u01-l03", {
        details: [
          { text: "On the genitive stem: `linna-s`." },
          {
            table: {
              caption: "Where?",
              head: ["", "in"],
              rows: [
                ["town", { et: "linna-s", base: "linn", label: ["in"] }],
                [
                  "not at home",
                  [
                    { et: "ei", base: "ei", label: ["neg"] },
                    { et: "ole", base: "olema", label: ["neg"] },
                  ],
                ],
              ],
            },
          },
          { examples: ["u01-l01-s02"] },
        ],
      }),
      pattern("present", "u01-l03"),
    ],
  },
  [
    {
      id: "u01-l01",
      sentences: Array.from({ length: 25 }, (_, i) => sentence(i + 1, ["case-where"])),
    },
  ],
);

const open = (hash: string) => {
  location.hash = hash;
  return render(
    <App storage={appStorage()} clock={() => now} content={curriculum} units={UNITS} />,
  );
};

afterEach(() => {
  cleanup();
  location.hash = "";
});

describe("A pattern page's sentences", () => {
  it("shows the first 20 sentences, and Show all shows the rest", () => {
    open("#/patterns/case-where");
    const list = () =>
      within(screen.getAllByRole("list").at(-1) ?? document.body).getAllByRole("listitem");
    expect(FIRST_SENTENCES).toBe(20);
    expect(list()).toHaveLength(20);
    expect(list().at(-1)?.textContent).toContain("Lause 20.");
    fireEvent.click(screen.getByRole("button", { name: "Show all 25 sentences" }));
    expect(list()).toHaveLength(25);
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull();
  });

  it("offers no Show all when every sentence already shows", () => {
    open("#/patterns/present");
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull();
  });
});

describe("A pattern page's details", () => {
  it("shows paragraphs, a table with its endings marked, and examples from the course", () => {
    open("#/patterns/case-where");
    expect(screen.getByText("linna-s").tagName).toBe("CODE");
    const table = screen.getByRole("table", { name: "Where?" });
    const cells = within(table).getAllByRole("cell");
    expect(cells.at(0)?.textContent).toBe("linna-s");
    expect(cells.at(0)?.querySelector("b")?.textContent).toBe("-s");
    expect(cells.at(1)?.textContent).toBe("ei ole");
    expect(within(table).getByRole("rowheader", { name: "town" })).toBeTruthy();
    const examples = screen.getByRole("list", { name: "Examples from the course" });
    expect(
      within(examples)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([expect.stringContaining("Lause 2.") as string]);
  });
});

describe("Grammar at a glance", () => {
  it("groups the patterns by unit, in teaching order", () => {
    const glance = glanceUnits(curriculum.patterns.values(), UNITS);
    expect(glance.map((u) => [u.unit, u.title, u.patterns.map((p) => p.id)])).toEqual([
      [1, "Mina ja minu pere", ["case-where", "present"]],
      [2, "Kodu ja kodukoht", ["existential", "plural"]],
    ]);
  });

  it("lists each unit with its titles and links each pattern with its rule", () => {
    open("#/grammar");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Grammar at a glance");
    const units = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(units).toEqual(["Unit 1 · Mina ja minu pere", "Unit 2 · Kodu ja kodukoht"]);
    expect(screen.getByText("me and my family").tagName).toBe("P");
    const links = screen.getAllByRole("link").filter((a) => a.classList.contains("plink"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "#/patterns/case-where",
      "#/patterns/present",
      "#/patterns/existential",
      "#/patterns/plural",
    ]);
    expect(links.at(2)?.textContent).toBe("Title existential · recognise onlyRule of existential.");
  });

  it("is linked from Patterns and from Help, and keeps Patterns lit in the navigation", () => {
    open("#/patterns");
    expect(screen.getByRole("link", { name: "Grammar at a glance →" }).getAttribute("href")).toBe(
      "#/grammar",
    );
    cleanup();
    open("#/help");
    expect(screen.getByRole("link", { name: "Grammar at a glance" }).getAttribute("href")).toBe(
      "#/grammar",
    );
    cleanup();
    open("#/grammar");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { current: "page" }).textContent).toBe("Patterns");
  });
});
