import { describe, expect, it } from "vitest";

import { allResults } from "@/lib/study/archive";
import { findBadges } from "@/lib/study/encouragement";
import { bestGame, starsFor, toughTopics } from "@/lib/study/games";
import { mergeWork, savedParts, type SavedWork } from "@/lib/study/merge";
import { rollOver, sessionsLeft, weekEnding, weekTopics, type Plan } from "@/lib/study/plan";
import { nextSession, pastReports, startingPoint, weekReports } from "@/lib/study/progress";
import type { Result } from "@/lib/study/session";
import {
  addResult,
  currentWork,
  empty,
  saveSetup,
  updateStudy,
  type StudyState,
} from "@/lib/study/store";

const slot = (id: string, week: number, date: string, done = false) => ({
  id,
  week,
  date,
  subject: "Biology",
  topic: `Topic ${id}`,
  done,
});
const plan = (...done: string[]): Plan => ({
  startDate: "2026-12-07",
  weeks: 3,
  slots: [
    slot("a", 1, "2026-12-07", done.includes("a")),
    slot("b", 1, "2026-12-09", done.includes("b")),
    slot("c", 2, "2026-12-15", done.includes("c")),
    slot("d", 3, "2026-12-22", done.includes("d")),
  ],
});
const result = (kind: Result["kind"], date: string, right: number, week: number | null = null) => ({
  id: `${kind}-${date}`,
  kind,
  week,
  subjects: ["Biology"],
  date,
  right,
  total: 10,
  topics: [{ subject: "Biology", topic: "Cells", right, total: 10 }],
});
const work = (change: Partial<StudyState>): SavedWork => savedParts({ ...empty, ...change });

describe("joining work from two devices", () => {
  it("keeps every score once, and sessions ticked on either device", () => {
    const shared = result("readiness", "2026-12-07T10:00:00Z", 4);
    const one = result("practice", "2026-12-08T10:00:00Z", 6);
    const two = result("quiz", "2026-12-13T10:00:00Z", 7, 1);
    const joined = mergeWork(
      work({ plan: plan("a"), results: [shared, one], seen: { q1: 2 } }),
      work({ plan: plan("b"), results: [shared, two], seen: { q1: 1, q2: 1 } }),
    );
    expect(joined.results).toEqual([shared, one, two]);
    expect(joined.plan?.slots.filter(({ done }) => done).map(({ id }) => id)).toEqual(["a", "b"]);
    expect(joined.seen).toEqual({ q1: 2, q2: 1 });
  });

  it("puts away a plan that is not kept, with its weekly quizzes", () => {
    const other = { ...plan(), startDate: "2026-11-02" };
    const quiz = result("quiz", "2026-11-08T10:00:00Z", 5, 1);
    const joined = mergeWork(
      work({ plan: plan() }),
      work({ plan: other, results: [quiz, result("mock", "2026-11-09T10:00:00Z", 5)] }),
    );
    expect(joined.plan?.startDate).toBe("2026-12-07");
    expect(joined.results.map(({ kind }) => kind)).toEqual(["mock"]);
    expect(joined.past).toMatchObject([{ plan: { startDate: "2026-11-02" }, quizzes: [quiz] }]);
  });

  const one = { ...plan("a"), madeAt: "2026-12-07T08:00:00.000Z" };
  const two = { ...plan(), startDate: "2026-12-14", madeAt: "2026-12-14T08:00:00.000Z" };
  const quiz = result("quiz", "2026-12-13T10:00:00Z", 7, 1);
  const away = { id: one.madeAt, endedAt: two.madeAt, plan: one, quizzes: [quiz] };

  it("does not bring back a plan that the other device has replaced", () => {
    // This phone was offline, and ticked a session of the old plan after the new one was made.
    const late = work({
      plan: { ...plan("a", "b"), madeAt: one.madeAt },
      results: [quiz],
      changedAt: "2026-12-15T08:00:00.000Z",
    });
    const moved = work({ plan: two, past: [away], changedAt: two.madeAt });
    for (const joined of [mergeWork(late, moved), mergeWork(moved, late)]) {
      expect(joined.plan?.madeAt).toBe(two.madeAt);
      expect(joined.results).toEqual([]);
      expect(joined.past).toHaveLength(1);
      expect(joined.past[0]?.quizzes).toEqual([quiz]);
      expect(joined.past[0]?.plan.slots.filter(({ done }) => done)).toHaveLength(2);
    }
  });

  it("does not bring it back while the student still has to take a new readiness test", () => {
    const waiting = work({ past: [away], changedAt: two.madeAt });
    const old = work({ plan: one, results: [quiz] });
    expect(mergeWork(waiting, old).plan).toBeNull();
    expect(mergeWork(old, waiting).plan).toBeNull();
  });

  it("never includes the tutor lesson or notes", () => {
    expect(Object.keys(work({}))).not.toContain("notes");
    expect(Object.keys(work({}))).not.toContain("lesson");
  });
});

