import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { fixtureCurriculum, appStorage } from "../testing";
import { downloadWatch, installOffer, updateWatch, type Device } from "./offers";
import { UPDATE_WAIT_MS } from "./useUpdate";

afterEach(cleanup);

const desktop: Device = { userAgent: "Mozilla/5.0 (X11)", maxTouchPoints: 0, standalone: false };
const iphone: Device = { userAgent: "Mozilla/5.0 (iPhone)", maxTouchPoints: 5, standalone: false };

function show(device: Device, storage = appStorage()) {
  const target = new EventTarget();
  render(
    <App storage={storage} content={fixtureCurriculum(3)} install={installOffer(target, device)} />,
  );
  return target;
}

describe("installing", () => {
  it("offers a button when the browser can install, and uses the browser's prompt", async () => {
    const target = show(desktop);
    expect(screen.queryByRole("complementary", { name: "Install" })).toBeNull();
    const prompt = vi.fn(() => Promise.resolve());
    await act(() => {
      target.dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(prompt).toHaveBeenCalledOnce();
  });

  it("tells an iPhone or iPad the Share menu steps", () => {
    show(iphone);
    expect(screen.getByRole("complementary", { name: "Install" }).textContent).toContain(
      "Add to Home Screen",
    );
    cleanup();
    show({ userAgent: "Mozilla/5.0 (Macintosh)", maxTouchPoints: 5, standalone: false });
    expect(screen.getByRole("complementary", { name: "Install" })).toBeTruthy();
  });

  it("offers nothing once the app runs from the home screen", () => {
    show({ ...iphone, standalone: true });
    expect(screen.queryByRole("complementary", { name: "Install" })).toBeNull();
  });

  it("stays away after Not now", () => {
    const storage = appStorage();
    show(iphone, storage);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    cleanup();
    show(iphone, storage);
    expect(screen.queryByRole("complementary", { name: "Install" })).toBeNull();
  });
});

class FakeWorker extends EventTarget {
  state = "installing";
  messages: unknown[] = [];
  postMessage(message: unknown) {
    this.messages.push(message);
  }
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

function fakeContainer(controlled: boolean, waiting: FakeWorker | null = null) {
  const registration = Object.assign(new EventTarget(), {
    waiting,
    installing: null as FakeWorker | null,
    update: vi.fn(() => Promise.resolve()),
  });
  const container = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    register: vi.fn(() => Promise.resolve(registration)),
  });
  const reload = vi.fn();
  const watch = updateWatch(container as unknown as ServiceWorkerContainer, "/sw.js", reload);
  const found = async () => {
    const worker = new FakeWorker();
    registration.installing = worker;
    await act(() => {
      registration.dispatchEvent(new Event("updatefound"));
    });
    return worker;
  };
  const become = (worker: FakeWorker, state: string) =>
    act(() => {
      worker.become(state);
    });
  const takeOver = () =>
    act(() => {
      container.dispatchEvent(new Event("controllerchange"));
    });
  return { watch, found, become, takeOver, reload, registration };
}

describe("updating", () => {
  const open = async (controlled: boolean, waiting: FakeWorker | null = null) => {
    const fake = fakeContainer(controlled, waiting);
    render(<App storage={appStorage()} content={fixtureCurriculum(3)} update={fake.watch} />);
    await act(() => Promise.resolve());
    return fake;
  };
  const start = () => screen.getByRole<HTMLButtonElement>("button", { name: /Start|Updating/ });

  it("looks for a new version when the app opens", async () => {
    const fake = await open(true);
    expect(fake.registration.update).toHaveBeenCalled();
  });

  it("switches to a version found on opening by itself, holding Start meanwhile", async () => {
    const fake = await open(true);
    const worker = await fake.found();
    expect(start().disabled).toBe(true);
    await fake.become(worker, "installed");
    expect(worker.messages).toEqual(["skip-waiting"]);
    expect(screen.queryByRole("button", { name: "Update" })).toBeNull();
    await fake.takeOver();
    expect(fake.reload).toHaveBeenCalledOnce();
  });

  it("applies a version left waiting from last time", async () => {
    const waiting = new FakeWorker();
    await open(true, waiting);
    expect(waiting.messages).toEqual(["skip-waiting"]);
  });

  it("never switches or reloads during a session, only after it", async () => {
    const fake = await open(true);
    fireEvent.click(start());
    const worker = await fake.found();
    await fake.become(worker, "installed");
    await fake.takeOver();
    expect(worker.messages).toEqual([]);
    expect(fake.reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(fake.reload).not.toHaveBeenCalled();
    await act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Back to Today" }));
    });
    expect(fake.reload).toHaveBeenCalled();
  });

  it("gives Start back when the new version fails to install", async () => {
    const fake = await open(true);
    const worker = await fake.found();
    await fake.become(worker, "redundant");
    expect(start().disabled).toBe(false);
  });

  it("does not hold Start for ever on a slow network", async () => {
    vi.useFakeTimers();
    try {
      const fake = await open(true);
      await fake.found();
      await act(() => {
        vi.advanceTimersByTime(UPDATE_WAIT_MS);
      });
      expect(start().disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("holds nothing back and does not reload on the first visit", async () => {
    const fake = await open(false);
    const worker = await fake.found();
    expect(start().disabled).toBe(false);
    await fake.become(worker, "installed");
    await fake.takeOver();
    expect(worker.messages).toEqual([]);
    expect(fake.reload).not.toHaveBeenCalled();
  });
});

describe("the offline download", () => {
  const open = async (storage = appStorage()) => {
    const active = new FakeWorker();
    const container = Object.assign(new EventTarget(), {
      ready: Promise.resolve({ active }),
      startMessages: () => undefined,
    });
    const download = downloadWatch(container as unknown as ServiceWorkerContainer);
    render(<App storage={storage} content={fixtureCurriculum(3)} download={download} />);
    await act(() => Promise.resolve());
    const hear = (done: number, state: string) =>
      act(() => {
        const data = { type: "audio-progress", done, total: 10, state };
        container.dispatchEvent(new MessageEvent("message", { data }));
      });
    return { active, hear };
  };
  const line = () => screen.queryByRole("group", { name: "Offline download" });

  it("asks for the audio on opening, and again for each next batch", async () => {
    const { active, hear } = await open();
    expect(active.messages).toEqual(["download-audio"]);
    await hear(4, "more");
    expect(active.messages).toEqual(["download-audio", "download-audio"]);
  });

  it("keeps asking for batches during a session and on other screens", async () => {
    const { active, hear } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await hear(4, "more");
    expect(active.messages).toHaveLength(2);
    await act(() => {
      location.hash = "#/settings";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await hear(8, "more");
    expect(active.messages).toHaveLength(3);
    location.hash = "";
  });

  it("says when there is no room, not that it is offline", async () => {
    const { hear } = await open();
    await hear(4, "full");
    expect(line()?.textContent).toContain("Not enough space");
  });

  it("asks again when the connection comes back", async () => {
    const { active } = await open();
    await act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(active.messages).toHaveLength(2);
  });

  it("shows quietly how far it is, and the line goes once all is saved", async () => {
    const { hear } = await open();
    await hear(4, "working");
    expect(line()?.textContent).toContain("4 of 10");
    await hear(4, "stopped");
    expect(line()?.textContent).toContain("paused");
    await hear(10, "done");
    expect(line()).toBeNull();
  });

  it("says only once that the whole course is saved", async () => {
    const storage = appStorage();
    const said = () => screen.queryByText("The whole course is saved for offline use");
    const first = await open(storage);
    await first.hear(10, "done");
    expect(said()).toBeTruthy();
    cleanup();
    const again = await open(storage);
    await again.hear(10, "done");
    expect(said()).toBeNull();
  });
});
