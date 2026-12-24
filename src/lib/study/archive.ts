import { toDay, type Plan } from "./plan";
import type { Result } from "./session";

/** A study plan that a newer one replaced, with the weekly quizzes that belonged to it. */
export type PastPlan = { id: string; endedAt: string; plan: Plan; quizzes: Result[] };

/** The account holds 2 MB of work. A plan with its quizzes is about 15 KB, so this is room for many years. */
const MOST = 1_000_000;

/** Plans made before `madeAt` was added are known by their first day and their sessions. */
export const planId = (plan: Plan) =>
  plan.madeAt ?? `${plan.startDate}|${plan.slots.map(({ id }) => id).join()}`;
export const isQuiz = ({ kind }: Pick<Result, "kind">) => kind === "quiz";
/** One result, on any device. Its `id` is only added when it is sent to the account. */
export const resultKey = ({ kind, date }: Result) => `${kind}|${date}`;
export const byDate = (a: Result, b: Result) => a.date.localeCompare(b.date);

/** Games and practice fill up fast, so only the latest are kept. Tests and weekly quizzes always stay. */
export function limitResults(results: readonly Result[]) {
  const small = results.filter(({ kind }) => !["readiness", "mock", "quiz"].includes(kind));
  const drop = new Set(small.slice(0, -200));
  return results.filter((result) => !drop.has(result));
}

/** Ticks made on either device count. */
export function joinPlans(plan: Plan, twin: Plan): Plan {
  const others = new Map(twin.slots.map((slot) => [slot.id, slot]));
  return {
    ...plan,
    slots: plan.slots.map((slot) => {
      const other = others.get(slot.id);
      return !slot.done && other?.done
        ? { ...other, ...slot, done: true, ...(other.doneOn ? { doneOn: other.doneOn } : {}) }
        : slot;
    }),
  };
}

export function joinPast(...lists: (readonly PastPlan[])[]): PastPlan[] {
  const found = new Map<string, PastPlan>();
  for (const item of lists.flat()) {
    const old = found.get(item.id);
    if (!old) {
      found.set(item.id, item);
      continue;
    }
    const quizzes = new Map(
      [...item.quizzes, ...old.quizzes].map((quiz) => [resultKey(quiz), quiz]),
    );
    found.set(item.id, {
      ...old,
      plan: joinPlans(old.plan, item.plan),
      quizzes: [...quizzes.values()].sort(byDate),
    });
  }
  const past = [...found.values()].sort((a, b) => a.endedAt.localeCompare(b.endedAt));
  while (past.length > 1 && JSON.stringify(past).length > MOST) past.shift();
  return past;
}

/** As a list of none or one: a plan replaced on the day it was made, before any work, has nothing to keep. */
export function toPast(plan: Plan | null, results: readonly Result[], endedAt: string): PastPlan[] {
  if (!plan) return [];
  const quizzes = results.filter(isQuiz);
  const untouched = !quizzes.length && !plan.slots.some(({ done }) => done);
  if (untouched && plan.startDate >= toDay(new Date(endedAt))) return [];
  return [{ id: planId(plan), endedAt, plan, quizzes }];
}

/** Every result, from this plan and the ones before it, oldest first. */
export const allResults = ({
  results,
  past,
}: {
  results: readonly Result[];
  past: readonly PastPlan[];
}) =>
  past.length ? [...past.flatMap(({ quizzes }) => quizzes), ...results].sort(byDate) : [...results];
