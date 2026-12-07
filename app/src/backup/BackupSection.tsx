import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Progress } from "../progress/schema";
import type { KeyValueStorage } from "../progress/store";
import { importProgress } from "../progress/sync";
import { localDate, type LocalDate } from "../srs/days";
import type { Clock, ProgressHandle } from "../useProgress";
import { exportBackup } from "./exportBackup";
import { holdsOf, previewBackup, type Holds, type Problem } from "./preview";
import type { SaveFile } from "./saveFile";

const PROBLEMS: Record<Problem, string> = {
  foreign: "That file is not a Redel backup.",
  newer: "That backup is from a newer version of Redel. Update the app, then import it again.",
  damaged: "That backup is damaged and cannot be read.",
};

type Step =
  | { at: "idle" }
  | { at: "preview"; name: string; text: string; holds: Holds; madeOn: LocalDate | undefined }
  | { at: "merged"; holds: Holds }
  | { at: "failed"; message: string };

const unchanged = (why: string): Step => ({ at: "failed", message: `${why} Nothing was changed.` });

function HoldsText({ holds, madeOn }: { holds: Holds; madeOn?: LocalDate | undefined }) {
  const { sentences, lastDay } = holds;
  const parts = [
    `${String(sentences)} ${sentences === 1 ? "sentence" : "sentences"} studied`,
    lastDay && `last studied ${lastDay}`,
    madeOn && `backup made ${madeOn}`,
  ];
  return <p>{parts.filter(Boolean).join(" · ")}</p>;
}

/** Export the progress file, or import one: shown first, merged only on Merge. */
export function BackupSection(props: {
  progress: Progress;
  storage: KeyValueStorage;
  clock: Clock;
  save: SaveFile;
  change: ProgressHandle["change"];
  onMerged: (merged: Progress) => void;
}) {
  const { progress, storage, clock, save, change, onMerged } = props;
  const [step, setStep] = useState<Step>({ at: "idle" });
  const [exportFailed, setExportFailed] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const mergeButton = useRef<HTMLButtonElement>(null);

  // A keyboard user lands on Merge when the preview appears.
  useLayoutEffect(() => {
    if (step.at === "preview") mergeButton.current?.focus();
  }, [step]);

  const read = async (file: File) => {
    let text: string;
    try {
      text = await file.text();
    } catch {
      setStep(unchanged("That file could not be read."));
      return;
    }
    const preview = previewBackup(text, file.name);
    setStep(
      preview.ok
        ? { at: "preview", name: file.name, text, holds: preview.holds, madeOn: preview.madeOn }
        : unchanged(PROBLEMS[preview.problem]),
    );
  };

  const merge = (text: string) => {
    let merged: Progress | undefined;
    try {
      merged = change((current) => importProgress(current, text));
    } catch {
      // The browser refused the write (storage full).
      merged = undefined;
    }
    // Said here too: the screen's notice may be out of sight.
    if (merged === undefined) {
      setStep(unchanged("The merged progress could not be saved."));
      return;
    }
    onMerged(merged);
    setStep({ at: "merged", holds: holdsOf(merged) });
  };

  const done = () => {
    importButton.current?.focus();
  };

  return (
    <section class="backup" aria-labelledby="backup-title">
      <h2 id="backup-title">Backup</h2>
      <p>
        Your progress is kept on this device only. Export saves it as a file; Import merges a file
        into what is here, so nothing is lost.
      </p>
      <div class="confirm-buttons">
        <button
          type="button"
          class="button"
          onClick={() => {
            setExportFailed(false);
            exportBackup(progress, storage, localDate(clock()), save).catch(() => {
              setExportFailed(true);
            });
          }}
        >
          Export
        </button>
        <button
          ref={importButton}
          type="button"
          class="button"
          onClick={() => {
            picker.current?.click();
          }}
        >
          Import…
        </button>
      </div>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        hidden
        onChange={(event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          // Cleared, so picking the same file again is a change again.
          input.value = "";
          if (file) void read(file);
        }}
      />
      {exportFailed && (
        <p role="alert" class="backup-bad">
          The export did not work. Try again.
        </p>
      )}
      {step.at === "preview" && (
        <div role="group" aria-labelledby="import-ask" class="preview">
          <p id="import-ask">
            <strong>Merge {step.name}?</strong>
          </p>
          <HoldsText holds={step.holds} madeOn={step.madeOn} />
          <div class="confirm-buttons">
            <button
              ref={mergeButton}
              type="button"
              class="button button--primary"
              onClick={() => {
                done();
                merge(step.text);
              }}
            >
              Merge
            </button>
            <button
              type="button"
              class="button"
              onClick={() => {
                done();
                setStep({ at: "idle" });
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {step.at === "merged" && (
        <div role="status">
          <p>
            <strong>Merged.</strong> This device now holds:
          </p>
          <HoldsText holds={step.holds} />
        </div>
      )}
      {step.at === "failed" && (
        <p role="alert" class="backup-bad">
          {step.message}
        </p>
      )}
    </section>
  );
}
