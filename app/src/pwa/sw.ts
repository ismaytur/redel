/// <reference lib="webworker" />
// The service worker; built on its own into sw.js (plugins/serviceWorker.ts).
import {
  activate,
  audio,
  download,
  DOWNLOAD_AUDIO,
  fromBuild,
  install,
  route,
  SKIP_WAITING,
  type AudioProgress,
  type WorkerConfig,
} from "./worker";

declare const __PRECACHE__: readonly string[];
declare const __VERSION__: string;
declare const __AUDIO__: readonly string[];

const worker = self as unknown as ServiceWorkerGlobalScope;
const config: WorkerConfig = {
  scope: new URL("./", worker.location.href).href,
  version: __VERSION__,
  precache: __PRECACHE__,
  audio: __AUDIO__,
};
const env = { caches: worker.caches, fetch: worker.fetch.bind(worker) };

worker.addEventListener("install", (event) => {
  event.waitUntil(install(env, config));
});
worker.addEventListener("activate", (event) => {
  event.waitUntil(activate(env, config).then(() => worker.clients.claim()));
});
const tell = (progress: AudioProgress) => {
  void worker.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
    for (const client of clients) client.postMessage(progress);
  });
};
let downloading: Promise<void> | undefined;
// A new version waits until the page says so: it does between sessions, never during one.
worker.addEventListener("message", (event) => {
  if (event.data === SKIP_WAITING) void worker.skipWaiting();
  if (event.data !== DOWNLOAD_AUDIO) return;
  // Cleared before the last report, so the request for the next batch is not ignored.
  downloading ??= download(env, config, tell).then(
    (last) => {
      downloading = undefined;
      tell(last);
    },
    () => {
      downloading = undefined;
    },
  );
  event.waitUntil(downloading);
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
