import type { Curriculum } from "../content/load";
import { UnitName } from "../content/UnitName";
import type { Progress } from "../progress/schema";
import { localDate, type LocalDate } from "../srs/days";
import type { Clock } from "../useProgress";
import { unitHash } from "../screens";
import { Bar } from "./Bar";
import { progressStats, type Finish, type ProgressStats } from "./stats";
import "./progress-view.css";

export interface ProgressScreenProps {
  progress: Progress;
  curriculum: Curriculum;
  clock: Clock;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const longDate = (date: LocalDate) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function finishLine({ unit, newPerDay, remaining, date }: Finish): string {
  if (remaining === 0) return "You have started every sentence.";
  if (date === undefined) return "At 0 new a day there is no finish date.";
  return `At ${String(newPerDay)} a day you reach the end of unit ${String(unit)} around ${longDate(date)}.`;
}

const weekLabel = (stats: ProgressStats, index: number) =>
  index === 0 ? "Last 7 days" : `${String(index)} ${plural(index, "week", "weeks")} earlier`;

export function ProgressScreen({ progress, curriculum, clock }: ProgressScreenProps) {
  const stats = progressStats(progress, curriculum, localDate(clock()));
  const peak = Math.max(1, ...stats.weeks.map((w) => w.minutes));
  return (
    <div class="progress-view">
      <h1>Progress</h1>
      {stats.finish && (
        <div class="where">
          {stats.current && (
            <p class="now">
              Now: Unit {stats.current.unit}, ladder {stats.current.ladder} of{" "}
              {stats.current.ladders}
            </p>
          )}
          <p class="finish">{finishLine(stats.finish)}</p>
        </div>
      )}
      <ul class="figures" aria-label="Totals">
        <li>
          <strong>{stats.streak}</strong> {plural(stats.streak, "day", "days")} in a row
        </li>
        <li>
          <strong>{stats.patterns.met}</strong> of {stats.patterns.total} patterns met
        </li>
        <li>
          <strong>{stats.words.met}</strong> {plural(stats.words.met, "word", "words")} met
        </li>
        <li>
          <strong>{stats.words.known}</strong> {plural(stats.words.known, "word", "words")} known
        </li>
      </ul>

      <section aria-labelledby="units-h">
        <h2 id="units-h">Sentences learned</h2>
        {stats.units.length === 0 ? (
          <p class="empty">No sentences yet.</p>
        ) : (
          <ul class="unit-links">
            {stats.units.map((u) => (
              <li key={u.unit}>
                <a href={unitHash(u.unit)}>
                  <span class="unit-title">
                    <UnitName unit={u.unit} title={u.title} />
                  </span>
                  <Bar value={u.learned} max={u.total} label={`Unit ${String(u.unit)} learned`} />
                  <span class="unit-count">
                    {u.learned} of {u.total}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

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
