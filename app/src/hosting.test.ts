// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hosting, HOSTING_DIR } from "../plugins/hosting";
import { MAX_BYTES, siteProblems } from "../plugins/siteCheck";

let root = "";
const site = () => join(root, "dist");
const put = (path: string, text: string | Buffer) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const problems = () => siteProblems(site(), [join(root, "docs"), join(root, "exam-materials")]);
const edit = (file: string, from: string, to: string) => {
  const text = readFileSync(join(site(), file), "utf8");
  expect(text).toContain(from);
  writeFileSync(join(site(), file), text.replace(from, to));
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "redel-site-"));
  put("dist/index.html", "page");
  put("dist/sw.js", "worker");
  put("dist/assets/index-AbC_12-x.js", "app");
  put("docs/exam.md", "the exam");
  put("exam-materials/harno/task.pdf", "a task");
  cpSync(HOSTING_DIR, site(), { recursive: true });
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("what may be published", () => {
  it("a build with the host's files as committed is fit", () => {
    expect(problems()).toEqual([]);
  });

  it("the build copies the headers, robots.txt and 404 page into its output", () => {
    const plugin = hosting();
    const hook = (name: "configResolved" | "closeBundle") =>
      plugin[name] as (...args: unknown[]) => unknown;
    rmSync(site(), { recursive: true });
    hook("configResolved")({ root, build: { outDir: "dist" } });
    hook("closeBundle")();
    for (const file of ["_headers", "robots.txt", "404.html"])
      expect(readFileSync(join(site(), file), "utf8")).not.toBe("");
  });

  it.each(["_headers", "robots.txt", "404.html"])("a build without %s is refused", (file) => {
    rmSync(join(site(), file));
    expect(problems()).toContain(`missing: ${file}`);
  });

  it("the worker is never cached", () => {
    edit("_headers", "/sw.js\n  Cache-Control: no-store\n", "");
    expect(problems()).toEqual(["_headers: /sw.js needs Cache-Control: no-store"]);
  });

  it("search engines are asked not to list it", () => {
    edit("_headers", "noindex", "all");
    edit("robots.txt", "Disallow: /", "Disallow:");
    expect(problems()).toHaveLength(2);
  });

  it("no rule is added that the check does not know", () => {
    edit("_headers", "/*\n", "/index.html\n  Cache-Control: max-age=60\n/*\n");
    expect(problems()).toEqual(["_headers: unexpected rule /index.html"]);
  });

  it("the worker does not store the headers file, which the host does not serve", () => {
    put("dist/sw.js", '["/_headers"]');
    expect(problems()).toEqual(["sw.js stores /_headers"]);
  });

  it("a file cached for a year is named by its contents", () => {
    put("dist/assets/logo.svg", "logo");
    expect(problems()).toEqual(["not named by its contents: assets/logo.svg"]);
  });

  it("nothing from exam-materials/ or docs/ is in it, under any name", () => {
    put("dist/audio/renamed.mp3", "a task");
    put("dist/note.txt", "the exam");
    put("dist/docs/new.md", "other");
    expect(problems().sort()).toEqual([
      "private file: audio/renamed.mp3",
      "private file: docs/new.md",
      "private file: note.txt",
    ]);
  });

  it("no file is over the host's size limit", () => {
    put("dist/big.bin", Buffer.alloc(MAX_BYTES + 1));
    expect(problems()).toEqual(["too large: big.bin"]);
  });
});
