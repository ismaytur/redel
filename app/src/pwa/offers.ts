// The browser side of installing and updating; what the app shows is in the two components.
import { SKIP_WAITING } from "./worker";

/** Tells `ready` when a new version waits; `apply` switches to it. Returns a stop function. */
export type UpdateWatch = (ready: (apply: () => void) => void) => () => void;

export function updateWatch(
  container: ServiceWorkerContainer,
  url: string,
  reload: () => void,
  page: Document = document,
): UpdateWatch {
  return (ready) => {
    // A first visit has no worker yet: its taking over is not an update.
    let controlled = container.controller !== null;
    let stopped = false;
    const onChange = () => {
      if (controlled) reload();
      controlled = true;
    };
    container.addEventListener("controllerchange", onChange);
    const offer = (worker: ServiceWorker) => {
      if (!stopped && container.controller)
        ready(() => {
          worker.postMessage(SKIP_WAITING);
        });
    };
    let check: (() => void) | undefined;
    container.register(url).then(
      (registration) => {
        if (registration.waiting) offer(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed") offer(worker);
          });
        });
        // A home-screen app stays open for days, so it looks again each time it is shown.
        check = () => {
          if (page.visibilityState === "visible") void registration.update().catch(() => undefined);
        };
        page.addEventListener("visibilitychange", check);
      },
      () => undefined, // no worker: the app still runs, without offline use
    );
    return () => {
      stopped = true;
      container.removeEventListener("controllerchange", onChange);
      if (check) page.removeEventListener("visibilitychange", check);
    };
  };
}

/** How this device can install the app: a button, written steps (iOS), or not at all. */
export type InstallWay = { kind: "button"; install: () => void } | { kind: "ios" };

export type InstallOffer = (offer: (way: InstallWay | undefined) => void) => () => void;

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface Device {
  userAgent: string;
  maxTouchPoints: number;
  /** Already running from the home screen. */
  standalone: boolean;
}

export const isIos = ({ userAgent, maxTouchPoints }: Device): boolean =>
  /iPhone|iPad|iPod/.test(userAgent) ||
  // An iPad says it is a Mac.
  (userAgent.includes("Macintosh") && maxTouchPoints > 1);

/** Call before the app renders: the browser's install event comes only once. */
export function installOffer(target: EventTarget, device: Device): InstallOffer {
  let way: InstallWay | undefined =
    !device.standalone && isIos(device) ? { kind: "ios" } : undefined;
  const listeners = new Set<(way: InstallWay | undefined) => void>();
  const set = (next: InstallWay | undefined) => {
    way = next;
    for (const listener of listeners) listener(way);
  };
  target.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    const prompt = event as InstallPromptEvent;
    set({
      kind: "button",
      install: () => {
        void prompt.prompt();
        set(undefined); // the event can be used once
      },
    });
  });
  target.addEventListener("appinstalled", () => {
    set(undefined);
  });
  return (listener) => {
    listeners.add(listener);
    listener(way);
    return () => {
      listeners.delete(listener);
    };
  };
}
