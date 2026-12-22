import { describe, expect, it } from "vitest";

import { checkCourse, type CourseEntry } from "@/lib/jamb/courses";
import { countdown, dateText, datesOn, keyDates } from "@/lib/jamb/dates";
import { findBadges, weeklyStreak } from "@/lib/study/encouragement";
import type { StudyState } from "@/lib/study/store";

const find = (id: string) => keyDates.find((date) => date.id === id)!;

describe("Key dates", () => {
  it("never shows a date that JAMB has not announced", () => {
    expect(dateText(find("results"))).toBe("Not yet announced");
    expect(countdown(find("results"), new Date(2026, 11, 22))).toBeNull();
  });

  it("counts down in plain words", () => {
    const at = (id: string, y: number, m: number, d: number) =>
      countdown(find(id), new Date(y, m - 1, d, 23));
    expect(at("mock", 2026, 12, 22)).toBe("In 60 days");
    expect(at("mock", 2027, 2, 19)).toBe("Tomorrow");
    expect(at("mock", 2027, 2, 20)).toBe("Today");
    expect(at("mock-choice", 2026, 12, 22)).toBe("Finished");
    expect(at("register", 2026, 12, 22)).toBe("Open now. Ends in 26 days");
    expect(at("exam", 2027, 3, 14)).toBe("Starts tomorrow");
  });

  it("marks the first and last days in the calendar", () => {
    expect(datesOn("2027-03-15").map(({ id }) => id)).toEqual(["exam"]);
    expect(datesOn("2027-03-20")).toEqual([]);
  });
});

describe("Course checker", () => {
  // Made up for this test only. Real entries must come from the official brochure.
  const entry: CourseEntry = {
    course: "Test Course",
    university: "Test University",
    required: ["Biology", "Chemistry"],
    choose: { count: 1, from: ["Physics", "Mathematics"] },
    oLevel: "-",
    special: null,
    source: { name: "-", url: "-" },
    checked: "2026-12-22",
    approvedBy: "Tester",
  };
  const check = (subjects: string[], entries = [entry], course = "test course ") =>
    checkCourse(course, "Test University", ["Use of English", ...subjects], entries);

  it("finds a match", () => {
    expect(check(["Physics", "Chemistry", "Biology"]).result).toBe("Matches");
  });

  it("explains what is wrong", () => {
    const wrong = check(["Physics", "Chemistry", "Economics"]);
    expect(wrong.result).toBe("Does not match");
    expect(wrong.problems).toEqual(["You need Biology, but you have not chosen it."]);
    expect(check(["Biology", "Chemistry", "Economics"]).problems[0]).toContain("Mathematics");
  });

  it("does not guess about unknown or unapproved courses", () => {
    const good = ["Physics", "Chemistry", "Biology"];
    expect(check(good, [entry], "Another").result).toBe("Check with the university");
    expect(check(good, [{ ...entry, approvedBy: null }]).result).toBe("Check with the university");
  });
});

describe("Encouragement", () => {
  const today = new Date(2027, 0, 27);
  const study = (days: string[]): StudyState => ({
    version: 1,
    setup: null,
    sessions: {},
    results: [],
    plan: null,
    seen: {},
    lesson: null,
    notes: [],
    course: null,
    studied: days.map((date) => ({ subject: "s", topic: date, date })),
  });
  const streak = (...days: string[]) => weeklyStreak(study(days), today);

  it("counts weeks, allows one rest week and ignores a week that has just begun", () => {
    expect(streak()).toEqual({ weeks: 0, rested: false });
    expect(streak("2027-01-25", "2027-01-26").weeks).toBe(1);
    expect(streak("2027-01-20", "2027-01-13").weeks).toBe(2);
    expect(streak("2027-01-25", "2027-01-11", "2027-01-04")).toEqual({ weeks: 3, rested: true });
    expect(streak("2027-01-25", "2027-01-04").weeks).toBe(1);
  });

  it("rewards improvement, not only high scores", () => {
    const result = (right: number, total: number) => ({
      kind: "practice" as const,
      week: null,
      subjects: ["Physics"],
      date: "2027-01-25",
      right,
      total,
      topics: [{ subject: "Physics", topic: "Motion", right, total }],
    });
    const earned = (...scores: number[]) =>
      findBadges({ ...study([]), results: scores.map((score) => result(score, 10)) }, today)
        .filter((badge) => badge.earned)
        .map((badge) => badge.name);
    expect(earned(2, 3)).toEqual(["Moving up"]);
    expect(earned(5, 6)).toEqual(["Moving up", "Turned around"]);
    expect(earned(9, 9)).toEqual([]);
  });
});
