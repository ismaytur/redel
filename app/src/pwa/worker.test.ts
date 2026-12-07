// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  activate,
  audio,
  AUDIO_CACHE,
  BATCH,
  download,
  fromBuild,
  install,
  rangeOf,
  route,
  type Cached,
  type WorkerConfig,
  type WorkerEnv,
} from "./worker";

const config: WorkerConfig = {
  scope: "https://redel.test/",
  version: "v2",
  precache: ["/", "/assets/a.js"],
  audio: ["a.mp3", "b.mp3"],
};

const url = (path: string) => new URL(path, config.scope).href;
const mp3 = () => new Response("0123456789", { headers: { "Content-Type": "audio/mpeg" } });

function fakeEnv(network: (url: string) => Response) {
  const stores = new Map<string, Map<string, Response>>();
  const asked: string[] = [];
  const env: WorkerEnv = {
    caches: {
      open(name) {
        const store = stores.get(name) ?? new Map<string, Response>();
        stores.set(name, store);
        const cache: Cached = {
          match: (key) => Promise.resolve(store.get(key as string)?.clone()),
          put: (key, response) => Promise.resolve(void store.set(key as string, response)),
          keys: () => Promise.resolve([...store.keys()].map((u) => ({ url: u }))),
          delete: (key) => Promise.resolve(store.delete(key)),
        };
        return Promise.resolve(cache);
      },
      keys: () => Promise.resolve([...stores.keys()]),
      delete: (name) => Promise.resolve(stores.delete(name)),
    },
    fetch(asking) {
      asked.push(asking);
      return Promise.resolve(network(asking));
    },
  };
  return { env, stores, asked };
}

const get = (path: string, mode = "cors") => ({ url: url(path), method: "GET", mode });

describe("which requests the worker answers", () => {
  it("answers the page, the build's files and audio", () => {
    expect(route(get("/", "navigate"), config)).toBe("page");
    expect(route(get("/index.html", "navigate"), config)).toBe("page");
    expect(route(get("/assets/a.js"), config)).toBe("file");
    expect(route(get("/audio/abc.mp3"), config)).toBe("audio");
  });

  it("leaves the sync endpoint, other pages, writes and other sites to the network", () => {
    expect(route(get("/api/progress"), config)).toBe("network");
    expect(route(get("/api/progress", "navigate"), config)).toBe("network");
    expect(route(get("/cdn-cgi/access/logout", "navigate"), config)).toBe("network");
    expect(route({ url: url("/assets/a.js"), method: "PUT", mode: "cors" }, config)).toBe(
      "network",
    );
    expect(
      route({ url: "https://other.test/audio/a.mp3", method: "GET", mode: "cors" }, config),
    ).toBe("network");
  });
});

describe("the build's cache", () => {
  it("holds every file after install and serves it without the network", async () => {
    const { env, asked } = fakeEnv((u) => new Response(u));
    await install(env, config);
    asked.length = 0;
    const page = await fromBuild(env, config, "page", url("/index.html"));
    expect(await page.text()).toBe(config.scope);
    await fromBuild(env, config, "file", url("/assets/a.js"));
    expect(asked).toEqual([]);
  });

  it("fails the install when a file is missing, so the old version stays", async () => {
    const { env } = fakeEnv((u) => new Response("", { status: u.endsWith(".js") ? 404 : 200 }));
    await expect(install(env, config)).rejects.toThrow("/assets/a.js");
  });

  it("does not store a redirect to a login page", async () => {
    const { env } = fakeEnv(() => {
      const login = new Response("log in");
      Object.defineProperty(login, "redirected", { value: true });
      return login;
    });
    await expect(install(env, config)).rejects.toThrow();
  });

  it("drops old versions and keeps the audio when a new one takes over", async () => {
    const { env, stores } = fakeEnv(() => new Response(""));
    for (const name of ["redel-app-v1", "redel-app-v2", AUDIO_CACHE]) await env.caches.open(name);
    await activate(env, config);
    expect([...stores.keys()].sort()).toEqual(["redel-app-v2", AUDIO_CACHE]);
  });
});

