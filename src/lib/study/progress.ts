import { parseISO } from "date-fns";

import { allResults, isQuiz, type PastPlan } from "./archive";
import { currentWeek, toDay, weekSlots, type Plan, type Slot } from "./plan";
import { PASS_MARK, percent, type Result, type Session, type TopicScore } from "./session";
import type { StudyState } from "./store";

const KINDS: Record<string, string> = { readiness: "Readiness test", mock: "Mock exam" };

export const nameOf = (result: Pick<Result, "kind" | "week" | "subjects" | "topics">) =>
  KINDS[result.kind] ??
  (result.kind === "quiz"
    ? `Week ${result.week} quiz`
    : result.kind === "tutor"
      ? `Tutor quiz: ${result.topics[0]?.topic}`
      : result.kind === "quick"
        ? `${result.subjects[0]} game`
        : `${result.subjects[0]} practice`);

export type WeekReport = {
  week: number;
  done: number;
  planned: number;
  quiz: Result | undefined;
  /** Topics that scored higher in this week's quiz than the last time they were tested. */
  improved: string[];
  weak: string[];
};

const same = (a: TopicScore) => (b: TopicScore) => a.subject === b.subject && a.topic === b.topic;
const score = ({ right, total }: { right: number; total: number }) => percent(right, total);

/** One row for each week of the plan that has begun, newest first, from the student's own work. */
export const weekReports = (study: StudyState, today: Date): WeekReport[] =>
  study.plan ? reports(study.plan, study.results.filter(isQuiz), allResults(study), today) : [];

/** The same for a plan that has ended, up to the week in which it did. */
export const pastReports = (study: StudyState, { plan, quizzes, endedAt }: PastPlan) =>
  reports(plan, quizzes, allResults(study), parseISO(endedAt));

function reports(
  plan: Plan,
  quizzes: readonly Result[],
  results: readonly Result[],
  today: Date,
): WeekReport[] {
  return Array.from({ length: currentWeek(plan, today) }, (_, index) => {
    const week = index + 1;
    const slots = weekSlots(plan, week);
    const quiz = quizzes.filter((result) => result.week === week).at(-1);
    const earlier = quiz ? results.filter(({ date }) => date < quiz.date) : [];
    const improved = (quiz?.topics ?? []).filter((topic) => {
      const before = earlier.flatMap(({ topics }) => topics.filter(same(topic))).at(-1);
      return before !== undefined && score(topic) > score(before);
    });
    const weak = (quiz?.topics ?? []).filter((topic) => score(topic) < PASS_MARK);
    const names = (topics: TopicScore[]) => topics.map((item) => `${item.subject}: ${item.topic}`);
    return {
      week,
      done: slots.filter((slot) => slot.done).length,
      planned: slots.length,
      quiz,
      improved: names(improved),
      weak: names(weak),
    };
  }).reverse();
}

/** The earliest readiness score, which is where the student started. */
export const startingPoint = ({ results }: StudyState) =>
  results.find(({ kind }) => kind === "readiness");

/** The next session still to do, from today on, or an older one that was missed. */
export function nextSession(plan: Plan, today: Date): Slot | undefined {
  const day = toDay(today);
  const left = plan.slots.filter((slot) => !slot.done);
  const byDate = (a: Slot, b: Slot) => a.date.localeCompare(b.date);
  return left.filter(({ date }) => date >= day).sort(byDate)[0] ?? left.sort(byDate).at(-1);
}

/** A timed test the student began and has not finished. */
export function openTest({ sessions }: StudyState): { key: string; session: Session } | null {
  const found = Object.entries(sessions).find(
    ([key, session]) =>
      !key.startsWith("game:") &&
      !session.finished &&
      session.kind !== "readiness" &&
      session.answers.some((answer) => answer !== null),
  );
  return found ? { key: found[0], session: found[1] } : null;
}
