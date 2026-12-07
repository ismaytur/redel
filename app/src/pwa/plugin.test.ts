// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { serviceWorker } from "../../plugins/serviceWorker";

const root = mkdtempSync(join(tmpdir(), "redel-sw-"));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const entry = fileURLToPath(new URL("./sw.ts", import.meta.url));

describe("the build's service worker", () => {
  it("is made only by a build, so dev and tests have none", () => {
    expect(serviceWorker(entry).apply).toBe("build");
  });

  it("stores the build's and public files up front, and no audio", async () => {
    for (const file of ["dist/index.html", "dist/assets/a.js", "dist/audio/x.mp3", "dist/i.png"]) {
      mkdirSync(join(root, file, ".."), { recursive: true });
      writeFileSync(join(root, file), file);
    }
    mkdirSync(join(root, "public"));
    writeFileSync(join(root, "public/i.png"), "");
    const plugin = serviceWorker(entry);
    const hook = (name: "configResolved" | "writeBundle" | "closeBundle") =>
      plugin[name] as (...args: unknown[]) => unknown;
    hook("configResolved")({
      base: "/",
      root,
      build: { outDir: "dist" },
      publicDir: join(root, "public"),
    });
    hook("writeBundle")({}, { "index.html": {}, "assets/a.js": {} });
    await hook("closeBundle")();
    const worker = readFileSync(join(root, "dist/sw.js"), "utf8");
    for (const path of ["/assets/a.js", "/i.png"]) expect(worker).toContain(path);
    expect(worker).not.toContain("x.mp3");
  });
});
