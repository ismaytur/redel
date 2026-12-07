// What the service worker does, apart from the browser's events, so it can be tested.

export const APP_CACHE_PREFIX = "redel-app-";
/** Kept across versions: an audio file's name changes when its sound does. */
export const AUDIO_CACHE = "redel-audio";
export const SKIP_WAITING = "skip-waiting";
/** The page asks for the missing audio with this. */
export const DOWNLOAD_AUDIO = "download-audio";
export const PROGRESS_MESSAGE = "audio-progress";
/** Files fetched at once, and in one go, so the worker is never busy for long. */
const LANES = 4;
export const BATCH = 100;

export interface WorkerConfig {
  /** The folder the app is served from, as a full URL ending in `/`. */
  scope: string;
  version: string;
  /** Paths of the build's files, the page itself as the folder. */
  precache: readonly string[];
  /** The names of every sentence's audio file, under `audio/`. */
  audio: readonly string[];
}

export interface Cached extends Pick<Cache, "match" | "put"> {
  keys(): Promise<readonly { url: string }[]>;
  delete(url: string): Promise<boolean>;
}

export interface WorkerEnv {
  caches: {
    open(name: string): Promise<Cached>;
    keys(): Promise<string[]>;
    delete(name: string): Promise<boolean>;
  };
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
}

export type Route = "page" | "file" | "audio" | "network";

export interface Asked {
  url: string;
  method: string;
  mode: string;
}

/** Which requests the worker answers; everything else, the sync endpoint too, is left alone. */
export function route(request: Asked, config: WorkerConfig): Route {
  const scope = new URL(config.scope);
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== scope.origin) return "network";
  if (request.mode === "navigate")
    return url.pathname === scope.pathname || url.pathname === `${scope.pathname}index.html`
      ? "page"
      : "network";
  if (config.precache.includes(url.pathname)) return "file";
  if (url.pathname.startsWith(`${scope.pathname}audio/`) && url.pathname.endsWith(".mp3"))
    return "audio";
  return "network";
}

/** A response safe to keep: the file itself, not a login page or an error. */
const keepable = (response: Response) => response.status === 200 && !response.redirected;

const appCache = (config: WorkerConfig) => `${APP_CACHE_PREFIX}${config.version}`;

const audioUrls = (config: WorkerConfig) =>
  config.audio.map((name) => new URL(`audio/${encodeURIComponent(name)}`, config.scope).href);

/** An audio file safe to keep. */
const isAudio = (response: Response) =>
  keepable(response) && (response.headers.get("Content-Type")?.startsWith("audio/") ?? false);

/**
 * Stores the whole build; one file missing fails the install and the old version stays. A file
 * under assets/ has its content in its name, so one an older version holds is copied, not fetched.
 */
export async function install(env: WorkerEnv, config: WorkerConfig): Promise<void> {
  const cache = await env.caches.open(appCache(config));
  const older = await Promise.all(
    (await env.caches.keys())
      .filter((n) => n.startsWith(APP_CACHE_PREFIX) && n !== appCache(config))
      .map((n) => env.caches.open(n)),
  );
  const hashed = new URL("assets/", config.scope).href;
  const stored = async (url: string) => {
    if (!url.startsWith(hashed)) return undefined;
    for (const old of older) {
      const response = await old.match(url, { ignoreVary: true });
      if (response) return response;
    }
    return undefined;
  };
  await Promise.all(
    config.precache.map(async (path) => {
      const url = new URL(path, config.scope).href;
      const response = (await stored(url)) ?? (await env.fetch(url, { cache: "no-cache" }));
      if (!keepable(response)) throw new Error(`not cached: ${path}`);
      await cache.put(url, response);
    }),
  );
}

/** Drops the older versions' files and the audio no sentence uses any more. */
export async function activate(env: WorkerEnv, config: WorkerConfig): Promise<void> {
  const names = await env.caches.keys();
  await Promise.all(
    names
      .filter((n) => n.startsWith(APP_CACHE_PREFIX) && n !== appCache(config))
      .map((n) => env.caches.delete(n)),
  );
  const cache = await env.caches.open(AUDIO_CACHE);
  const wanted = new Set(audioUrls(config));
  const gone = (await cache.keys()).filter((request) => !wanted.has(request.url));
  await Promise.all(gone.map((request) => cache.delete(request.url)));
}

export interface AudioProgress {
  type: typeof PROGRESS_MESSAGE;
  done: number;
  total: number;
  /** `more`: ask again for the next batch. `stopped`: nothing arrived. `full`: no room to save. */
  state: "working" | "more" | "done" | "stopped" | "full";
}

/**
 * Saves the next batch of missing audio, a few at a time. What is stored is the memory of how far
 * it got, so it carries on after the app or the worker is stopped.
 */
export async function download(
  env: WorkerEnv,
  config: WorkerConfig,
  report: (progress: AudioProgress) => void,
): Promise<AudioProgress> {
  const cache = await env.caches.open(AUDIO_CACHE);
  const have = new Set((await cache.keys()).map((request) => request.url));
  const wanted = audioUrls(config);
  const missing = wanted.filter((url) => !have.has(url));
  const total = wanted.length;
  let done = total - missing.length;
  const progress = (state: AudioProgress["state"]): AudioProgress => ({
    type: PROGRESS_MESSAGE,
    done,
    total,
    state,
  });
  const queue = missing.slice(0, BATCH);
  let saved = 0;
  const disk = { full: false };
  if (queue.length > 0) report(progress("working"));
  const lane = async () => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      let response: Response;
      try {
        response = await env.fetch(url);
      } catch {
        continue; // Left missing; a later run tries it again.
      }
      if (!isAudio(response)) continue;
      try {
        await cache.put(url, response);
      } catch {
        // No room: the rest would be fetched only to be dropped.
        disk.full = true;
        queue.length = 0;
        continue;
      }
      saved++;
      done++;
      report(progress("working"));
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  return progress(done === total ? "done" : disk.full ? "full" : saved > 0 ? "more" : "stopped");
}

/** The page or a build file: the stored one, so a version is never mixed with the next. */
export async function fromBuild(
  env: WorkerEnv,
  config: WorkerConfig,
  kind: "page" | "file",
  url: string,
): Promise<Response> {
  const cache = await env.caches.open(appCache(config));
  const key = kind === "page" ? config.scope : url;
  return (await cache.match(key, { ignoreVary: true })) ?? env.fetch(url);
}

/** Safari asks for media in byte ranges and will not play a whole-file answer. */
export async function rangeOf(response: Response, range: string | null): Promise<Response> {
  const match = range === null ? null : /^bytes=(\d*)-(\d*)$/.exec(range);
  const [, from = "", to = ""] = match ?? [];
  if (!match || (from === "" && to === "")) return response;
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const start = from === "" ? Math.max(0, size - Number(to)) : Number(from);
  const end = from === "" || to === "" ? size - 1 : Math.min(Number(to), size - 1);
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${String(size)}` },
    });
  const headers = new Headers(response.headers);
  headers.set("Content-Range", `bytes ${String(start)}-${String(end)}/${String(size)}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers });
}

/** An audio file: the stored one, else (not downloaded yet) fetched whole and stored. */
export async function audio(env: WorkerEnv, url: string, range: string | null): Promise<Response> {
  const cache = await env.caches.open(AUDIO_CACHE);
  let response = await cache.match(url, { ignoreVary: true });
  if (!response) {
    response = await env.fetch(url);
    if (!isAudio(response)) return response;
    // A full disk must not stop the sound.
    await cache.put(url, response.clone()).catch(() => undefined);
  }
  return rangeOf(response, range);
}
