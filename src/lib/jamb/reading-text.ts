/**
 * The book every candidate reads for Use of English. Check it each year.
 * Last checked on 22 December 2026 against TheNigeriaLawyer's report of JAMB's statement.
 * The owner asked for the source not to be shown on the page.
 * We have read the whole book. It belongs to JAMB, all rights reserved, so never put a copy of it, or passages
 * from it, on the site without written permission. Questions in our own words are in study/bank/reading-text.ts.
 */
export const readingText = {
  year: 2027,
  title: "Wounds to Wings",
  author: "Samuel Adekoya",
  publisher: "Centurion Communication",
  replaces: "The Lekki Headmaster",
  chapters: [
    "Reality Check",
    "Fragility",
    "Through the Tides",
    "Reasons and Reality",
    "Through the Milestone",
    "Gratitude",
    "The Verdict",
    "The Written Words",
    "The Four Letters of ‘Love’",
    "The Cost of Freedom",
    "Collision",
  ],
} as const;

/** Its place among the Use of English topics, so practice, games and study plans can all ask about it. */
export const READING_TOPIC = `Reading text: ${readingText.title}`;
/** How many questions we have on it. A test checks this. */
export const BOOK_QUESTIONS = 100;
/** A shorter round. */
export const BOOK_SHORT = 20;
/** Where a round of practice on the book is kept. */
export const BOOK_TEST = "practice:reading-text";
