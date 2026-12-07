// What the service worker does, apart from the browser's events, so it can be tested.

export const APP_CACHE_PREFIX = "redel-app-";
/** Kept across versions: an audio file's name changes when its sound does. */
export const AUDIO_CACHE = "redel-audio";
export const SKIP_WAITING = "skip-waiting";

export interface WorkerConfig {
  /** The folder the app is served from, as a full URL ending in `/`. */
  scope: string;
  version: string;
  /** Paths of the build's files, the page itself as the folder. */
  precache: readonly string[];
}

export type Cached = Pick<Cache, "match" | "put">;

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

/** Stores the whole build; one file missing fails the install and the old version stays. */
export async function install(env: WorkerEnv, config: WorkerConfig): Promise<void> {
  const cache = await env.caches.open(appCache(config));
  await Promise.all(
    config.precache.map(async (path) => {
      const url = new URL(path, config.scope).href;
      const response = await env.fetch(url, { cache: "no-cache" });
      if (!keepable(response)) throw new Error(`not cached: ${path}`);
      await cache.put(url, response);
    }),
  );
}

export async function activate(env: WorkerEnv, config: WorkerConfig): Promise<void> {
  const names = await env.caches.keys();
  await Promise.all(
    names
      .filter((n) => n.startsWith(APP_CACHE_PREFIX) && n !== appCache(config))
      .map((n) => env.caches.delete(n)),
  );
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

/** An audio file: the stored one, else fetched whole and stored as it is first played. */
export async function audio(env: WorkerEnv, url: string, range: string | null): Promise<Response> {
  const cache = await env.caches.open(AUDIO_CACHE);
  let response = await cache.match(url, { ignoreVary: true });
  if (!response) {
    response = await env.fetch(url);
    if (!keepable(response) || !response.headers.get("Content-Type")?.startsWith("audio/"))
      return response;
    // A full disk must not stop the sound.
    await cache.put(url, response.clone()).catch(() => undefined);
  }
  return rangeOf(response, range);
}
