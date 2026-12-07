import { useState } from "preact/hooks";
import { contentAudioUrl, type AudioPlayer } from "../card/audio";
import { defaultPlayer } from "../card/SentenceCard";
import type { SoundItem } from "../content/schema";
import { sounds } from "../content/sounds";
import type { Back } from "../back";
import { BackLink } from "../BackLink";
import "./help.css";

const TO_HELP: Back = { href: "#/help", label: "Help" };

/** õ, ä, ö, ü and length: words that differ in one sound, each to be heard. */
export function SoundsPage({
  player,
  back = TO_HELP,
}: {
  player?: AudioPlayer | undefined;
  /** Where Back goes: where the learner came from. */
  back?: Back | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const play = (url: string) => {
    setFailed(false);
    (player ?? defaultPlayer()).play(url, 1).catch(() => {
      setFailed(true);
    });
  };
  const row = (item: SoundItem, index: number) => {
    const spoken = item.phrase?.et ?? item.et;
    const url = contentAudioUrl({ id: spoken, audio: item.audio });
    return (
      <li key={index}>
        {url !== undefined && (
          <button
            type="button"
            class="button sounds-play"
            aria-label={`Play: ${spoken}`}
            onClick={() => {
              play(url);
            }}
          >
            ▶
          </button>
        )}
        <span class="sounds-text">
          <strong lang="et">{item.et}</strong> <span>{item.en}</span>
          {item.phrase && (
            <>
              <br />
              <span lang="et">{item.phrase.et}</span> <span>({item.phrase.en})</span>
            </>
          )}
        </span>
      </li>
    );
  };
  return (
    <div class="help">
      <BackLink back={back} />
      <h1>Sounds of Estonian</h1>
      <p>
        Each box holds words that differ in one sound. Play them one after another and say them
        after the voice. Stress the first syllable.
      </p>
      {failed && <p role="status">The sound would not play.</p>}
      {sounds.groups.map((group) => (
        <section key={group.id} class="help-section" aria-label={group.title}>
          <h2>{group.title}</h2>
          <p>{group.intro}</p>
          {group.pairs.map((pair) => (
            <ul key={pair.id} class="sounds-pair">
              {pair.items.map(row)}
            </ul>
          ))}
        </section>
      ))}
    </div>
  );
}
