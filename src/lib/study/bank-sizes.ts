/**
 * How many questions we have in each subject. Only our administrators see this, as the owner asked, so
 * import it only on the admin pages: then it is not sent to anyone else's browser with the practice pages.
 * A test checks the numbers, so change them when you add questions.
 */
export const bankSizes: Readonly<Record<string, number>> = {
  "Use of English": 2045,
  Mathematics: 653,
  Physics: 618,
  Chemistry: 482,
  Biology: 860,
  Economics: 770,
  Government: 1478,
  "Literature in English": 115,
  "Principles of Accounts": 200,
  Commerce: 269,
  "Christian Religious Studies": 579,
};
