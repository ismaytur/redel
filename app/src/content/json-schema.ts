// The content format as JSON Schema, for the Python content check.
import { z } from "zod";
import { CONTENT_FILES } from "./schema.ts";

export const SCHEMA_FILE = "tools/content_check/content.schema.json";

/** One JSON Schema per content file kind, keyed as in CONTENT_FILES. */
export function contentJsonSchemas(): Record<keyof typeof CONTENT_FILES, unknown> {
  return {
    patterns: z.toJSONSchema(CONTENT_FILES.patterns),
    unit: z.toJSONSchema(CONTENT_FILES.unit),
    ladder: z.toJSONSchema(CONTENT_FILES.ladder),
    sounds: z.toJSONSchema(CONTENT_FILES.sounds),
    forms: z.toJSONSchema(CONTENT_FILES.forms),
  };
}
