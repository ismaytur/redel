import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { backFor, CARD_HASH, nextTrail } from "./back";
import { content as bundledContent } from "./content/bundled";
import type { Curriculum } from "./content/load";
import { wholeContent, type ContentSource } from "./content/source";
import { AllContent, useContent } from "./content/useContent";
import type { KeyValueStorage } from "./progress/store";
import { deviceId } from "./progress/store";
import { BackupReminder } from "./backup/BackupReminder";
import { saveFile, type SaveFile } from "./backup/saveFile";
import { HelpScreen, helpTopicFromHash } from "./help/HelpScreen";
import { Intro } from "./help/Intro";
import { SoundsPage } from "./help/SoundsPage";
import { hasSeenIntro, markIntroSeen, needsHomeScreen } from "./help/first-run";
import { InstallHint } from "./pwa/InstallHint";
import { OfflineStatus } from "./pwa/OfflineStatus";
import { useDownload } from "./pwa/useDownload";
import { useUpdate } from "./pwa/useUpdate";
import type { DownloadWatch, InstallOffer, UpdateWatch } from "./pwa/offers";
import { GrammarScreen } from "./patterns/GrammarScreen";
import { PatternsScreen } from "./patterns/PatternsScreen";
import { ProgressScreen } from "./progress-view/ProgressScreen";
import { UnitScreen } from "./progress-view/UnitScreen";
import {
  SCREENS,
  patternIdFromHash,
  progressUnitFromHash,
  screenFromHash,
  storyIdFromHash,
  type ScreenId,
} from "./screens";
import { StoryScreen } from "./story/StoryScreen";
import { SettingsScreen } from "./settings/SettingsScreen";
import { saveSession } from "./today/stored-session";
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
  download?: DownloadWatch | undefined;
  /** Hands the learner a file; the browser's download or share by default. */
  save?: SaveFile;
}

const systemClock: Clock = () => new Date();

export function App({
  storage = localStorage,
  clock = systemClock,
  content = bundledContent,
  install,
  update,
  download,
  save = saveFile,
}: AppProps) {
  const [hash, setHash] = useState(location.hash);
  const screen: ScreenId = screenFromHash(hash);
  // The places visited, for Back: it returns to where the learner came from.
  const [trail, setTrail] = useState(() => nextTrail([], location.hash, false));
  const back = backFor(trail);
  const unit = progressUnitFromHash(hash);
  const [inSession, setInSession] = useState(false);
  // A card on screen when the learner leaves: Back returns to it.
  const onCardRef = useRef(false);
  const setOnCard = useCallback((onCard: boolean) => {
    onCardRef.current = onCard;
  }, []);
  useEffect(() => {
    const onHash = () => {
      setTrail((was) => nextTrail(was, location.hash, onCardRef.current));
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
  // A story being read holds a new version back, as a session does.
  const updating = useUpdate(update, inSession || screen === "story");
  const downloaded = useDownload(download);
  const [device] = useState(() => deviceId(storage, () => crypto.randomUUID()));
  // Shown once on a device, over whatever screen opened; Help opens it again.
  const [intro, setIntro] = useState(() => !hasSeenIntro(storage));

  if (intro) {
    return (
      <div class="shell">
        <main class="screen">
          <Intro
            homeScreen={needsHomeScreen(install)}
            newPerDay={handle.progress.settings.newPerDay.value}
            onClose={() => {
              markIntroSeen(storage);
              setIntro(false);
              scrollTo(0, 0);
            }}
          />
        </main>
      </div>
    );
  }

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
            curriculum={loaded.curriculum}
            need={loaded.need}
            loadFailed={loaded.failed}
            clock={clock}
            device={device}
            storage={storage}
            change={handle.change}
            restore={handle.restore}
            resume={hash === CARD_HASH}
            onSession={setInSession}
            onCard={setOnCard}
            updating={updating}
            aside={
              <>
                <BackupReminder
                  progress={handle.progress}
                  storage={storage}
                  clock={clock}
                  save={save}
                />
                <OfflineStatus download={downloaded} storage={storage} />
                <InstallHint offer={install} storage={storage} />
              </>
            }
          />
        )}
        {screen === "story" && (
          <StoryScreen
            ladderId={storyIdFromHash(hash) ?? ""}
            curriculum={loaded.curriculum}
            need={loaded.need}
            loadFailed={loaded.failed}
            speed={handle.progress.settings.audioSpeed.value}
            back={back}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen
            progress={handle.progress}
            clock={clock}
            change={handle.change}
            reset={() => {
              // An unfinished session would hold cards from the progress just wiped.
              saveSession(storage, undefined);
              handle.reset();
            }}
            storage={storage}
            save={save}
            back={back}
          />
        )}
        {screen === "help" && helpTopicFromHash(hash) === "sounds" && <SoundsPage back={back} />}
        {screen === "help" && helpTopicFromHash(hash) !== "sounds" && (
          <HelpScreen
            topic={helpTopicFromHash(hash)}
            back={back}
            onIntro={() => {
              setIntro(true);
              scrollTo(0, 0);
            }}
          />
        )}
        {screen === "progress" && (
          <AllContent title="Progress" source={source} handle={loaded}>
            {unit === undefined ? (
              <ProgressScreen
                progress={handle.progress}
                curriculum={loaded.curriculum}
                clock={clock}
              />
            ) : (
              <UnitScreen
                unit={unit}
                progress={handle.progress}
                curriculum={loaded.curriculum}
                back={back}
              />
            )}
          </AllContent>
        )}
        {screen === "patterns" && (
          <AllContent title="Patterns" source={source} handle={loaded}>
            <PatternsScreen
              progress={handle.progress}
              curriculum={loaded.curriculum}
              patternId={patternIdFromHash(hash)}
              back={back}
            />
          </AllContent>
        )}
        {screen === "grammar" && (
          <GrammarScreen
            patterns={loaded.curriculum.patterns}
            ladders={loaded.curriculum.ladders}
            back={back}
          />
        )}
      </main>
      <nav class="tabs" aria-label="Main">
        {SCREENS.map((s) => (
          <a
            key={s.id}
            href={`#/${s.id}`}
            aria-current={
              s.id === screen ||
              (s.id === "today" && (screen === "settings" || screen === "help")) ||
              (s.id === "patterns" && screen === "grammar") ||
              (s.id === screenFromHash(back.href) && screen === "story")
                ? "page"
                : undefined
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
