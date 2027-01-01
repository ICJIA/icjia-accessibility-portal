/**
 * @fileoverview Dated history of the FAQ's full reviews, for the /trust page
 * @description Every full review of the FAQ against primary sources, newest
 * first. The /trust page lists these, so readers can see that the FAQ is
 * checked again and again rather than written once. Describe what each review
 * did and found; do not say who or what carried it out (no "reviewers", no
 * tool names).
 *
 * Add a new entry at the TOP after every full review, in the same commit that
 * moves `lastReviewed` in `content/faqs.md`. A unit test checks that the list
 * is newest first and that the newest entry's date matches `lastReviewed`.
 * Write for readers, not developers. Dates are `YYYY-MM-DD` strings (Chicago
 * calendar dates), never `Date` objects, so server and browser render the same.
 * @module reviewHistory
 */

/** One full review of the FAQ. */
export interface ReviewEntry {
  /** Calendar date the review finished, `YYYY-MM-DD`. */
  date: string;
  /** What was done and what it found, in one or two plain sentences. */
  summary: string;
}

/** Every full review, newest first. */
export const REVIEW_HISTORY: ReviewEntry[] = [
  {
    date: "2027-01-01",
    summary:
      "Every question, and the links page, read in six parts against the official sources, and every quotation from the rules compared with the published text. Changes to 59 answers. The main ones: the exceptions for older files are in the federal rule only, and Illinois's own standards have no matching exception; a signed or unalterable document is not an exception by itself; the \"minimal impact\" defense is narrower than we had described it; and ICJIA's file checker no longer repairs PDFs, so the answers that said it did are corrected. Every legal date and case status was checked again. Nothing has changed in the federal dates, and Illinois has announced no change to its standards.",
  },
  {
    date: "2026-12-05",
    summary:
      "A hostile review in two rounds. The goal was to find fault, not to confirm. First, ten review passes: five read every answer against the official sources, one re-checked every date and legal status, two read as critics looking for anything embarrassing, and two checked the site's code and this page's own claims. Then six more passes were set on the first round's fixes, on every page in a browser, and on the downloads. Changes to 78 answers: overstatements cut back to what the rules say, two partial quotes completed, two court filings added, and the FAQ made to follow its own advice on link text, emoji, and headings. The second round found mistakes in the first round's own fixes, and those are corrected too. This page's numbers were wrong and are fixed: 94 questions, not 120, and links to another agency's Section 504 rule are no longer counted as official sources.",
  },
  {
    date: "2026-11-25",
    summary:
      "Six review passes read every question, and the links page, at the same time. Each finding was checked against the official source before anything changed. About 50 corrections, mostly wording made more exact.",
  },
  {
    date: "2026-11-06",
    summary:
      "Every answer checked for anything out of date, then checked a second time in review passes that tried to prove it wrong. About 30 small corrections.",
  },
  {
    date: "2026-10-26",
    summary:
      "Every answer re-read against current sources, then split into seven parts and reviewed again, each part in a review pass that tried to prove it wrong.",
  },
  {
    date: "2026-09-02",
    summary:
      "Full re-check against the federal regulation, the Federal Register, Illinois DoIT, and W3C, with every link tested.",
  },
  {
    date: "2026-08-13",
    summary:
      "About 250 claims and 190 links checked against primary sources. Eight new questions added.",
  },
  {
    date: "2026-05-14",
    summary:
      "Every answer read in an adversarial review, trying to prove it wrong, and held to the three authorities that govern an Illinois state agency: the IITAA, ADA Title II, and WCAG 2.1.",
  },
];
