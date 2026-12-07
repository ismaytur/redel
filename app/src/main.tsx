import { render } from "preact";
import { App } from "./App";
import { installOffer, updateWatch } from "./pwa/offers";
import "./tokens.css";
import "./app.css";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no #app");

const standalone =
  matchMedia("(display-mode: standalone)").matches ||
  ("standalone" in navigator && navigator.standalone === true);
const install = installOffer(window, {
  userAgent: navigator.userAgent,
  maxTouchPoints: navigator.maxTouchPoints,
  standalone,
});

// The worker only exists in a build, so dev always shows the files as they are.
const update =
  import.meta.env.PROD && "serviceWorker" in navigator
    ? updateWatch(navigator.serviceWorker, `${import.meta.env.BASE_URL}sw.js`, () => {
        location.reload();
      })
    : undefined;
// Asks the browser not to evict progress and cached audio; WebKit grants it to home-screen apps.
if (standalone && "storage" in navigator) void navigator.storage.persist();

render(<App install={install} update={update} />, root);
