import { beforeEach, describe, expect, it } from "vitest";

import { calendarFile, classPhase, fromBox, reminders, toBox, wat, watDate } from "@/lib/live/time";
import type { LiveClass, LiveQuiz } from "@/lib/live/types";
import { currentWeek, sessionsLeft } from "@/lib/study/plan";
import { startQuickQuiz } from "@/lib/study/session";
import { addToPlan, deleteStudy, updateStudy, type StudyState } from "@/lib/study/store";
import { loadBank } from "@/lib/study/subjects";

const START = "2026-12-25T18:00:00Z";
const at = (minutes: number) => new Date(START).getTime() + minutes * 60_000;
const item = {
  id: "c1",
  title: "Surds, simply",
  subject: "Mathematics",
  topic: "Surds",
  starts_at: START,
  minutes: 60,
  cancelled: false,
  mine: false,
} as LiveClass;

describe("Live class times", () => {
  it("are in Nigerian time", () => {
    expect(wat(START)).toBe("Fri 25 Dec, 7:00 pm");
    expect(watDate("2026-12-25T23:30:00Z")).toBe("2026-12-26");
    expect(toBox(START)).toBe("2026-12-25T19:00");
    expect(fromBox("2026-12-25T19:00")).toBe("2026-12-25T18:00:00.000Z");
  });

  it("let students join from ten minutes before until the end", () => {
    const phases = [-11, -10, 0, 59, 60].map((minutes) => classPhase(item, at(minutes)));
    expect(phases).toEqual(["later", "open", "live", "live", "over"]);
  });

  it("remind students a day before and 15 minutes before", () => {
    const text = (minutes: number) => reminders([item], [], at(minutes))[0]?.text;
    expect(text(-25 * 60)).toBeUndefined();
    expect(text(-23 * 60)).toBe("Surds, simply is tomorrow at 7:00 pm.");
    expect(text(-15)).toBe("Surds, simply starts in 15 minutes.");
    expect(text(5)).toBe("Surds, simply is on now.");
    expect(text(61)).toBeUndefined();
    expect(reminders([{ ...item, cancelled: true }], [], at(-15))).toEqual([]);
  });

  it("remind students about an open quiz they have not finished", () => {
    const quiz = {
      id: "q1",
      title: "Friday",
      opens_at: START,
      closes_at: new Date(at(120)).toISOString(),
      status: "published",
      mine: false,
      started: false,
      finished: false,
    } as LiveQuiz;
    const text = (minutes: number, change = {}) =>
      reminders([], [{ ...quiz, ...change }], at(minutes))[0]?.text;
    expect(text(-61)).toBeUndefined();
    expect(text(-60)).toContain("opens at 7:00 pm");
    expect(text(10)).toContain("is open until");
    expect(text(10, { started: true, finished: true })).toBeUndefined();
    expect(text(130, { started: true, finished: true })).toContain("result");
  });

  it("go into a calendar file with two alarms and no meeting link", () => {
    const file = calendarFile(item, "https://example.com/live-classes/c1");
    expect(file).toContain("DTSTART:20261225T180000Z");
    expect(file).toContain("SUMMARY:Surds\\, simply");
    expect(file.match(/TRIGGER:/g)).toHaveLength(2);
    expect(file).not.toMatch(/meet\.google|zoom/);
  });
});

describe("Quick quiz", async () => {
  const bank = await loadBank(["Government"]);
  it("uses only the chosen topics and never repeats a question", () => {
    const session = startQuickQuiz(bank, "Government", ["International relations"], 30, 20, {});
    const topics = session.items.map(
      ({ id }) => bank["Government"]?.find((question) => question.id === id)?.topic,
    );
    expect(new Set(topics)).toEqual(new Set(["International relations"]));
    expect(new Set(session.items.map(({ id }) => id)).size).toBe(30);
  });
});

describe("Adding a topic to the study plan", () => {
  beforeEach(() => deleteStudy());
  const topic = [{ subject: "Government", topic: "International relations" }];
  const today = new Date("2026-12-22T10:00:00");
  const slot = (week: number, date: string) => ({
    id: date,
    week,
    date,
    subject: "Physics",
    topic: "Motion",
    done: false,
  });

  it("uses next week, and says so when there is nothing to change", () => {
    expect(addToPlan(topic, today)).toBe("no-plan");
    const plan = {
      startDate: "2026-12-21",
      weeks: 2,
      slots: [slot(1, "2026-12-22"), slot(2, "2026-12-29")],
    };
    let now: StudyState | undefined;
    updateStudy((old) => ({ ...old, plan }));
    expect(currentWeek(plan, today)).toBe(1);
    expect(sessionsLeft(plan, 1)).toBe(1);
    expect(addToPlan(topic, today)).toBe("added");
    updateStudy((old) => (now = old));
    expect(now?.plan?.slots.map((one) => one.topic)).toEqual(["Motion", "International relations"]);
  });
});
