import { describe, expect, it } from "vitest";

import { loadBank, subjects } from "@/lib/study/subjects";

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
});
