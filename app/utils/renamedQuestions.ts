/**
 * @fileoverview Questions that were renamed, so old links keep working
 * @description A question's address is made from its wording, so renaming one
 * breaks every link, bookmark, and What's New entry that points to it. Add the
 * old and new slugs here (the question only, without the section) whenever a
 * question is renamed. `test/unit/renamedQuestions.test.ts` checks that every
 * new slug exists.
 * @module renamedQuestions
 */

/** Old question slug to new question slug. */
export const RENAMED_QUESTIONS: Record<string, string> = {
  "could-the-iitaa-standards-change-in-2026": "could-the-iitaa-standards-change",
};

/**
 * Updates an anchor that ends in an old question slug.
 * @param {string} anchorId - An anchor without the `#`, with or without a section prefix
 * @returns {string} The current anchor (unchanged if the question was not renamed)
 * @example
 * ```ts
 * currentAnchor('compliance-could-the-iitaa-standards-change-in-2026')
 * // 'compliance-could-the-iitaa-standards-change'
 * ```
 */
export function currentAnchor(anchorId: string): string {
  for (const [from, to] of Object.entries(RENAMED_QUESTIONS)) {
    if (anchorId === from || anchorId.endsWith(`-${from}`)) {
      return anchorId.slice(0, -from.length) + to;
    }
  }
  return anchorId;
}
