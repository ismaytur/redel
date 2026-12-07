import type { Curriculum } from "../content/load";
import type { Progress } from "../progress/schema";
import { localDate } from "../srs/days";
import type { Clock } from "../useProgress";
import { progressStats, type ProgressStats } from "./stats";
import "./progress-view.css";

export interface ProgressScreenProps {
  progress: Progress;
  curriculum: Curriculum;
  clock: Clock;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      class="bar"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div class="bar-fill" style={{ width: `${String(max === 0 ? 0 : (value / max) * 100)}%` }} />
    </div>
  );
}

const weekLabel = (stats: ProgressStats, index: number) =>
  index === 0 ? "Last 7 days" : `${String(index)} ${plural(index, "week", "weeks")} earlier`;

export function ProgressScreen({ progress, curriculum, clock }: ProgressScreenProps) {
  const stats = progressStats(progress, curriculum, localDate(clock()));
  const peak = Math.max(1, ...stats.weeks.map((w) => w.minutes));
  return (
    <div class="progress-view">
      <h1>Progress</h1>
      <ul class="figures" aria-label="Totals">
        <li>
          <strong>{stats.streak}</strong> {plural(stats.streak, "day", "days")} in a row
        </li>
        <li>
          <strong>{stats.patterns.met}</strong> of {stats.patterns.total} patterns met
        </li>
        <li>
          <strong>{stats.words}</strong> {plural(stats.words, "word", "words")} known
        </li>
      </ul>

      <section aria-labelledby="units-h">
        <h2 id="units-h">Sentences learned</h2>
        {stats.units.length === 0 ? (
          <p class="empty">No sentences yet.</p>
        ) : (
          <ul class="units">
            {stats.units.map((u) => (
              <li key={u.unit}>
                <span class="unit-name">Unit {u.unit}</span>
                <Bar value={u.learned} max={u.total} label={`Unit ${String(u.unit)} learned`} />
                <span class="unit-count">
                  {u.learned} of {u.total}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stats.stories.length > 0 && (
        <section aria-labelledby="stories-h">
          <h2 id="stories-h">Stories</h2>
          <ul class="stories">
            {stats.stories.map((s) => (
              <li key={s.ladder.id}>
                <span class="unit-name">Unit {s.ladder.unit}</span>
                {s.met === s.total ? (
                  <a href={`#/story/${s.ladder.id}`} lang="et">
                    {s.ladder.title}
                  </a>
                ) : (
                  <span class="story-locked">
                    <span lang="et">{s.ladder.title}</span>: {s.met} of {s.total} sentences met
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="weeks-h">
        <h2 id="weeks-h">Minutes per week</h2>
        <ul class="units">
          {stats.weeks.map((w, i) => (
            <li key={w.end}>
              <span class="unit-name">{weekLabel(stats, i)}</span>
              <Bar value={w.minutes} max={peak} label={weekLabel(stats, i)} />
              <span class="unit-count">{w.minutes} min</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="flags-h">
        <h2 id="flags-h">Flagged sentences</h2>
        {stats.flagged.length === 0 ? (
          <p class="empty">None flagged.</p>
        ) : (
          <ul class="flagged">
            {stats.flagged.map((f) => (
              <li key={f.sentenceId}>
                <p class="flag-et">{f.et ?? "(no longer in the content)"}</p>
                {f.en !== undefined && <p class="flag-en">{f.en}</p>}
                {f.note !== "" && <p class="flag-note">{f.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