describe("audio", () => {
  it("is stored when first played and then plays without the network", async () => {
    const { env, asked } = fakeEnv(mp3);
    await audio(env, url("/audio/a.mp3"), null);
    const again = await audio(env, url("/audio/a.mp3"), null);
    expect(await again.text()).toBe("0123456789");
    expect(asked).toHaveLength(1);
  });

  it("is not stored when the answer is not an audio file", async () => {
    const { env, stores } = fakeEnv(
      () => new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    );
    await audio(env, url("/audio/a.mp3"), null);
    expect(stores.get(AUDIO_CACHE)?.size).toBe(0);
  });

  it.each([
    ["bytes=0-1", "01", "bytes 0-1/10"],
    ["bytes=4-", "456789", "bytes 4-9/10"],
    ["bytes=-3", "789", "bytes 7-9/10"],
    ["bytes=8-99", "89", "bytes 8-9/10"],
  ])("answers the range %s from the stored file, as Safari needs", async (range, body, header) => {
    const answer = await rangeOf(mp3(), range);
    expect(answer.status).toBe(206);
    expect(await answer.text()).toBe(body);
    expect(answer.headers.get("Content-Range")).toBe(header);
  });

  it("refuses a range past the end", async () => {
    expect((await rangeOf(mp3(), "bytes=20-")).status).toBe(416);
  });
});

describe("the offline download", () => {
  const held = (stores: Map<string, Map<string, Response>>) =>
    [...(stores.get(AUDIO_CACHE)?.keys() ?? [])].sort();

  it("saves every sentence's audio, which then plays without the network", async () => {
    const { env, stores, asked } = fakeEnv(mp3);
    const seen: number[] = [];
    const last = await download(env, config, (p) => seen.push(p.done));
    expect(last).toMatchObject({ done: 2, total: 2, state: "done" });
    expect(seen).toEqual([0, 1, 2]);
    expect(held(stores)).toEqual([url("/audio/a.mp3"), url("/audio/b.mp3")]);
    asked.length = 0;
    await audio(env, url("/audio/b.mp3"), "bytes=0-1");
    expect(asked).toEqual([]);
  });

  it("fetches only what it lacks, so it resumes where it stopped", async () => {
    let online = false;
    const { env, asked } = fakeEnv((u) => {
      if (!online && u.endsWith("b.mp3")) throw new TypeError("offline");
      return mp3();
    });
    expect(await download(env, config, () => undefined)).toMatchObject({ state: "more", done: 1 });
    expect(await download(env, config, () => undefined)).toMatchObject({ state: "stopped" });
    online = true;
    asked.length = 0;
    expect(await download(env, config, () => undefined)).toMatchObject({ state: "done" });
    expect(asked).toEqual([url("/audio/b.mp3")]);
  });

  it("goes a batch at a time and a few files at once", async () => {
    const many = {
      ...config,
      audio: Array.from({ length: BATCH + 5 }, (_, i) => `${String(i)}.mp3`),
    };
    const { env } = fakeEnv(mp3);
    let flying = 0;
    let most = 0;
    const slow = env.fetch;
    env.fetch = async (u) => {
      most = Math.max(most, ++flying);
      await new Promise((resolve) => setTimeout(resolve, 0));
      flying--;
      return slow(u);
    };
    expect(await download(env, many, () => undefined)).toMatchObject({
      done: BATCH,
      state: "more",
    });
    expect(most).toBe(4);
  });

  it("stops fetching and says so when there is no room", async () => {
    const many = { ...config, audio: Array.from({ length: 20 }, (_, i) => `${String(i)}.mp3`) };
    const { env, asked } = fakeEnv(mp3);
    const open = env.caches.open.bind(env.caches);
    env.caches.open = async (name) => ({
      ...(await open(name)),
      put: () => Promise.reject(new DOMException("full", "QuotaExceededError")),
    });
    expect(await download(env, many, () => undefined)).toMatchObject({ state: "full", done: 0 });
    expect(asked.length).toBeLessThanOrEqual(4);
  });

  it("does not store an answer that is not audio", async () => {
    const { env, stores } = fakeEnv(() => new Response("<html>"));
    expect(await download(env, config, () => undefined)).toMatchObject({ state: "stopped" });
    expect(held(stores)).toEqual([]);
  });
});

describe("an update", () => {
  it("copies the unchanged hashed files instead of fetching them again", async () => {
    const { env, asked } = fakeEnv((u) => new Response(u));
    await install(env, { ...config, version: "v1" });
    asked.length = 0;
    await install(env, { ...config, precache: ["/", "/assets/a.js", "/assets/new.js"] });
    expect(asked.sort()).toEqual([url("/"), url("/assets/new.js")]);
  });

  it("removes the audio no sentence uses any more and keeps the rest", async () => {
    const { env, stores } = fakeEnv(mp3);
    await download(env, config, () => undefined);
    await activate(env, { ...config, audio: ["b.mp3", "c.mp3"] });
    expect([...(stores.get(AUDIO_CACHE)?.keys() ?? [])]).toEqual([url("/audio/b.mp3")]);
  });
});
