import { describe, expect, it } from "vitest";

import { BOOK_QUESTIONS, READING_TOPIC } from "@/lib/jamb/reading-text";
import { bankSizes } from "@/lib/study/bank-sizes";
import biology from "@/lib/study/bank/past/why/biology.json";
import chemistry from "@/lib/study/bank/past/why/chemistry.json";
import crs from "@/lib/study/bank/past/why/christian-religious-studies.json";
import commerce from "@/lib/study/bank/past/why/commerce.json";
import economics from "@/lib/study/bank/past/why/economics.json";
import literature from "@/lib/study/bank/past/why/literature.json";
import mathematics from "@/lib/study/bank/past/why/mathematics.json";
import physics from "@/lib/study/bank/past/why/physics.json";
import accounts from "@/lib/study/bank/past/why/principles-of-accounts.json";
import { isBookOnly, markTest, startBookPractice, startTest } from "@/lib/study/session";
import { ENGLISH, loadBank, subjects } from "@/lib/study/subjects";

describe("Question bank", async () => {
  const bank = await loadBank(subjects.map((subject) => subject.name));

  it.each(subjects.map((subject) => [subject.name, subject] as const))(
    "%s has enough sound questions for a full session",
    (name, subject) => {
      const questions = bank[name] ?? [];
      expect(questions.length).toBeGreaterThanOrEqual(subject.questions);
      expect(bankSizes[name], "Update bank-sizes.ts").toBe(questions.length);
      expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
      expect(new Set(questions.map((q) => q.topic))).toEqual(new Set(subject.topics));
      for (const question of questions) {
        expect(new Set(question.options).size, question.prompt).toBe(4);
        const text = [question.prompt, question.why ?? "", ...question.options].join(" ");
        expect(text, question.prompt).not.toMatch(/\bNaN\b|\bundefined\b|\bInfinity\b/);
      }
    },
  );

  it("has no words that scanning joined, split or cut", () => {
    for (const questions of Object.values(bank))
      for (const { past, prompt, options, id } of questions) {
        if (!past) continue;
        const text = [prompt, ...options].join(" | ");
        expect(text, id).not.toMatch(/[a-z][';]s[a-z]{2,}|[a-z]\.[A-Z][a-z]|,,| nd |CHRISTIAN REL/);
      }
  });

  it("explains every past question in the subjects added last, and nothing that is not there", () => {
    const files = {
      "Principles of Accounts": accounts,
      Commerce: commerce,
      Mathematics: mathematics,
      Physics: physics,
      Biology: biology,
      Economics: economics,
      Chemistry: chemistry,
      "Christian Religious Studies": crs,
      "Literature in English": literature,
    };
    for (const [subject, reasons] of Object.entries(files)) {
      const questions = bank[subject]?.filter(({ past }) => past) ?? [];
      expect(questions.filter(({ why }) => !why).map(({ id }) => id)).toEqual([]);
      expect(questions.length, subject).toBe(Object.keys(reasons).length);
    }
  });

  it("keeps the id of a question that was corrected, so saved work still finds it", () => {
    const find = (subject: string, id: string) => bank[subject]?.find((row) => row.id === id);
    expect(find("Commerce", "com-past-1rgwuvw")?.options[3]).toBe(
      "Manufacturers Association of Nigeria",
    );
    expect(find("Use of English", "eng-past-1s0kfap")?.prompt).toContain("“prodigal”");
    const asa = bank["Christian Religious Studies"]?.find(({ prompt }) =>
      prompt.startsWith("A good example of parental upbringing"),
    );
    expect(asa?.options[0]).toBe("Asa");
  });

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
