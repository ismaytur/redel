// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawIcon, ICONS } from "../../plugins/icon";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

describe("what installing needs", () => {
  it("the committed icons are the design's (run ./redel icons)", () => {
    for (const [name, side] of Object.entries(ICONS))
      expect(read(`public/icons/${name}`).equals(drawIcon(side))).toBe(true);
  });

  it("the manifest is a standalone app with 192 and 512 icons", () => {
    const manifest = JSON.parse(read("public/manifest.webmanifest").toString()) as {
      display: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    for (const icon of manifest.icons) expect(read(`public/${icon.src}`).length).toBeGreaterThan(0);
  });

  it("the page asks for the manifest with credentials, so the host's login lets it through", () => {
    const page = read("index.html").toString();
    expect(page).toMatch(/rel="manifest"[^>]*crossorigin="use-credentials"/);
    expect(page).toContain('rel="apple-touch-icon"');
  });
});
