/** The same places, in the same order, are in docs/database/campus-and-teams.sql, which has the last word. */
export const places = [
  { id: "gate", name: "Main Gate", whole: false, count: 0, pass: 0, minutes: 0 },
  { id: "library", name: "Library", whole: false, count: 10, pass: 6, minutes: 8 },
  { id: "cafeteria", name: "Cafeteria", whole: false, count: 10, pass: 6, minutes: 8 },
  { id: "theatre", name: "Lecture Theatre", whole: true, count: 10, pass: 7, minutes: 8 },
  { id: "sports", name: "Sports Field", whole: false, count: 10, pass: 7, minutes: 8 },
  { id: "hostel", name: "Hostel", whole: false, count: 10, pass: 7, minutes: 8 },
  { id: "senate", name: "Senate Building", whole: true, count: 15, pass: 11, minutes: 12 },
  { id: "hall", name: "Convocation Hall", whole: true, count: 20, pass: 15, minutes: 15 },
] as const;
export type Place = (typeof places)[number];
export type PlaceId = Place["id"];

/** Too few questions that stand alone for a challenge of ten. A test checks that every other topic has enough. */
const thin = ["Comprehension", "Government accounting"];
export const campusTopics = (topics: readonly string[], used: readonly (string | null)[] = []) =>
  topics.filter((topic) => !thin.includes(topic) && !used.includes(topic));

/** The gate is always open. */
export const isOpen = (id: PlaceId, opened: readonly string[]) =>
  id === "gate" || opened.includes(id);
export const nextPlace = (opened: readonly string[]) =>
  places.find(({ id }) => !isOpen(id, opened)) ?? null;
