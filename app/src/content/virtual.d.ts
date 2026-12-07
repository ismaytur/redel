declare module "virtual:redel-index" {
  export const patterns: unknown;
  /** [sentence id, 1 if it stops at Listen], in curriculum order. */
  export const sentences: readonly (readonly [string, number])[];
  /** Each unit's title and its ladders' titles and kinds. */
  export const outline: unknown;
  export const loaders: Readonly<Record<number, () => Promise<{ default: unknown }>>>;
}
