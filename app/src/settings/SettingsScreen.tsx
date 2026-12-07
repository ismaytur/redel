import { useState } from "preact/hooks";
import type { Back } from "../back";
import { BackLink } from "../BackLink";
import { BackupSection } from "../backup/BackupSection";
import type { SaveFile } from "../backup/saveFile";
import { changeSetting } from "../progress/record";
import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { MAX_NEW_PER_DAY, REVIEW_CAP } from "../srs/rules";
import type { Clock, ProgressHandle } from "../useProgress";
import "./settings.css";
import { parseNewPerDay } from "./validate";

export interface SettingsScreenProps {
  progress: Progress;
  clock: Clock;
  change: ProgressHandle["change"];
  reset: () => void;
  storage: KeyValueStorage;
  save: SaveFile;
  /** Where Back goes: where the learner came from. */
  back?: Back | undefined;
}

/** The settings, each saved as soon as it is valid; reset asks for confirmation in the page. */
export function SettingsScreen(props: SettingsScreenProps) {
  const { progress, clock, change, reset, storage, save } = props;
  const { newPerDay, audioSpeed } = progress.settings;
  const [perDay, setPerDay] = useState(String(newPerDay.value));
  const [perDayError, setPerDayError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [wasReset, setWasReset] = useState(false);
  // Starts the Backup section afresh after a reset, so it never shows totals that are gone.
  const [resets, setResets] = useState(0);

  return (
    <div class="settings">
      <BackLink back={props.back ?? { href: "#/today", label: "Learn" }} />
      <h1>Settings</h1>
      <a class="settings-back" href="#/help">
        Help: how Redel works
      </a>

      <div class="field">
        <label for="new-per-day">New sentences per day</label>
        <input
          id="new-per-day"
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_NEW_PER_DAY}
          step={1}
          value={perDay}
          aria-invalid={perDayError}
          aria-describedby="new-per-day-help"
          onInput={(event) => {
            const text = event.currentTarget.value;
            setPerDay(text);
            const value = parseNewPerDay(text);
            setPerDayError(value === undefined);
            if (value !== undefined) change((p) => changeSetting(p, "newPerDay", value, clock()));
          }}
        />
        <p id="new-per-day-help" class={perDayError ? "field-help field-help--bad" : "field-help"}>
          {perDayError
            ? `A whole number from 0 to ${String(MAX_NEW_PER_DAY)}.`
            : `0 to ${String(MAX_NEW_PER_DAY)}. A session takes at most ${String(REVIEW_CAP)} reviews; while more are due, new sentences wait.`}
        </p>
      </div>

      <fieldset class="field">
        <legend>Audio speed</legend>
        {([1, 0.75] as const).map((speed) => (
          <label key={speed} class="choice">
            <input
              type="radio"
              name="audio-speed"
              checked={audioSpeed.value === speed}
              onChange={() => {
                change((p) => changeSetting(p, "audioSpeed", speed, clock()));
              }}
            />
            {speed === 1 ? "Normal" : "Slow (0.75×)"}
          </label>
        ))}
        <p class="field-help">Speed of the sound that plays by itself. Replay is always normal.</p>
      </fieldset>

      <BackupSection
        key={resets}
        progress={progress}
        storage={storage}
        clock={clock}
        save={save}
        change={change}
        onMerged={(merged) => {
          setPerDay(String(merged.settings.newPerDay.value));
          setPerDayError(false);
          setWasReset(false);
        }}
      />

      <section class="danger" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset progress</h2>
        <p>
          Erases every sentence's schedule, your history and streak, and flags on this device.
          Settings stay. It cannot be undone.
        </p>
        {confirming ? (
          <div role="alertdialog" aria-labelledby="reset-ask" class="confirm">
            <p id="reset-ask">
              <strong>Erase all progress?</strong>
            </p>
            <div class="confirm-buttons">
              <button
                type="button"
                class="button button--danger"
                onClick={() => {
                  reset();
                  setResets(resets + 1);
                  setConfirming(false);
                  setWasReset(true);
                }}
              >
                Yes, erase everything
              </button>
              <button
                type="button"
                class="button"
                autofocus
                onClick={() => {
                  setConfirming(false);
                }}
              >
                Keep my progress
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            class="button button--danger-outline"
            onClick={() => {
              setWasReset(false);
              setConfirming(true);
            }}
          >
            Reset progress…
          </button>
        )}
        {wasReset && <p role="status">Progress erased.</p>}
      </section>
    </div>
  );
}
