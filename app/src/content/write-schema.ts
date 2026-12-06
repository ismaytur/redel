// Writes the content format's JSON Schema for the Python check: `./redel content:schema`.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { contentJsonSchemas, SCHEMA_FILE } from "./json-schema.ts";

const path = resolve(import.meta.dirname, "../../..", SCHEMA_FILE);
const json = await format(JSON.stringify(contentJsonSchemas()), {
  parser: "json",
  printWidth: 100,
});
writeFileSync(path, json);
console.log(`wrote ${SCHEMA_FILE}`);
