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
  /** The week it was first planned for, if it was not finished then and moved on. */
  from?: number;
};

export type Plan = {
  startDate: string;
  weeks: number;
  slots: Slot[];
  /** When it was made, which tells two plans apart. Plans from before this was added have none. */
  madeAt?: string;
};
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
  const free = next.filter((slot) => !slot.done && !slot.from && !isWeak(slot)).reverse();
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
export function slotTime(setup: Pick<Setup, "startTime">, position: number) {
  const [hours = 16, minutes = 0] = setup.startTime.split(":").map(Number);
  const total = (hours * 60 + minutes + position * 60) % (24 * 60);
  return format(new Date(2000, 0, 1, Math.floor(total / 60), total % 60), "h:mm a").toLowerCase();
}

/** A session belongs to the week it is in now, and to the week it was first planned for. */
const inWeek = (slot: Slot, week: number) => slot.week === week || slot.from === week;
export const weekSlots = (plan: Plan, week: number) =>
  plan.slots.filter((slot) => inWeek(slot, week));

/** How many of a week's sessions are not ticked yet. The week's quiz stays locked until this is 0. */
export const sessionsLeft = (plan: Plan, week: number) =>
  weekSlots(plan, week).filter((slot) => !slot.done).length;

/**
 * Moves sessions left over from earlier weeks into the week that has begun, spread over the study
 * days that remain in it. Returns the same plan if there is nothing to move.
 */
export function rollOver(plan: Plan, setup: Pick<Setup, "days">, today: Date): Plan {
  const week = currentWeek(plan, today);
  const late = (slot: Slot) => !slot.done && slot.week < week;
  const end = weekStart(plan, week + 1);
  if (today >= end || !plan.slots.some(late)) return plan;

  const start = parseISO(toDay(today));
  const days = Array.from({ length: differenceInCalendarDays(end, start) }, (_, offset) =>
    addDays(start, offset),
  );
  const study = days.filter((day) => setup.days.includes(getDay(day))).map(toDay);
  const dates = study.length ? study : [toDay(start)];
  const load = new Map(
    dates.map((date) => [date, plan.slots.filter((slot) => slot.date === date).length]),
  );
  return {
    ...plan,
    slots: plan.slots.map((slot) => {
      if (!late(slot)) return slot;
      const date = dates.reduce((best, day) => (load.get(day)! < load.get(best)! ? day : best));
      load.set(date, load.get(date)! + 1);
      return { ...slot, week, date, from: slot.from ?? slot.week };
    }),
  };
}

/** Set in the last three days of a study week, if some of it is unfinished. */
export function weekEnding(plan: Plan, today: Date) {
  const week = currentWeek(plan, today);
  const daysLeft = differenceInCalendarDays(weekStart(plan, week + 1), today) - 1;
  const left = plan.slots.filter((slot) => slot.week === week && !slot.done).length;
  return daysLeft >= 0 && daysLeft <= 2 && left > 0 ? { week, left, daysLeft } : null;
}

export function weekTopics(plan: Plan, week: number) {
  const topics = new Map<string, { subject: string; topic: string }>();
  for (const { subject, topic } of weekSlots(plan, week)) {
    topics.set(`${subject}|${topic}`, { subject, topic });
  }
  return [...topics.values()];
}

const WHEN = ["today", "tomorrow"];
export const endsWhen = (daysLeft: number) => WHEN[daysLeft] ?? `in ${daysLeft} days`;
