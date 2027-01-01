/**
 * @fileoverview FAQ search for ordinary questions
 * @description Word-based search over the FAQ, built on MiniSearch (MIT, runs in
 * the browser, no server). A reader can type a question the way they would ask it
 * ("how do I fix my pdf"): small words are ignored, word forms and common
 * spellings are treated alike, unfinished words match, and typos are forgiven.
 *
 * It replaced Fuse.js in January 2027. Fuse looked for the whole query as one
 * approximate phrase, so most queries of three words or more found nothing.
 * @module faqSearch
 */

import MiniSearch from "minisearch";

/** The parts of a FAQ entry that are searched. */
export interface FaqSearchEntry {
  question: string;
  answer: string;
  section?: string | null;
}

/** How good a match is, best first. */
export type FaqRelevance = "excellent" | "good" | "fair" | "partial";

/** One search result. */
export interface FaqSearchHit<T extends FaqSearchEntry> {
  item: T;
  relevance: FaqRelevance;
}

/** Longest query treated as an abbreviation ("IT") and matched in capitals only. */
const ABBREVIATION_LENGTH = 2;

/** When fewer entries than this contain every word, entries with most of them are shown too. */
const ENOUGH_FULL_MATCHES = 3;

/** Words that carry no meaning in a search. */
const SMALL_WORDS = new Set(
  (
    "a about am an and any are as at be been but by can could did do does dont for from get had happen " +
    "happened happens has have " +
    "how i if in into is it its just me my need no not of on or our ours should so some than that the " +
    "their them then there these they this to too us was we were weve what when where which who why will " +
    "with would you your"
  ).split(" ")
);

/** Other spellings and file extensions, mapped to the word the FAQ uses. */
const SAME_WORD: Record<string, string> = {
  colour: "color",
  colours: "color",
  // "What if we miss the deadline?" is "What if we can't meet the deadline?"
  miss: "meet",
  missed: "meet",
  doc: "document",
  docs: "document",
  docx: "word",
  ppt: "powerpoint",
  pptx: "powerpoint",
  xls: "excel",
  xlsx: "excel",
};

/** Words, and numbers such as 2.1, 1.4.3, and 35.201 kept in one piece. */
const WORD = /\d+(?:\.\d+)+|[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu;

/**
 * Reduces a word to a common stem, so "fix", "fixes", "fixed", and "fixing" are
 * one word. Both sides of a search use it, so a stem need not be a real word.
 * @param {string} word - A lower-case word
 * @returns {string} Its stem
 */
function stem(word: string): string {
  if (/\d/.test(word)) return word;
  let w = word;
  if (w.length > 4 && /[^aeiou]ies$/.test(w)) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && /[^us]s$/.test(w)) w = w.slice(0, -1);
  const base = /^(.+)(?:ing|ed)$/.exec(w)?.[1];
  if (base && base.length >= 3 && /[aeiouy]/.test(base) && !base.endsWith("e")) {
    w = /([^lsz])\1$/.test(base) ? base.slice(0, -1) : base;
  }
  return w.length > 3 && w.endsWith("e") ? w.slice(0, -1) : w;
}

/**
 * Turns a word into the form the index stores, or null for a word to ignore.
 * @param {string} raw - A word as written
 * @returns {string | null} The term, or null
 */
function toTerm(raw: string): string | null {
  const word = raw.toLowerCase().replace(/['’]s$/, "").replace(/['’]/g, "");
  if (word.length < 2 || SMALL_WORDS.has(word)) return null;
  return stem(SAME_WORD[word] ?? word);
}

const wordsOf = (text: string): string[] => text.match(WORD) ?? [];

const termsOf = (query: string): string[] => [
  ...new Set(wordsOf(query).map(toTerm).filter((t): t is string => t !== null)),
];

