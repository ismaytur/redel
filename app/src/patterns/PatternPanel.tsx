import { useEffect, useRef } from "preact/hooks";
import type { AudioPlayer } from "../card/audio";
import type { Curriculum } from "../content/load";
import { PatternBody } from "./PatternsScreen";
import "./patterns.css";

export interface PatternPanelProps {
  patternId: string;
  curriculum: Curriculum;
  onClose: () => void;
  player?: AudioPlayer | undefined;
}

const FOCUSABLE = "a[href], button:not([disabled]), input, select, textarea, [tabindex]";

/** A pattern over the card, so the card stays as it was: Close or Escape returns to it. */
export function PatternPanel({ patternId, curriculum, onClose, player }: PatternPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      } else if (event.key === "Tab" && panel.current) {
        // Focus stays in the panel while it is open.
        const all = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const first = all[0];
        const last = all.at(-1);
        const inside = panel.current.contains(document.activeElement);
        if (event.shiftKey && (!inside || document.activeElement === first)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      // Back to the link that opened it, if it is still there.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  const pattern = curriculum.patterns.get(patternId);
  return (
    <div class="panel-backdrop" onClick={onClose}>
      <div
        ref={panel}
        class="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div class="panel-head">
          <h2 id="panel-title">{pattern?.title ?? "Pattern"}</h2>
          <button ref={close} type="button" class="button" onClick={onClose}>
            Close
          </button>
        </div>
        {pattern ? (
          <>
            <PatternBody pattern={pattern} curriculum={curriculum} player={player} />
            <a class="back" href={`#/patterns/${patternId}`}>
              Open the full pattern page →
            </a>
          </>
        ) : (
          <p class="empty">There is no such pattern.</p>
        )}
      </div>
    </div>
  );
}
