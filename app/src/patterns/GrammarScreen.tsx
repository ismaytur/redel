import { useMemo } from "preact/hooks";
import type { Back } from "../back";
import { BackLink } from "../BackLink";
import type { LadderInfo } from "../content/outline";
import type { Pattern } from "../content/schema";
import { UnitName } from "../content/UnitName";
import { glanceUnits } from "./glance";
import { Rich } from "./Rich";
import "./patterns.css";

export interface GrammarScreenProps {
  /** The patterns are in the content index, so no unit needs loading. */
  patterns: ReadonlyMap<string, Pattern>;
  /** Unit titles, from the outline in the content index. */
  ladders: ReadonlyMap<string, LadderInfo>;
  /** Where Back goes: where the learner came from. */
  back?: Back | undefined;
}

const TO_PATTERNS: Back = { href: "#/patterns", label: "Patterns" };

/** Grammar at a glance: every pattern in teaching order, unit by unit, each with its rule. */
export function GrammarScreen({ patterns, ladders, back = TO_PATTERNS }: GrammarScreenProps) {
  const glance = useMemo(() => glanceUnits(patterns.values(), ladders), [patterns, ladders]);
  return (
    <>
      <BackLink back={back} />
      <h1>Grammar at a glance</h1>
      <p class="pattern-kind">
        Every pattern in the order the course teaches it. Tap one for its explanation and sentences.
      </p>
      {glance.map((unit) => (
        <section key={unit.unit} aria-labelledby={`glance-u${String(unit.unit)}`}>
          <h2 id={`glance-u${String(unit.unit)}`}>
            <UnitName unit={unit.unit} title={unit.title} />
          </h2>
          <ol class="plist">
            {unit.patterns.map((pattern) => (
              <li key={pattern.id}>
                <a class="plink" href={`#/patterns/${pattern.id}`}>
                  <span class="plink-title">
                    {pattern.title}
                    {pattern.kind === "R" && <span class="plink-count"> · recognise only</span>}
                  </span>
                  <span class="plink-count glance-rule">
                    <Rich text={pattern.explanation} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