describe("making a new plan", () => {
  const setup = {
    subjects: ["Use of English", "Biology", "Physics", "Chemistry"],
    confidence: {},
    days: [1, 2, 3, 4, 5],
    hours: 1,
    startTime: "16:00",
    examDate: null,
  };
  const quiz = result("quiz", "2026-12-13T10:00:00Z", 7, 1);
  const readiness = { ...result("readiness", "2026-12-07T10:00:00Z", 4), subjects: setup.subjects };
  const begin = () =>
    updateStudy(() => ({ ...empty, setup, plan: plan("a"), results: [readiness, quiz] }));

  it("keeps the old plan and its quizzes, apart from the new plan’s weeks", () => {
    begin();
    saveSetup({ ...setup, hours: 2 }, new Date(2026, 11, 16, 9));
    const next = currentWork();
    expect(next.past).toMatchObject([{ plan: plan("a"), quizzes: [quiz] }]);
    expect(next.results).toEqual([readiness]);
    expect(allResults(next)).toEqual([readiness, quiz]);
    expect(weekReports(next, new Date(2026, 11, 16))[0]?.quiz).toBeUndefined();
    expect(pastReports(next, next.past[0]!)).toMatchObject([
      { week: 2, quiz: undefined },
      { week: 1, done: 1, planned: 2, quiz },
    ]);
    // And again, for a second new plan on another day.
    saveSetup(setup, new Date(2026, 11, 18, 9));
    expect(currentWork().past).toHaveLength(2);
  });

  it("keeps it when the subjects change too, before there is a new plan", () => {
    begin();
    const subjects = ["Use of English", "Biology", "Physics", "Economics"];
    expect(saveSetup({ ...setup, subjects }, new Date(2026, 11, 16))).toBe(false);
    expect(currentWork().plan).toBeNull();
    expect(currentWork().past[0]?.quizzes).toEqual([quiz]);
  });

  it("does not keep a plan that was changed on its first day, before any work", () => {
    updateStudy(() => ({ ...empty, setup, results: [readiness] }));
    const day = new Date(2026, 11, 16, 9);
    saveSetup(setup, day);
    saveSetup({ ...setup, hours: 2 }, new Date(2026, 11, 16, 10));
    expect(currentWork().plan).not.toBeNull();
    expect(currentWork().past).toEqual([]);
  });

  it("keeps badges and streaks that were earned under the old plan", () => {
    const five = plan("a", "b", "c", "d");
    updateStudy(() => ({ ...empty, setup, plan: five, results: [readiness, quiz] }));
    const at = new Date(2026, 11, 16, 9);
    const before = findBadges(currentWork(), at);
    saveSetup({ ...setup, hours: 2 }, at);
    expect(findBadges(currentWork(), at)).toEqual(before);
  });

  it("never lets games push out tests and weekly quizzes", () => {
    begin();
    for (let i = 0; i < 230; i += 1)
      addResult(result("quick", new Date(2026, 11, 17, 0, i).toISOString(), 5));
    const kinds = currentWork().results.map(({ kind }) => kind);
    expect(kinds.slice(0, 2)).toEqual(["readiness", "quiz"]);
    expect(kinds).toHaveLength(202);
  });
});

