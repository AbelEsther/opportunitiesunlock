import { useSyncExternalStore } from "react";

import { isQuiz, joinPast, limitResults, toPast, type PastPlan } from "./archive";
import {
  carryForward,
  currentWeek,
  findNeeds,
  makePlan,
  rollOver,
  type Plan,
  type Setup,
} from "./plan";
import { SAVED_PARTS, type SavedWork } from "./merge";
import { markTest, weakTopics, type Result, type Seen, type Session } from "./session";
import type { Bank } from "./subjects";
import type { Lesson, Note } from "../tutor/lesson";

/**
 * A student's work, kept in this browser so that it works without internet.
 * When a student logs in, `sync.ts` also saves it to their account. Each student on a shared phone
 * has their own copy, and so does anyone who has not logged in.
 */
export type StudyState = {
  version: 1;
  setup: Setup | null;
  sessions: Record<string, Session>;
  results: Result[];
  plan: Plan | null;
  /** Earlier study plans with their weekly quizzes, oldest first. `results` has only this plan’s quizzes. */
  past: PastPlan[];
  seen: Seen;
  /** The AI study tutor lesson the student is on, with any material they added. */
  lesson: Lesson | null;
  notes: Note[];
  studied: { subject: string; topic: string; date: string }[];
  /** The last course the student checked and chose to keep. */
  course: SavedCourse | null;
  /** When something that is saved to the account last changed. */
  changedAt?: string | undefined;
};

export type SavedCourse = {
  course: string;
  university: string;
  subjects: string[];
  result: string;
  date: string;
};

const KEY = "opportunities-unlock-study";
export const empty: StudyState = {
  version: 1,
  setup: null,
  sessions: {},
  results: [],
  plan: null,
  past: [],
  seen: {},
  lesson: null,
  notes: [],
  studied: [],
  course: null,
};

const OWNER = `${KEY}-owner`;
/** The logged-in student whose work this is, or null for someone who has not logged in. */
const readOwner = () => {
  try {
    return window.localStorage.getItem(OWNER);
  } catch {
    return null;
  }
};
const keyFor = (owner: string | null) => (owner ? `${KEY}:${owner}` : KEY);

let state: StudyState | null = null;
let saved = true;
const listeners = new Set<() => void>();

function read(): StudyState {
  if (state) return state;
  state = stored(readOwner());
  return state;
}

function stored(owner: string | null): StudyState {
  try {
    const found = JSON.parse(
      window.localStorage.getItem(keyFor(owner)) ?? "null",
    ) as StudyState | null;
    return found?.version === 1 ? { ...empty, ...found } : empty;
  } catch {
    return empty;
  }
}

/** Shows another person's work when someone logs in or out. */
export function switchOwner(owner: string | null) {
  if (readOwner() === owner) return;
  try {
    if (owner) window.localStorage.setItem(OWNER, owner);
    else window.localStorage.removeItem(OWNER);
  } catch {
    return;
  }
  state = null;
  listeners.forEach((listener) => listener());
}
export const currentOwner = readOwner;
export const currentWork = () => read();

/** Work done on this device by someone who had not logged in. */
export const visitorWork = () => stored(null);
export const removeVisitorWork = () => window.localStorage.removeItem(KEY);

/** Puts in work that came from the account, without marking it as a change made here. */
export function replaceWork(work: SavedWork) {
  write({ ...read(), ...work });
}

export function updateStudy(change: (state: StudyState) => StudyState) {
  const old = read();
  const next = change(old);
  const changed = SAVED_PARTS.some((part) => next[part] !== old[part]);
  write(changed ? { ...next, changedAt: new Date().toISOString() } : next);
}

function write(next: StudyState) {
  state = next;
  try {
    window.localStorage.setItem(keyFor(readOwner()), JSON.stringify(state));
    saved = true;
  } catch {
    // Private browsing or a full device: the work still lasts until the page is closed.
    saved = false;
  }
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== OWNER && event.key !== keyFor(readOwner())) return;
    state = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Null on the server and for the first moment in the browser, before saved work is read. */
export const useStudy = () => useSyncExternalStore<StudyState | null>(subscribe, read, () => null);
export const useIsSaved = () =>
  useSyncExternalStore(
    subscribe,
    () => saved,
    () => true,
  );

export function deleteStudy() {
  updateStudy(() => ({ ...empty }));
}

const sameSubjects = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((subject) => b.includes(subject));

export const latestReadiness = (from: StudyState) =>
  from.results
    .filter(
      (result) =>
        result.kind === "readiness" &&
        from.setup !== null &&
        sameSubjects(result.subjects, from.setup.subjects),
    )
    .at(-1);

/** Puts the plan that is about to be replaced away with its quizzes, so its weeks never mix with the new ones. */
function archive(old: StudyState, now: Date): Pick<StudyState, "past" | "results"> {
  if (!old.plan) return { past: old.past, results: old.results };
  return {
    past: joinPast(old.past, toPast(old.plan, old.results, now.toISOString())),
    results: old.results.filter((result) => !isQuiz(result)),
  };
}
const newPlan = (setup: Setup, readiness: Result, now: Date): Plan => ({
  ...makePlan(setup, findNeeds(setup, readiness), now),
  madeAt: now.toISOString(),
});

