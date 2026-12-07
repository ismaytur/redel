import type { Curriculum } from "../content/load";
import { unitTitleOf } from "../content/outline";
import { UnitName } from "../content/UnitName";
import type { Progress } from "../progress/schema";
import { Bar } from "./Bar";
import { ladderProgress, type LadderProgress } from "./stats";
import "./progress-view.css";

export interface UnitScreenProps {
  unit: number;
  progress: Progress;
  curriculum: Curriculum;
}

/** A unit's ladders, how far each is learned, and its story. */
export function UnitScreen({ unit, progress, curriculum }: UnitScreenProps) {
  const ladders = ladderProgress(progress, curriculum, unit);
  return (
    <div class="progress-view">
      <a class="back" href="#/progress">
        ← Progress
      </a>
      <h1>
        <UnitName unit={unit} title={unitTitleOf(curriculum.ladders, unit)} />
      </h1>
      {ladders.length === 0 ? (
        <p class="empty">There is no such unit.</p>
      ) : (
        <ol class="ladders">
          {ladders.map((l) => (
            <Ladder key={l.id} ladder={l} />
          ))}
        </ol>
      )}
    </div>
  );
}

function Ladder({ ladder }: { ladder: LadderProgress }) {
  const { id, number, title, story, met, learned, total } = ladder;
  return (
    <li>
      <p class="ladder-title">
        {number}. <span lang="et">{title ?? "Ladder"}</span>
      </p>
      <div class="ladder-bar">
        <Bar value={learned} max={total} label={`Ladder ${String(number)} learned`} />
        <span class="unit-count">
          {learned} of {total}
        </span>
      </div>
      {story &&
        (met === total ? (
          <a class="story-link" href={`#/story/${id}`}>
            Read and listen to the whole story
          </a>
        ) : (
          <p class="story-locked">
            Story: {met} of {total} sentences met
          </p>
        ))}
    </li>
  );
}
