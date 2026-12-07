import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { build, type Plugin } from "vite";

const filesIn = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => statSync(join(dir, f)).isFile())
    .map((f) => relative(dir, join(dir, f)).split(sep).join("/"));

/**
 * After a build, writes sw.js with the offline manifest (the build's files and every sentence's
 * audio) and a version that changes when any of them does. Nothing happens in dev or in tests.
 */
export function serviceWorker(entry: string, audio: () => string[]): Plugin {
  let base = "/";
  let outDir = "dist";
  let publicDir = "";
  let bundled: string[] = [];
  return {
    name: "redel-service-worker",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      base = config.base;
      outDir = resolve(config.root, config.build.outDir);
      publicDir = config.publicDir;
    },
    writeBundle(_, bundle) {
      bundled = Object.keys(bundle);
    },
    async closeBundle() {
      const files = [...new Set([...bundled, ...filesIn(publicDir)])].sort();
      const hash = createHash("sha256");
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
      const clips = audio();
      // An audio file's name stands for its sound.
      hash.update(JSON.stringify(clips));
      // The page is cached under the folder's address: hosts redirect /index.html there.
      const precache = files.map((f) => `${base}${f === "index.html" ? "" : f}`);
      await build({
        configFile: false,
        publicDir: false,
        logLevel: "warn",
        define: {
          __PRECACHE__: JSON.stringify(precache),
          __AUDIO__: JSON.stringify(clips),
          __VERSION__: JSON.stringify(hash.digest("hex").slice(0, 16)),
        },
        build: {
          outDir,
          emptyOutDir: false,
          lib: { entry, formats: ["iife"], name: "redelWorker", fileName: () => "sw.js" },
        },
      });
    },
  };
}
