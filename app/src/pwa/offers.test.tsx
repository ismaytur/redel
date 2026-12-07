import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { fixtureCurriculum, memoryStorage } from "../testing";
import { installOffer, updateWatch, type Device } from "./offers";

afterEach(cleanup);

const desktop: Device = { userAgent: "Mozilla/5.0 (X11)", maxTouchPoints: 0, standalone: false };
const iphone: Device = { userAgent: "Mozilla/5.0 (iPhone)", maxTouchPoints: 5, standalone: false };

function show(device: Device, storage = memoryStorage()) {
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
    const storage = memoryStorage();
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
}

function fakeContainer(controlled: boolean) {
  const registration = Object.assign(new EventTarget(), {
    waiting: null,
    installing: null as FakeWorker | null,
    update: () => Promise.resolve(),
  });
  const container = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    register: vi.fn(() => Promise.resolve(registration)),
  });
  const reload = vi.fn();
  const watch = updateWatch(container as unknown as ServiceWorkerContainer, "/sw.js", reload);
  const newVersion = async () => {
    const worker = new FakeWorker();
    registration.installing = worker;
    registration.dispatchEvent(new Event("updatefound"));
    await act(() => {
      worker.state = "installed";
      worker.dispatchEvent(new Event("statechange"));
    });
    return worker;
  };
  const takeOver = () => container.dispatchEvent(new Event("controllerchange"));
  return { watch, newVersion, takeOver, reload };
}

describe("updating", () => {
  const open = async (controlled: boolean) => {
    const fake = fakeContainer(controlled);
    render(<App storage={memoryStorage()} content={fixtureCurriculum(3)} update={fake.watch} />);
    await act(() => Promise.resolve());
    return fake;
  };

  it("shows Update for a new version, and switches only when it is tapped", async () => {
    const fake = await open(true);
    const worker = await fake.newVersion();
    expect(worker.messages).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    expect(worker.messages).toEqual(["skip-waiting"]);
    fake.takeOver();
    expect(fake.reload).toHaveBeenCalledOnce();
  });

  it("says nothing and does not reload on the first visit", async () => {
    const fake = await open(false);
    await fake.newVersion();
    fake.takeOver();
    expect(screen.queryByRole("button", { name: "Update" })).toBeNull();
    expect(fake.reload).not.toHaveBeenCalled();
  });
});
