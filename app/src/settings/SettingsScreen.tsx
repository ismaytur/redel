import { useState } from "preact/hooks";
import { changeSetting } from "../progress/record";
import type { Progress } from "../progress/schema";
import { MAX_NEW_PER_DAY } from "../srs/rules";
import type { Clock } from "../useProgress";
import "./settings.css";
import { parseExamDate, parseNewPerDay } from "./validate";

export interface SettingsScreenProps {
  progress: Progress;
  clock: Clock;
  change: (change: (progress: Progress) => Progress) => void;
  reset: () => void;
}

/** The settings, each saved as soon as it is valid; reset asks for confirmation in the page. */
export function SettingsScreen({ progress, clock, change, reset }: SettingsScreenProps) {
  const { newPerDay, examDate, audioSpeed } = progress.settings;
  const [perDay, setPerDay] = useState(String(newPerDay.value));
  const [perDayError, setPerDayError] = useState(false);
  const [dateError, setDateError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [wasReset, setWasReset] = useState(false);

  return (
    <div class="settings">
      <a class="settings-back" href="#/today">
        ← Today
      </a>
      <h1>Settings</h1>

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
            : `0 to ${String(MAX_NEW_PER_DAY)}. Reviews are never limited.`}
        </p>
      </div>

      <div class="field">
        <label for="exam-date">Exam date</label>
        <input
          id="exam-date"
          type="date"
          value={examDate.value ?? ""}
          aria-invalid={dateError}
          aria-describedby="exam-date-help"
          onInput={(event) => {
            const value = parseExamDate(event.currentTarget.value);
            setDateError(value === undefined);
            if (value !== undefined) change((p) => changeSetting(p, "examDate", value, clock()));
          }}
        />
        <p id="exam-date-help" class={dateError ? "field-help field-help--bad" : "field-help"}>
          {dateError
            ? "That is not a date."
            : "From five months before it, a day ends with an exam task. Empty for none."}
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
        <p class="field-help">The speed sound plays at by itself. Replay is always normal.</p>
      </fieldset>

      <section class="danger" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset progress</h2>
        <p>
          Erases every sentence's schedule, your history and streak, flags and mock scores on this
          device. Settings stay. It cannot be undone.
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
