// The browser side of installing, updating and downloading; what the app shows is in components.
import { z } from "zod";
import { DOWNLOAD_AUDIO, PROGRESS_MESSAGE, SKIP_WAITING } from "./worker";

/** Where a new version stands. `apply` switches to it, or reloads once it has taken over. */
export type Update =
  { kind: "none" } | { kind: "downloading" } | { kind: "ready"; apply: () => void };

/** Reports a new version as it comes. Returns a stop function. */
export type UpdateWatch = (tell: (update: Update) => void) => () => void;

export function updateWatch(
  container: ServiceWorkerContainer,
  url: string,
  reload: () => void,
  page: Document = document,
): UpdateWatch {
  return (tell) => {
    // A first visit has no worker yet: its install and taking over are not an update.
    let controlled = container.controller !== null;
    let stopped = false;
    const say = (update: Update) => {
      if (!stopped && container.controller) tell(update);
    };
    const onChange = () => {
      if (controlled) say({ kind: "ready", apply: reload });
      controlled = true;
    };
    container.addEventListener("controllerchange", onChange);
    const ready = (worker: ServiceWorker) => {
      say({
        kind: "ready",
        apply: () => {
          worker.postMessage(SKIP_WAITING);
        },
      });
    };
    const follow = (worker: ServiceWorker | null) => {
      if (!worker) return;
      say({ kind: "downloading" });
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") ready(worker);
        // A failed install: the old version carries on.
        if (worker.state === "redundant") say({ kind: "none" });
      });
    };
    let check: (() => void) | undefined;
    container.register(url).then(
      (registration) => {
        if (registration.waiting) ready(registration.waiting);
        else follow(registration.installing);
        registration.addEventListener("updatefound", () => {
          follow(registration.installing);
        });
        // Looks on opening, and again each time a home-screen app left open is shown.
        check = () => {
          if (page.visibilityState === "visible") void registration.update().catch(() => undefined);
        };
        check();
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

const audioProgress = z.object({
  type: z.literal(PROGRESS_MESSAGE),
  done: z.int().min(0),
  total: z.int().min(0),
  state: z.enum(["working", "more", "done", "stopped", "full"]),
});

export type Download = Omit<z.infer<typeof audioProgress>, "type">;

/** Keeps the worker downloading the audio, and reports how far it is. */
export type DownloadWatch = (show: (download: Download) => void) => () => void;

export function downloadWatch(
  container: ServiceWorkerContainer,
  page: Document = document,
  network: EventTarget = window,
): DownloadWatch {
  return (show) => {
    let stopped = false;
    const ask = () => {
      void container.ready.then((registration) => {
        if (!stopped) registration.active?.postMessage(DOWNLOAD_AUDIO);
      });
    };
    const onMessage = (event: Event) => {
      const message = audioProgress.safeParse((event as MessageEvent<unknown>).data);
      if (!message.success) return;
      show(message.data);
      if (message.data.state === "more") ask();
    };
    // The browser stops an idle app's worker, so each return to it asks again.
    const onShown = () => {
      if (page.visibilityState === "visible") ask();
    };
    container.addEventListener("message", onMessage);
    container.startMessages();
    page.addEventListener("visibilitychange", onShown);
    network.addEventListener("online", ask);
    ask();
    return () => {
      stopped = true;
      container.removeEventListener("message", onMessage);
      page.removeEventListener("visibilitychange", onShown);
      network.removeEventListener("online", ask);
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
