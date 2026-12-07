import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/** Cloudflare Pages' free plan. */
export const MAX_FILES = 20_000;
export const MAX_BYTES = 25 * 1024 * 1024;

const NO_STORE = "Cache-Control: no-store";
const LONG = "Cache-Control: public, max-age=31536000, immutable";
export const HEADERS: Record<string, string> = {
  "/*": "X-Robots-Tag: noindex",
  "/sw.js": NO_STORE,
  "/version.json": NO_STORE,
  "/assets/*": LONG,
  "/audio/*": LONG,
};

const filesIn = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((f) => statSync(join(dir, f)).isFile())
        .map((f) => relative(dir, join(dir, f)).split(sep).join("/"))
    : [];

const digest = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** A _headers file as the lines under each path. */
export function headerRules(text: string): Map<string, string[]> {
  const rules = new Map<string, string[]>();
  let lines: string[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    if (/^\s/.test(line)) lines.push(line.trim());
    else rules.set(line.trim(), (lines = []));
  }
  return rules;
}

/** Why a build must not be published; none for a good one. */
export function siteProblems(site: string, privateDirs: readonly string[]): string[] {
  const files = filesIn(site);
  const read = (file: string) =>
    files.includes(file) ? readFileSync(join(site, file), "utf8") : "";
  const problems: string[] = [];

  for (const file of ["index.html", "sw.js", "_headers", "robots.txt", "404.html"])
    if (!files.includes(file)) problems.push(`missing: ${file}`);

  const rules = headerRules(read("_headers"));
  for (const [path, header] of Object.entries(HEADERS))
    if (rules.get(path)?.join("\n") !== header) problems.push(`_headers: ${path} needs ${header}`);
  for (const path of rules.keys())
    if (!(path in HEADERS)) problems.push(`_headers: unexpected rule ${path}`);

  if (!/^Disallow: \/$/m.test(read("robots.txt"))) problems.push("robots.txt allows crawling");

  // The host serves no /_headers, so a worker that stores it fails to install.
  if (read("sw.js").includes("/_headers")) problems.push("sw.js stores /_headers");

  // Cached for a year, so each name must change with its contents.
  for (const file of files)
    if (file.startsWith("assets/") && !/-[\w-]{8}\.\w+$/.test(file))
      problems.push(`not named by its contents: ${file}`);

  // Compared by contents too, so a renamed copy is still caught.
  const secret = new Set(
    privateDirs.flatMap((dir) =>
      filesIn(dir)
        .map((f) => join(dir, f))
        .filter((f) => statSync(f).size > 0)
        .map(digest),
    ),
  );
  for (const file of files)
    if (/(^|\/)(docs|exam-materials)\//.test(file) || secret.has(digest(join(site, file))))
      problems.push(`private file: ${file}`);

  if (files.length > MAX_FILES) problems.push(`too many files: ${String(files.length)}`);
  for (const file of files)
    if (statSync(join(site, file)).size > MAX_BYTES) problems.push(`too large: ${file}`);

  return problems;
}
