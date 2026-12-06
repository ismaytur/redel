import { buildCurriculum, type Curriculum } from "./load";

// The content the app ships with: every ladder file and the pattern list, read at build time.
const ladders = import.meta.glob<unknown>("../../../content/units/*/u*-l*.json", {
  eager: true,
  import: "default",
});
const patterns = import.meta.glob<unknown>("../../../content/patterns.json", {
  eager: true,
  import: "default",
});

export const curriculum: Curriculum = buildCurriculum(
  Object.values(patterns)[0],
  Object.values(ladders),
);