/** A very short query is an abbreviation: "it" means the IT department, not the pronoun. */
function abbreviationPattern(query: string): RegExp | null {
  const q = query.trim();
  if (q.length === 0 || q.length > ABBREVIATION_LENGTH || !/^[\p{L}\p{N}]+$/u.test(q)) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])${q.toUpperCase()}s?(?![\\p{L}\\p{N}])`, "gu");
}

/**
 * Builds a search over the given entries.
 * @param {T[]} items - The FAQ entries
 * @returns A function that takes a query and returns matches, best first
 * @example
 * ```ts
 * const search = createFaqSearch(faqItems)
 * search('how do I fix my pdf')[0].item.question
 * ```
 */
export function createFaqSearch<T extends FaqSearchEntry>(
  items: T[]
): (query: string) => FaqSearchHit<T>[] {
  const index = new MiniSearch<{ id: number; question: string; answer: string; section: string }>({
    fields: ["question", "answer", "section"],
    tokenize: wordsOf,
    processTerm: toTerm,
    searchOptions: { boost: { question: 4 }, processTerm: (term) => term, tokenize: (term) => [term] },
  });
  index.addAll(
    items.map((item, id) => ({
      id,
      question: item.question,
      answer: item.answer,
      section: item.section ?? "",
    }))
  );

  /** How many different words each question has, apart from the small ones. */
  const questionLength = items.map((item) => Math.max(1, termsOf(item.question).length));

  /** Whole words first, and unfinished ones; approximate spelling only if neither exists. */
  const lookUp = (term: string) => {
    const close = index.search(term, { prefix: term.length > 2 });
    if (close.length > 0 || term.length < 4) return close;
    // Two swapped letters ("captoins") count as two edits.
    return index.search(term, { fuzzy: term.length > 5 ? 2 : 1 });
  };

  return (query) => {
    const abbreviation = abbreviationPattern(query);
    if (abbreviation) {
      const count = (text: string) => text.match(abbreviation)?.length ?? 0;
      return items
        .map((item) => ({ item, q: count(item.question), a: count(item.answer) }))
        .filter(({ q, a }) => q + a > 0)
        .sort((x, y) => y.q * 10 + y.a - (x.q * 10 + x.a))
        .map(({ item, q }) => ({ item, relevance: q > 0 ? "excellent" : "fair" }));
    }

    const terms = termsOf(query);
    if (terms.length === 0) return [];

    const found = new Map<number, { words: number; inQuestion: number; score: number }>();
    for (const term of terms) {
      for (const result of lookUp(term)) {
        const entry = found.get(result.id) ?? { words: 0, inQuestion: 0, score: 0 };
        entry.words++;
        if (Object.values(result.match).some((fields) => fields.includes("question"))) entry.inQuestion++;
        entry.score += result.score;
        found.set(result.id, entry);
      }
    }

    const all = [...found.entries()];
    const full = all.filter(([, e]) => e.words === terms.length);
    const shown =
      full.length >= ENOUGH_FULL_MATCHES ? full : all.filter(([, e]) => e.words >= Math.ceil(terms.length / 2));

    const rank: FaqRelevance[] = ["excellent", "good", "fair", "partial"];
    return shown
      .map(([id, e]) => {
        const relevance: FaqRelevance =
          e.inQuestion === terms.length
            ? "excellent"
            : e.inQuestion >= terms.length / 2
              ? "good"
              : e.words === terms.length
                ? "fair"
                : "partial";
        // A question that asks just this, and nothing else, comes before a longer one.
        const asked = Math.min(1, e.inQuestion / questionLength[id]!);
        return { hit: { item: items[id]!, relevance }, score: e.score * (e.words / terms.length) * (1 + asked) };
      })
      .sort((x, y) => rank.indexOf(x.hit.relevance) - rank.indexOf(y.hit.relevance) || y.score - x.score)
      .map(({ hit }) => hit);
  };
}

/**
 * Finds the words in a text that a query matched, for highlighting. Any form of
 * a searched word is marked; the small words in the query are not.
 * @param {string} text - The text to search
 * @param {string} query - What the reader typed
 * @returns {Array<[number, number]>} Start and end (exclusive) of each word
 */
export function findHighlights(text: string, query: string): Array<[number, number]> {
  const abbreviation = abbreviationPattern(query);
  if (abbreviation) {
    return [...text.matchAll(abbreviation)].map((m) => [m.index, m.index + m[0].length]);
  }
  const terms = termsOf(query);
  if (terms.length === 0) return [];
  const ranges: Array<[number, number]> = [];
  for (const match of text.matchAll(WORD)) {
    const term = toTerm(match[0]);
    if (term === null) continue;
    // A word of four letters or more may be unfinished; a short one must be whole.
    const marked = terms.some((t) => term === t || (t.length > 3 && term.startsWith(t)));
    if (marked) ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}