describe("my progress", () => {
  const today = new Date(2026, 11, 16);
  const study: StudyState = {
    ...empty,
    plan: plan("a"),
    results: [
      result("readiness", "2026-12-07T10:00:00Z", 3),
      result("quiz", "2026-12-13T10:00:00Z", 5, 1),
      result("readiness", "2026-12-14T10:00:00Z", 9),
    ],
  };

  it("reports only the weeks that have begun", () => {
    expect(weekReports(study, today)).toMatchObject([
      { week: 2, done: 0, planned: 1, quiz: undefined, improved: [], weak: [] },
      {
        week: 1,
        done: 1,
        planned: 2,
        quiz: { right: 5 },
        improved: ["Biology: Cells"],
        weak: ["Biology: Cells"],
      },
    ]);
  });
  it("starts from the first readiness score", () => {
    expect(startingPoint(study)?.right).toBe(3);
  });
  it("offers the next session, or the last one missed", () => {
    expect(nextSession(plan("a"), today)?.id).toBe("d");
    expect(nextSession(plan("a", "d"), today)?.id).toBe("c");
    expect(nextSession(plan("a", "b", "c", "d"), today)).toBeUndefined();
  });
});

describe("game room", () => {
  const study: StudyState = {
    ...empty,
    results: [
      result("quick", "2026-12-07T10:00:00Z", 8),
      result("practice", "2026-12-08T10:00:00Z", 3),
      result("quick", "2026-12-09T10:00:00Z", 5),
    ],
  };
  it("keeps the best game score, not other tests", () => {
    expect(bestGame(study, "Biology")).toBe(80);
    expect(bestGame(study, "Physics")).toBeNull();
  });
  it("offers a rematch only on topics whose latest score is low", () => {
    expect(toughTopics(study, "Biology")).toEqual(["Cells"]);
    const won = {
      ...study,
      results: [...study.results, result("quick", "2026-12-10T10:00:00Z", 7)],
    };
    expect(toughTopics(won, "Biology")).toEqual([]);
  });
  it("gives stars at 50, 70 and 90 per cent", () => {
    expect([49, 50, 70, 89, 90].map(starsFor)).toEqual([0, 1, 2, 2, 3]);
  });
});

describe("weeks that end unfinished", () => {
  const setup = {
    subjects: ["Biology"],
    confidence: {},
    days: [2, 4],
    hours: 1,
    startTime: "16:00",
    examDate: null,
  };
  const monday = new Date(2026, 11, 14, 9);
  it("moves what is left into the new week, on study days, and keeps where it came from", () => {
    const next = rollOver(plan("a"), setup, monday);
    expect(next.slots[0]).toMatchObject({ week: 1, done: true });
    // Tuesday already has a session, so it goes to Thursday.
    expect(next.slots[1]).toMatchObject({ id: "b", week: 2, from: 1, date: "2026-12-17" });
    expect(next.slots).toHaveLength(4);
    expect(rollOver(next, setup, monday)).toBe(next);
  });
  it("keeps both weeks' quizzes locked until the moved session is ticked", () => {
    const next = rollOver(plan("a"), setup, monday);
    expect([sessionsLeft(next, 1), sessionsLeft(next, 2)]).toEqual([1, 2]);
    expect(weekTopics(next, 1).map(({ topic }) => topic)).toEqual(["Topic a", "Topic b"]);
  });
  it("remembers the first week when a session moves twice, and stops at the end of the plan", () => {
    const later = rollOver(rollOver(plan("a"), setup, monday), setup, new Date(2026, 11, 21));
    expect(later.slots[1]).toMatchObject({ week: 3, from: 1 });
    expect(later.slots[2]).toMatchObject({ week: 3, from: 2 });
    expect(rollOver(plan(), setup, new Date(2027, 0, 5))).toEqual(plan());
  });
  it("reminds only in the last three days, and only if something is left", () => {
    expect(weekEnding(plan(), new Date(2026, 11, 10, 20))).toBeNull();
    expect(weekEnding(plan(), new Date(2026, 11, 11, 20))).toEqual({
      week: 1,
      left: 2,
      daysLeft: 2,
    });
    expect(weekEnding(plan("a"), new Date(2026, 11, 13, 20))).toEqual({
      week: 1,
      left: 1,
      daysLeft: 0,
    });
    expect(weekEnding(plan("a", "b"), new Date(2026, 11, 13))).toBeNull();
  });
});
