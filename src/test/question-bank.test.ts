import { describe, expect, it } from "vitest";

import { BOOK_QUESTIONS, READING_TOPIC } from "@/lib/jamb/reading-text";
import { isBookOnly, markTest, startBookPractice, startTest } from "@/lib/study/session";
import { ENGLISH, loadBank, subjects } from "@/lib/study/subjects";

describe("Question bank", async () => {
  const bank = await loadBank(subjects.map((subject) => subject.name));

  it.each(subjects.map((subject) => [subject.name, subject] as const))(
    "%s has enough sound questions for a full session",
    (name, subject) => {
      const questions = bank[name] ?? [];
      expect(questions.length).toBeGreaterThanOrEqual(subject.questions);
      expect(subject.inBank, "Update inBank in subjects.ts").toBe(questions.length);
      expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
      expect(new Set(questions.map((q) => q.topic))).toEqual(new Set(subject.topics));
      for (const question of questions) {
        expect(new Set(question.options).size, question.prompt).toBe(4);
        const text = [question.prompt, question.why ?? "", ...question.options].join(" ");
        expect(text, question.prompt).not.toMatch(/\bNaN\b|\bundefined\b|\bInfinity\b/);
      }
    },
  );

  const topicOf = (id: string) => bank[ENGLISH]?.find((question) => question.id === id)?.topic;

  it("asks every question on the reading text once in a full round", () => {
    const session = startBookPractice(bank, ENGLISH, 500, 70, {});
    expect(session.items).toHaveLength(BOOK_QUESTIONS);
    expect(new Set(session.items.map(({ id }) => id)).size).toBe(BOOK_QUESTIONS);
    expect(session.items.every(({ id }) => topicOf(id) === READING_TOPIC)).toBe(true);
    expect(isBookOnly(markTest(session, bank, ""))).toBe(true);
  });

  it("leaves the reading text out of the readiness test, and keeps it in practice", () => {
    const ask = [{ subject: ENGLISH, count: 60 }];
    const has = (kind: "readiness" | "practice") =>
      startTest(kind, bank, ask, 40, {}).items.some(({ id }) => topicOf(id) === READING_TOPIC);
    expect(has("readiness")).toBe(false);
    expect(has("practice")).toBe(true);
  });
});