/** Returns true if the student already has a readiness score for these subjects. */
export function saveSetup(setup: Setup, today: Date) {
  let planned = false;
  updateStudy((old) => {
    const next = { ...old, setup };
    const readiness = latestReadiness(next);
    planned = readiness !== undefined;
    const { readiness: _, ...rest } = old.sessions;
    const changed = !old.setup || !sameSubjects(old.setup.subjects, setup.subjects);
    const sessions = Object.fromEntries(
      Object.entries(changed ? rest : old.sessions).filter(([key]) => !key.startsWith("quiz:")),
    );
    return {
      ...next,
      ...archive(old, today),
      sessions,
      plan: readiness ? newPlan(setup, readiness, today) : null,
    };
  });
  return planned;
}

export function changeSession(key: string, change: Partial<Session>) {
  updateStudy((old) => {
    const session = old.sessions[key];
    if (!session) return old;
    return { ...old, sessions: { ...old.sessions, [key]: { ...session, ...change } } };
  });
}

export function setSession(key: string, session: Session) {
  updateStudy((old) => ({ ...old, sessions: { ...old.sessions, [key]: session } }));
}

export function toggleFlag(key: string, index: number) {
  updateStudy((old) => {
    const session = old.sessions[key];
    if (!session) return old;
    const flagged = session.flagged ?? [];
    return {
      ...old,
      sessions: {
        ...old.sessions,
        [key]: {
          ...session,
          flagged: flagged.includes(index)
            ? flagged.filter((other) => other !== index)
            : [...flagged, index],
        },
      },
    };
  });
}

/** Closes a finished test. Its score stays in the results. */
export function removeSession(key: string) {
  updateStudy((old) => {
    const { [key]: _, ...sessions } = old.sessions;
    return { ...old, sessions };
  });
}

export function finishTest(key: string, bank: Bank, now: Date) {
  updateStudy((old) => {
    const session = old.sessions[key];
    if (!session || session.finished) return old;
    const result = markTest(session, bank, now.toISOString());
    const seen = { ...old.seen };
    for (const { id } of session.items) seen[id] = (seen[id] ?? 0) + 1;

    let { plan } = old;
    if (session.kind === "readiness" && old.setup) {
      plan = newPlan(old.setup, result, now);
    } else if (session.kind === "quiz" && plan && session.week !== null) {
      plan = carryForward(plan, session.week, weakTopics(result));
    }
    // A new readiness test starts a new plan, so the old one is put away with its quizzes.
    const fresh = session.kind === "readiness";
    const sessions = fresh
      ? Object.fromEntries(Object.entries(old.sessions).filter(([k]) => !k.startsWith("quiz:")))
      : old.sessions;
    const kept = fresh ? archive(old, now) : { past: old.past, results: old.results };
    return {
      ...old,
      past: kept.past,
      plan,
      seen,
      results: limitResults([...kept.results, result]),
      sessions: { ...sessions, [key]: { ...session, finished: true } },
    };
  });
}

export function changeSlot(id: string, change: { done?: boolean; doneOn?: string; date?: string }) {
  updateStudy((old) =>
    old.plan
      ? {
          ...old,
          plan: {
            ...old.plan,
            slots: old.plan.slots.map((slot) => (slot.id === id ? { ...slot, ...change } : slot)),
          },
        }
      : old,
  );
}

/** Moves unfinished sessions of earlier weeks into this one. */
export function rollPlanOver(now: Date) {
  updateStudy((old) => {
    if (!old.plan || !old.setup) return old;
    const plan = rollOver(old.plan, old.setup, now);
    return plan === old.plan ? old : { ...old, plan };
  });
}

/**
 * Puts topics into next week's plan, or into this week if there is no next week.
 * They replace sessions that are not done yet, as weak quiz topics do.
 */
export function addToPlan(topics: readonly { subject: string; topic: string }[], now: Date) {
  let done: "added" | "already" | "no-plan" = "no-plan";
  updateStudy((old) => {
    if (!old.plan) return old;
    const week = currentWeek(old.plan, now);
    const text = JSON.stringify(old.plan.slots);
    for (const after of [week, week - 1]) {
      const plan = carryForward(old.plan, after, topics);
      if (JSON.stringify(plan.slots) !== text) {
        done = "added";
        return { ...old, plan };
      }
    }
    done = "already";
    return old;
  });
  return done as "added" | "already" | "no-plan";
}

export function setLesson(lesson: Lesson | null) {
  updateStudy((old) => ({ ...old, lesson }));
}

/** Changes the open lesson only if it is still the same one, in case a reply comes late. */
export function changeLesson(id: string, change: (lesson: Lesson) => Lesson) {
  updateStudy((old) => (old.lesson?.id === id ? { ...old, lesson: change(old.lesson) } : old));
}

export function addStudied(subject: string, topic: string, now: Date) {
  updateStudy((old) => ({
    ...old,
    studied: [
      { subject, topic, date: now.toISOString() },
      ...old.studied.filter((item) => item.subject !== subject || item.topic !== topic),
    ].slice(0, 100),
  }));
}

export function addResult(result: Result) {
  updateStudy((old) => ({ ...old, results: limitResults([...old.results, result]) }));
}

export function saveNote(note: Note) {
  updateStudy((old) => ({
    ...old,
    notes: [note, ...old.notes.filter((item) => item.id !== note.id)].slice(0, 100),
  }));
}

export function deleteNote(id: string) {
  updateStudy((old) => ({ ...old, notes: old.notes.filter((note) => note.id !== id) }));
}

export function saveCourse(course: SavedCourse | null) {
  updateStudy((old) => ({ ...old, course }));
}
