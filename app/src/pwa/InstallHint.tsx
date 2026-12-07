import { useEffect, useState } from "preact/hooks";
import type { KeyValueStorage } from "../progress/store";
import type { InstallOffer, InstallWay } from "./offers";

export const INSTALL_DISMISSED_KEY = "redel.install-dismissed";

/** Offers to put the app on the home screen, until it is there or the learner says no. */
export function InstallHint(props: { offer: InstallOffer | undefined; storage: KeyValueStorage }) {
  const { offer, storage } = props;
  const [way, setWay] = useState<InstallWay>();
  const [dismissed, setDismissed] = useState(() => storage.getItem(INSTALL_DISMISSED_KEY) !== null);
  useEffect(
    () =>
      offer?.((next) => {
        setWay(next);
      }),
    [offer],
  );
  if (!way || dismissed) return null;
  return (
    <aside class="offer" aria-label="Install">
      {way.kind === "ios" ? (
        <p>
          To use Redel like an app, and offline: tap Share, then Add to Home Screen. It may keep its
          own progress, so move yours with Export and Import in Settings.
        </p>
      ) : (
        <>
          <p>Install Redel to use it like an app, and offline.</p>
          <button type="button" class="button button--primary" onClick={way.install}>
            Install
          </button>
        </>
      )}
      <button
        type="button"
        class="button button--quiet"
        onClick={() => {
          storage.setItem(INSTALL_DISMISSED_KEY, "1");
          setDismissed(true);
        }}
      >
        Not now
      </button>
    </aside>
  );
}
