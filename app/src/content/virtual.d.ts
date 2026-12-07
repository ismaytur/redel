declare module "virtual:redel-index" {
  export const patterns: unknown;
  /** [sentence id, 1 if recognise-only], in curriculum order. */
  export const sentences: readonly (readonly [string, number])[];
  export const loaders: Readonly<Record<number, () => Promise<{ default: unknown }>>>;
  /** [unit number, Estonian title, English title], in order. */
  export const units: unknown;
}
