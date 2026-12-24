import { differenceInCalendarWeeks, parseISO } from "date-fns";

import { allResults } from "./archive";
import { percent } from "./session";
import type { StudyState } from "./store";

const MONDAY = { weekStartsOn: 1 } as const;

/** A new plan never takes away what the student has already done. */
const allSlots = ({ plan, past }: StudyState) =>
  [...past.map((item) => item.plan), ...(plan ? [plan] : [])].flatMap(({ slots }) => slots);

/** Every day on which the student finished something. */
function activeDays(study: StudyState) {
  return [
    ...allResults(study).map(({ date }) => date),
    ...study.studied.map(({ date }) => date),
    ...allSlots(study).flatMap(({ doneOn }) => doneOn ?? []),
  ].map((date) => parseISO(date));
}

/**
 * Counts weeks in a row with some study. One missed week is a rest week and does not break the
 * streak. A week that has only just begun does not count against the student either.
 */
export function weeklyStreak(study: StudyState, today: Date) {
  const weeks = new Set(
    activeDays(study).map((day) => differenceInCalendarWeeks(today, day, MONDAY)),
  );
  let count = 0;
  let rested = false;
  for (let ago = weeks.has(0) ? 0 : 1; ; ago += 1) {
    if (weeks.has(ago)) count += 1;
    else if (!rested && weeks.has(ago + 1) && count > 0) rested = true;
    else break;
  }
  return { weeks: count, rested };
}

type Badge = { name: string; how: string; earned: boolean };

/** Badges reward effort and improvement. None of them needs a high score. */
export function findBadges(study: StudyState, today: Date): Badge[] {
  const { studied } = study;
  const results = allResults(study);
  const done = allSlots(study).filter((slot) => slot.done).length;
  const quizzes = results.filter(({ kind }) => kind === "quiz").length;

  const practice = new Map<string, number>();
  let improved = false;
  const topics = new Map<string, number>();
  let turned = false;
  for (const result of results) {
    const score = percent(result.right, result.total);
    if (result.kind === "practice") {
      const subject = result.subjects[0] ?? "";
      const first = practice.get(subject);
      if (first === undefined) practice.set(subject, score);
      else improved ||= score >= first + 10;
    }
    for (const { subject, topic, right, total } of result.topics) {
      if (total < 2) continue;
      const key = `${subject}|${topic}`;
      const now = percent(right, total);
      if ((topics.get(key) ?? 100) < 60 && now >= 60) turned = true;
      topics.set(key, Math.min(topics.get(key) ?? 100, now));
    }
  }

  return [
    {
      name: "First step",
      how: "Finish the readiness test",
      earned: results.some(({ kind }) => kind === "readiness"),
    },
    { name: "Getting going", how: "Tick off 5 study sessions", earned: done >= 5 },
    { name: "Steady", how: "Tick off 25 study sessions", earned: done >= 25 },
    { name: "Curious", how: "Study 3 topics with the tutor", earned: studied.length >= 3 },
    { name: "Checking in", how: "Finish 3 weekly quizzes", earned: quizzes >= 3 },
    {
      name: "Moving up",
      how: "Improve a subject’s practice score by 10 points",
      earned: improved,
    },
    { name: "Turned around", how: "Bring a weak topic up to 60%", earned: turned },
    {
      name: "Three weeks strong",
      how: "Study in 3 weeks in a row",
      earned: weeklyStreak(study, today).weeks >= 3,
    },
  ];
}
