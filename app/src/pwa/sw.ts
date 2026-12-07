/// <reference lib="webworker" />
// The service worker; built on its own into sw.js (plugins/serviceWorker.ts).
import {
  activate,
  audio,
  fromBuild,
  install,
  route,
  SKIP_WAITING,
  type WorkerConfig,
} from "./worker";

declare const __PRECACHE__: readonly string[];
declare const __VERSION__: string;

const worker = self as unknown as ServiceWorkerGlobalScope;
const config: WorkerConfig = {
  scope: new URL("./", worker.location.href).href,
  version: __VERSION__,
  precache: __PRECACHE__,
};
const env = { caches: worker.caches, fetch: worker.fetch.bind(worker) };

worker.addEventListener("install", (event) => {
  event.waitUntil(install(env, config));
});
worker.addEventListener("activate", (event) => {
  event.waitUntil(activate(env, config).then(() => worker.clients.claim()));
});
// A new version waits until the learner taps Update.
worker.addEventListener("message", (event) => {
  if (event.data === SKIP_WAITING) void worker.skipWaiting();
});
worker.addEventListener("fetch", (event) => {
  const { request } = event;
  const kind = route(request, config);
  if (kind === "network") return;
  event.respondWith(
    kind === "audio"
      ? audio(env, request.url, request.headers.get("Range"))
      : fromBuild(env, config, kind, request.url),
  );
});
