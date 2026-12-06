import type { Curriculum } from "../content/load";
import type { Pattern, Sentence } from "../content/schema";

/** Lowercase, without accents (ä, õ, ö, ü, š, ž become plain letters), punctuation as spaces. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

interface Entry<T> {
  item: T;
  /** Folded words, by field; a query word is matched against these first. */
  words: readonly string[];
  /** Folded text of every field, for a match inside a word. */
  text: string;
}

export interface SearchIndex {
  sentences: readonly Entry<Sentence>[];
  patterns: readonly Entry<Pattern>[];
}

export interface SearchResult {
  patterns: Pattern[];
  /** The best matches first, at most `limit`. */
  sentences: Sentence[];
  /** How many sentences matched in all. */
  sentenceTotal: number;
}

function entry<T>(item: T, fields: readonly string[]): Entry<T> {
  const folded = fields.map(fold);
  return {
    item,
    words: folded.flatMap((f) => (f === "" ? [] : f.split(" "))),
    text: folded.join(" "),
  };
}

/** Built once per curriculum: a sentence is searched by its Estonian, English and word bases. */
export function buildIndex(curriculum: Curriculum): SearchIndex {
  const sentences = curriculum.order.flatMap((o) => {
    const sentence = curriculum.sentences.get(o.id);
    return sentence
      ? [entry(sentence, [sentence.et, sentence.en, ...sentence.words.map((w) => w.base)])]
      : [];
  });
  const patterns = [...curriculum.patterns.values()].map((p) =>
    entry(p, [p.title, p.explanation, p.id.replaceAll("-", " ")]),
  );
  return { sentences, patterns };
}

/** 3 a whole word, 2 the start of a word, 1 inside a word, 0 not there. */
function score(entry: Entry<unknown>, token: string): number {
  let best = 0;
  for (const word of entry.words) {
    if (word === token) return 3;
    if (word.startsWith(token)) best = 2;
  }
  return best > 0 || entry.text.includes(token) ? Math.max(best, 1) : 0;
}

/** Every query word must match; entries with whole-word matches come first, then curriculum order. */
function rank<T>(entries: readonly Entry<T>[], tokens: readonly string[]): T[] {
  const hits: { item: T; total: number; at: number }[] = [];
  for (const [at, e] of entries.entries()) {
    let total = 0;
    for (const token of tokens) {
      const s = score(e, token);
      if (s === 0) {
        total = 0;
        break;
      }
      total += s;
    }
    if (total > 0) hits.push({ item: e.item, total, at });
  }
  return hits.sort((a, b) => b.total - a.total || a.at - b.at).map((h) => h.item);
}

export const SENTENCE_LIMIT = 50;

/** Searches sentences and patterns; Estonian with or without ä, õ, ö, ü, or English. */
export function search(index: SearchIndex, query: string, limit = SENTENCE_LIMIT): SearchResult {
  const tokens = fold(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return { patterns: [], sentences: [], sentenceTotal: 0 };
  const sentences = rank(index.sentences, tokens);
  return {
    patterns: rank(index.patterns, tokens),
    sentences: sentences.slice(0, limit),
    sentenceTotal: sentences.length,
  };
}
