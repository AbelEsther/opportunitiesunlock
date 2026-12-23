import { addDays, differenceInCalendarDays, format, getDay, parseISO } from "date-fns";

import { findSubject } from "./subjects";
import { subjectScores, type Result } from "./session";

export type Confidence = 1 | 2 | 3;

export type Setup = {
  subjects: string[];
  confidence: Record<string, Confidence>;
  /** Days of the week, with 0 for Sunday. */
  days: number[];
  hours: number;
  startTime: string;
  examDate: string | null;
};

export type Slot = {
  id: string;
  week: number;
  date: string;
  subject: string;
  topic: string;
  done: boolean;
  /** The day it was ticked, used for weekly streaks. */
  doneOn?: string;
};

export type Plan = { startDate: string; weeks: number; slots: Slot[] };
export type Needs = { subject: string; topic: string; need: number }[];

export const toDay = (date: Date) => format(date, "yyyy-MM-dd");
const DEFAULT_WEEKS = 8;
const MOST_WEEKS = 20;

/** How much time each topic deserves: more for low scores and low confidence, never none. */
export function findNeeds(setup: Setup, readiness: Result): Needs {
  const scores = new Map(subjectScores(readiness).map((row) => [row.subject, row.percent / 100]));
  return setup.subjects.flatMap((subject) => {
    const subjectScore = scores.get(subject) ?? 0;
    return (findSubject(subject)?.topics ?? []).map((topic) => {
      const tested = readiness.topics.find((t) => t.subject === subject && t.topic === topic);
      const topicScore = tested ? tested.right / tested.total : subjectScore;
      const unsure = (3 - (setup.confidence[subject] ?? 2)) / 2;
      return {
        subject,
        topic,
        need: 0.3 + 0.4 * (1 - topicScore) + 0.2 * (1 - subjectScore) + 0.1 * unsure,
      };
    });
  });
}

export function makePlan(setup: Setup, needs: Needs, today: Date): Plan {
  const start = parseISO(toDay(today));
  const daysToExam = setup.examDate
    ? Math.max(1, differenceInCalendarDays(parseISO(setup.examDate), start))
    : DEFAULT_WEEKS * 7;
  const totalDays = Math.min(daysToExam, MOST_WEEKS * 7);
  const times = new Map<string, number>();
  const subjectTimes = new Map<string, number>();
  const slots: Slot[] = [];

  for (let offset = 0; offset < totalDays; offset += 1) {
    const day = addDays(start, offset);
    if (!setup.days.includes(getDay(day))) continue;
    const date = toDay(day);
    const today: string[] = [];
    let lastSubject = "";
    for (let hour = 0; hour < setup.hours; hour += 1) {
      let best: Needs[number] | undefined;
      let bestScore = -1;
      for (const item of needs) {
        const key = `${item.subject}|${item.topic}`;
        if (today.includes(key)) continue;
        // Each visit lowers the turn of a topic, and of its subject a little, so that every
        // subject comes up early. Changing subject between hours keeps a day varied.
        const score =
          (item.need /
            ((times.get(key) ?? 0) + 1) /
            Math.sqrt((subjectTimes.get(item.subject) ?? 0) + 1)) *
          (item.subject === lastSubject ? 0.5 : 1);
        if (score > bestScore) {
          best = item;
          bestScore = score;
        }
      }
      if (!best) break;
      const key = `${best.subject}|${best.topic}`;
      today.push(key);
      times.set(key, (times.get(key) ?? 0) + 1);
      subjectTimes.set(best.subject, (subjectTimes.get(best.subject) ?? 0) + 1);
      lastSubject = best.subject;
      slots.push({
        id: `${date}-${hour}`,
        week: Math.floor(offset / 7) + 1,
        date,
        subject: best.subject,
        topic: best.topic,
        done: false,
      });
    }
  }
  return { startDate: toDay(start), weeks: Math.ceil(totalDays / 7), slots };
}

/**
 * Brings topics that went badly in a weekly quiz into the following week. They replace
 * sessions there that are not done yet, and never more than half of them.
 */
export function carryForward(
  plan: Plan,
  week: number,
  weak: readonly { subject: string; topic: string }[],
): Plan {
  const next = plan.slots.filter((slot) => slot.week === week + 1);
  const has = (item: { subject: string; topic: string }) =>
    next.some((slot) => slot.subject === item.subject && slot.topic === item.topic);
  const missing = weak.filter((item) => !has(item)).slice(0, Math.ceil(next.length / 2));
  const isWeak = (slot: Slot) =>
    weak.some((item) => item.subject === slot.subject && item.topic === slot.topic);
  const free = next.filter((slot) => !slot.done && !isWeak(slot)).reverse();
  const swaps = new Map(missing.slice(0, free.length).map((item, i) => [free[i]?.id, item]));
  return {
    ...plan,
    slots: plan.slots.map((slot) => {
      const swap = swaps.get(slot.id);
      return swap ? { ...slot, subject: swap.subject, topic: swap.topic } : slot;
    }),
  };
}

export const weekStart = (plan: Plan, week: number) =>
  addDays(parseISO(plan.startDate), (week - 1) * 7);

export function currentWeek(plan: Plan, today: Date) {
  const days = differenceInCalendarDays(today, parseISO(plan.startDate));
  return Math.min(plan.weeks, Math.max(1, Math.floor(days / 7) + 1));
}

/** Sessions on one day run one after another from the student's start time. */
export function slotTime(setup: Setup, position: number) {
  const [hours = 16, minutes = 0] = setup.startTime.split(":").map(Number);
  const total = (hours * 60 + minutes + position * 60) % (24 * 60);
  return format(new Date(2000, 0, 1, Math.floor(total / 60), total % 60), "h:mm a").toLowerCase();
}

/** How many of a week's sessions are not ticked yet. The week's quiz stays locked until this is 0. */
export const sessionsLeft = (plan: Plan, week: number) =>
  plan.slots.filter((slot) => slot.week === week && !slot.done).length;

export function weekTopics(plan: Plan, week: number) {
  const topics = new Map<string, { subject: string; topic: string }>();
  for (const { week: w, subject, topic } of plan.slots) {
    if (w === week) topics.set(`${subject}|${topic}`, { subject, topic });
  }
  return [...topics.values()];
}
