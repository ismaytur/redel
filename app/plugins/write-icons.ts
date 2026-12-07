import { writeFileSync } from "node:fs";
import { drawIcon, ICONS } from "./icon.ts";

for (const [name, side] of Object.entries(ICONS))
  writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), drawIcon(side));
