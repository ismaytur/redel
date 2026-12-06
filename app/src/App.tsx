import { useEffect, useState } from "preact/hooks";
import { curriculum } from "./content/bundled";
import type { Curriculum } from "./content/load";
import type { KeyValueStorage } from "./progress/store";
import { deviceId } from "./progress/store";
import { PatternsScreen } from "./patterns/PatternsScreen";
import { ProgressScreen } from "./progress-view/ProgressScreen";
import {
  SETTINGS_SCREEN,
  SCREENS,
  patternIdFromHash,
  screenFromHash,
  type ScreenId,
} from "./screens";
import { SettingsScreen } from "./settings/SettingsScreen";
import { TodayScreen } from "./today/TodayScreen";
import { useProgress, type Clock } from "./useProgress";

export interface AppProps {
  /** Where progress is kept; the browser's localStorage by default. */
  storage?: KeyValueStorage;
  clock?: Clock;
  content?: Curriculum;
}

const systemClock: Clock = () => new Date();

export function App({
  storage = localStorage,
  clock = systemClock,
  content = curriculum,
}: AppProps) {
  const [hash, setHash] = useState(location.hash);
  const screen: ScreenId = screenFromHash(hash);
  useEffect(() => {
    const onHash = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onHash);
    return () => {
      removeEventListener("hashchange", onHash);
    };
  }, []);
  const handle = useProgress(storage, clock);
  const [device] = useState(() => deviceId(storage, () => crypto.randomUUID()));
  const current = [...SCREENS, SETTINGS_SCREEN].find((s) => s.id === screen) ?? SCREENS[0];

  return (
    <div class="shell">
      <main class="screen">
        {handle.notice && (
          <p class="notice" role="alert">
            {handle.notice}
          </p>
        )}
        {screen === "today" && (
          <TodayScreen
            progress={handle.progress}
            curriculum={content}
            clock={clock}
            device={device}
            change={handle.change}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen
            progress={handle.progress}
            clock={clock}
            change={handle.change}
            reset={handle.reset}
          />
        )}
        {screen === "progress" && (
          <ProgressScreen progress={handle.progress} curriculum={content} clock={clock} />
        )}
        {screen === "patterns" && (
          <PatternsScreen
            progress={handle.progress}
            curriculum={content}
            patternId={patternIdFromHash(hash)}
          />
        )}
        {screen !== "today" &&
          screen !== "settings" &&
          screen !== "patterns" &&
          screen !== "progress" && (
            <>
              <h1>{current.label}</h1>
              <p class="empty">Nothing here yet.</p>
            </>
          )}
      </main>
      <nav class="tabs" aria-label="Main">
        {SCREENS.map((s) => (
          <a
            key={s.id}
            href={`#/${s.id}`}
            aria-current={
              s.id === screen || (s.id === "today" && screen === "settings") ? "page" : undefined
            }
            class="tab"
          >
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
