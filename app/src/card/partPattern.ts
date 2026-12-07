import type { Label } from "../content/schema.ts";

// The patterns that explain each label, the most general first.
const EXPLAINED_BY: Partial<Record<Label, readonly string[]>> = {
  part: ["part-object", "part-neg", "part-number", "part-amount", "enne-parast", "part-plural"],
  gen: ["genitive", "genitive-pron", "total-object"],
  ill: ["case-motion", "short-illative"],
  in: ["case-where", "place-names", "time-phrases"],
  el: ["case-motion", "st-about"],
  all: ["case-motion"],
  ad: ["case-where", "time-l", "mul-on", "experiencer", "place-names"],
  abl: ["case-motion"],
  tr: ["ks-for", "ks-become"],
  ter: ["ni"],
  es: ["na"],
  ab: ["ta"],
  kom: ["ga"],
  cond: ["cond-polite", "cond-if", "cond-past"],
  imp: ["imperative"],
  imps: ["imp-present", "imp-past"],
  quot: ["kaudne"],
  past: ["past", "neg-past", "pluperfect"],
  neg: ["neg-verb", "ei-ole", "neg-past"],
  da: ["da-inf", "meeldib-da", "conj-et", "vaja", "modals", "tuleb", "saab-da", "da-subject"],
  ma: ["ma-inf", "modals", "future"],
  mas: ["mas"],
  mast: ["mas"],
  mata: ["mata"],
  des: ["des"],
  nud: ["perfect", "neg-past", "pluperfect", "cond-past"],
  tud: ["tud-passive"],
  comp: ["comparison"],
  super: ["superlative-im", "comparison"],
  gi: ["indefinite"],
  pl: ["plural", "plural-cases", "part-plural"],
  "1sg": ["present"],
  "2sg": ["present"],
  "3sg": ["present"],
  "1pl": ["present"],
  "2pl": ["present"],
  "3pl": ["present"],
  pres: ["present"],
};

/** Every pattern id a part may link to, for the test that holds them to patterns.json. */
export const PART_PATTERNS: readonly string[] = [...new Set(Object.values(EXPLAINED_BY).flat())];

const CASES: readonly Label[] = [
  "part",
  "gen",
  "ill",
  "in",
  "el",
  "all",
  "ad",
  "abl",
  "tr",
  "ter",
  "es",
  "ab",
  "kom",
];

/**
 * The pattern page that explains a part: by its case first, then mood or tense, then number and
 * person; among those, the first the sentence is tagged with, else the most general. A case
 * with the plural is the plural's own page first (`partitive plural`).
 */
export function partPattern(
  labels: readonly Label[] | undefined,
  tags: readonly string[],
): string | undefined {
  if (labels === undefined || labels.length === 0) return undefined;
  const ordered = Object.keys(EXPLAINED_BY) as Label[];
  const mine = ordered.filter((label) => labels.includes(label));
  const pluralCase = labels.includes("pl") && labels.some((l) => CASES.includes(l));
  const candidates = [
    ...(pluralCase ? [labels.includes("part") ? "part-plural" : "plural-cases"] : []),
    ...mine.flatMap((label) => EXPLAINED_BY[label] ?? []),
  ];
  return candidates.find((id) => tags.includes(id)) ?? candidates[0];
}
