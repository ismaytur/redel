import { useEffect, useState } from "preact/hooks";
import { content as bundledContent } from "./content/bundled";
import type { Curriculum } from "./content/load";
import { wholeContent, type ContentSource } from "./content/source";
import { AllContent, useContent } from "./content/useContent";
import type { KeyValueStorage } from "./progress/store";
import { deviceId } from "./progress/store";
import { InstallHint } from "./pwa/InstallHint";
import { UpdatePrompt } from "./pwa/UpdatePrompt";
import type { InstallOffer, UpdateWatch } from "./pwa/offers";
import { PatternsScreen } from "./patterns/PatternsScreen";
import { ProgressScreen } from "./progress-view/ProgressScreen";
import { SCREENS, patternIdFromHash, screenFromHash, type ScreenId } from "./screens";
import { SettingsScreen } from "./settings/SettingsScreen";
import { TodayScreen } from "./today/TodayScreen";
import { useProgress, type Clock } from "./useProgress";

export interface AppProps {
  /** Where progress is kept; the browser's localStorage by default. */
  storage?: KeyValueStorage;
  clock?: Clock;
  /** A whole curriculum, or a source that loads it a unit at a time. */
  content?: Curriculum | ContentSource;
  install?: InstallOffer | undefined;
  update?: UpdateWatch | undefined;
}

const systemClock: Clock = () => new Date();

export function App({
  storage = localStorage,
  clock = systemClock,
  content = bundledContent,
  install,
  update,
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
  const [source] = useState(() => ("load" in content ? content : wholeContent(content)));
  const loaded = useContent(source);
  const handle = useProgress(storage, clock);
  const [device] = useState(() => deviceId(storage, () => crypto.randomUUID()));

  return (
    <div class="shell">
      <main class="screen">
        <UpdatePrompt watch={update} />
        {handle.notice && (
          <p class="notice" role="alert">
            {handle.notice}
          </p>
        )}
        {screen === "today" && (
          <TodayScreen
            progress={handle.progress}
            curriculum={loaded.curriculum}
            need={loaded.need}
            loadFailed={loaded.failed}
            clock={clock}
            device={device}
            change={handle.change}
            aside={<InstallHint offer={install} storage={storage} />}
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
          <AllContent title="Progress" source={source} handle={loaded}>
            <ProgressScreen
              progress={handle.progress}
              curriculum={loaded.curriculum}
              clock={clock}
            />
          </AllContent>
        )}
        {screen === "patterns" && (
          <AllContent title="Patterns" source={source} handle={loaded}>
            <PatternsScreen
              progress={handle.progress}
              curriculum={loaded.curriculum}
              patternId={patternIdFromHash(hash)}
            />
          </AllContent>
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
