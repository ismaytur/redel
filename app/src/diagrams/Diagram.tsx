import type { ComponentChildren } from "preact";
import type { DiagramName } from "../content/schema";
import { Clock } from "./Clock";
import { PlaceCases } from "./PlaceCases";
import "./diagrams.css";

interface Drawing {
  /** The text alternative: everything the picture says. */
  alt: string;
  viewBox: string;
  draw: () => ComponentChildren;
}

const DRAWINGS: Record<DiagramName, Drawing> = {
  "place-cases": {
    alt:
      "Six place endings. Inside a box: -sse into (linna-sse), -s in (linna-s), " +
      "-st out of (linna-st). On top of a table: -le onto (laua-le), -l on (laua-l), " +
      "-lt off (laua-lt).",
    viewBox: "0 0 320 300",
    draw: PlaceCases,
  },
  clock: {
    alt:
      "Two clock faces. pool kolm is 2:30: half of the third hour has gone. " +
      "veerand kolm is 2:15: a quarter of the third hour has gone.",
    viewBox: "0 0 320 220",
    draw: Clock,
  },
};

/** One of the hand-drawn diagrams, by the name a pattern entry gives it. */
export function Diagram({ name }: { name: DiagramName }) {
  const { alt, viewBox, draw: Draw } = DRAWINGS[name];
  return (
    <svg class="diagram" role="img" aria-label={alt} viewBox={viewBox}>
      <Draw />
    </svg>
  );
}
