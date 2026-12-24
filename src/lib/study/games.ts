import { allResults } from "./archive";
import { PASS_MARK, percent } from "./session";
import type { StudyState } from "./store";

/** The solo games that are only for practice. The ranked ones are in src/components/games/play. */
export const games = [
  {
    id: "topic",
    name: "Topic challenge",
    about: "Pick one topic and go for three stars.",
    minutes: 8,
  },
  {
    id: "rematch",
    name: "Rematch",
    about: "Face the topics that beat you before, and win this time.",
    minutes: 8,
  },
] as const;
export type Game = (typeof games)[number]["id"];
export const GAME_QUESTIONS = 10;

/** Out of three. */
export const starsFor = (score: number) =>
  score >= 90 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0;

/** The student's best game score in a subject, or null if they have not played it. */
export function bestGame({ results }: StudyState, subject: string) {
  const scores = results
    .filter(({ kind, subjects }) => kind === "quick" && subjects[0] === subject)
    .map(({ right, total }) => percent(right, total));
  return scores.length ? Math.max(...scores) : null;
}

/** Topics in this subject where the latest score was below the pass mark. */
export function toughTopics(study: StudyState, subject: string) {
  const latest = new Map<string, number>();
  for (const { topics } of allResults(study)) {
    for (const item of topics) {
      if (item.subject === subject) latest.set(item.topic, percent(item.right, item.total));
    }
  }
  return [...latest].filter(([, score]) => score < PASS_MARK).map(([topic]) => topic);
}
