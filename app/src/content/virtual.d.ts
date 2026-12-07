declare module "virtual:redel-index" {
  export const patterns: unknown;
  /** [sentence id, 1 if it stops at Listen], in curriculum order. */
  export const sentences: readonly (readonly [string, number])[];
  export const loaders: Readonly<Record<number, () => Promise<{ default: unknown }>>>;
}
