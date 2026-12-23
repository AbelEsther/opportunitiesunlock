import type { Plan } from "./plan";
import type { Result } from "./session";
import type { StudyState } from "./store";

/** The parts of a student's work that are saved to their account. Notes and tutor lessons are not. */
export const SAVED_PARTS = [
  "setup",
  "sessions",
  "results",
  "plan",
  "seen",
  "studied",
  "course",
] as const;
export type SavedWork = Pick<StudyState, (typeof SAVED_PARTS)[number] | "version"> & {
  changedAt?: string | undefined;
};

export const savedParts = (state: StudyState): SavedWork => ({
  version: state.version,
  changedAt: state.changedAt,
  setup: state.setup,
  sessions: state.sessions,
  results: state.results,
  plan: state.plan,
  seen: state.seen,
  studied: state.studied,
  course: state.course,
});

export const hasWork = (work: SavedWork) =>
  work.results.length > 0 || work.plan !== null || work.setup !== null || work.studied.length > 0;

const idOf = (result: Result) => result.id ?? `${result.kind}|${result.date}`;
const samePlan = (a: Plan | null, b: Plan | null) =>
  a !== null &&
  b !== null &&
  a.startDate === b.startDate &&
  a.slots.length === b.slots.length &&
  a.slots.every((slot, index) => slot.id === b.slots[index]?.id);

/**
 * Joins two copies of a student's work, for example from two phones. Scores from both are kept.
 * Where only one can be right, such as which study plan they follow, `main` wins.
 */
export function mergeWork(main: SavedWork, other: SavedWork): SavedWork {
  const same = samePlan(main.plan, other.plan);
  const plan =
    main.plan && other.plan && same
      ? {
          ...main.plan,
          slots: main.plan.slots.map((slot, index) => {
            const twin = other.plan?.slots[index];
            return !slot.done && twin?.done
              ? { ...twin, ...slot, done: true, ...(twin.doneOn ? { doneOn: twin.doneOn } : {}) }
              : slot;
          }),
        }
      : (main.plan ?? other.plan);
  // Quizzes belong to one plan, so those from a plan that lost do not count as this plan's weeks.
  const keepQuizzes = same || main.plan === null;
  const results = new Map<string, Result>();
  for (const result of other.results) {
    if (keepQuizzes || result.kind !== "quiz") results.set(idOf(result), result);
  }
  for (const result of main.results) results.set(idOf(result), result);

  const seen = { ...other.seen };
  for (const [id, count] of Object.entries(main.seen)) seen[id] = Math.max(count, seen[id] ?? 0);

  const studied = new Map<string, StudyState["studied"][number]>();
  for (const item of [...other.studied, ...main.studied]) {
    const key = `${item.subject}|${item.topic}`;
    const old = studied.get(key);
    if (!old || old.date < item.date) studied.set(key, item);
  }
  return {
    version: 1,
    changedAt: main.changedAt,
    setup: main.setup ?? other.setup,
    plan,
    course: main.course ?? other.course,
    seen,
    results: [...results.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-200),
    studied: [...studied.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100),
    sessions: {
      ...Object.fromEntries(
        Object.entries(other.sessions).filter(([key]) => keepQuizzes || !key.startsWith("quiz:")),
      ),
      ...main.sessions,
    },
  };
}
