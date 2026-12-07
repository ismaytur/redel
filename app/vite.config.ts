import { cpSync, existsSync, createReadStream, statSync } from "node:fs";
import { dirname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import preact from "@preact/preset-vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { audioNames, contentModules } from "./plugins/content.ts";
import { hosting } from "./plugins/hosting.ts";
import { serviceWorker } from "./plugins/serviceWorker.ts";

const appDir = dirname(fileURLToPath(import.meta.url));
const contentDir = resolve(appDir, "../content");
const audioDir = join(contentDir, "audio");

/** Serves content/audio/ at /audio/ in dev and copies it into the build. */
function contentAudio(): Plugin {
  let base = "/";
  let outDir = "dist";
  return {
    name: "redel-content-audio",
    configResolved(config) {
      base = config.base;
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const prefix = `${base}audio/`;
        const path = (request.url ?? "").split("?")[0] ?? "";
        if (!path.startsWith(prefix)) {
          next();
          return;
        }
        const file = normalize(join(audioDir, decodeURIComponent(path.slice(prefix.length))));
        if (!file.startsWith(audioDir + sep) || !existsSync(file) || !statSync(file).isFile()) {
          next();
          return;
        }
        response.setHeader("Content-Type", "audio/mpeg");
        createReadStream(file).pipe(response);
      });
    },
    closeBundle() {
      if (existsSync(audioDir)) cpSync(audioDir, join(outDir, "audio"), { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [
    preact(),
    contentModules(contentDir),
    contentAudio(),
    hosting(),
    serviceWorker(resolve(appDir, "src/pwa/sw.ts"), () => audioNames(contentDir)),
  ],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Far from UTC, so a rule about the local day fails its test when it uses UTC by mistake.
    env: { TZ: "America/New_York" },
  },
});
