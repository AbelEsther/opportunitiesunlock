import { isQuiz, joinPast, joinPlans, limitResults, planId, resultKey, toPast } from "./archive";
import type { Result } from "./session";
import type { StudyState } from "./store";

/** The parts of a student's work that are saved to their account. Notes and tutor lessons are not. */
export const SAVED_PARTS = [
  "setup",
  "sessions",
  "results",
  "plan",
  "past",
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
  past: state.past,
  seen: state.seen,
  studied: state.studied,
  course: state.course,
});

export const hasWork = (work: SavedWork) =>
  work.results.length > 0 ||
  work.plan !== null ||
  work.setup !== null ||
  work.studied.length > 0 ||
  work.past.length > 0;

const idOf = (result: Result) => result.id ?? `${result.kind}|${result.date}`;
const idOfPlan = ({ plan }: SavedWork) => (plan ? planId(plan) : null);

/**
 * Joins two copies of a student's work, for example from two phones. Scores from both are kept.
 * Where only one can be right, such as which study plan they follow, `main` wins, unless the other
 * copy has already ended that plan. A plan that is not followed goes to the earlier plans.
 */
export function mergeWork(main: SavedWork, other: SavedWork): SavedWork {
  const [mine, theirs] = [idOfPlan(main), idOfPlan(other)];
  const old = theirs !== null && main.past.some(({ id }) => id === theirs);
  const ended = !old && mine !== null && other.past.some(({ id }) => id === mine);
  const followed = ended ? other.plan : (main.plan ?? (old ? null : other.plan));
  const plan =
    main.plan && other.plan && mine === theirs ? joinPlans(main.plan, other.plan) : followed;
  const following = plan ? planId(plan) : null;
  // Quizzes belong to one plan, so those of a plan that lost go away with it.
  const keeps = (id: string | null) => id === null || id === following;

  const endedAt = plan?.madeAt ?? main.changedAt ?? new Date().toISOString();
  const past = joinPast(
    main.past,
    other.past,
    ...[main, other].map((work) =>
      keeps(idOfPlan(work)) ? [] : toPast(work.plan, work.results, endedAt),
    ),
  ).filter(({ id }) => id !== following);
  const away = new Set(past.flatMap(({ quizzes }) => quizzes.map(resultKey)));
  const results = new Map<string, Result>();
  for (const work of [other, main])
    for (const result of work.results)
      if (!isQuiz(result) || (keeps(idOfPlan(work)) && !away.has(resultKey(result))))
        results.set(idOf(result), result);
  const sessions = (work: SavedWork) =>
    Object.fromEntries(
      Object.entries(work.sessions).filter(
        ([key]) =>
          (keeps(idOfPlan(work)) || !key.startsWith("quiz:")) &&
          // A readiness test for subjects the student has changed since.
          !(ended && work === main && key === "readiness"),
      ),
    );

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
    setup: ended ? other.setup : (main.setup ?? other.setup),
    plan,
    past,
    course: main.course ?? other.course,
    seen,
    results: limitResults([...results.values()].sort((a, b) => a.date.localeCompare(b.date))),
    studied: [...studied.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100),
    sessions: { ...sessions(other), ...sessions(main) },
  };
}
