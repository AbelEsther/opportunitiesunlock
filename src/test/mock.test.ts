import { beforeEach, describe, expect, it } from "vitest";

import { MOCK_MINUTES, startTest, subjectParts, subjectScores } from "@/lib/study/session";
import {
  deleteStudy,
  finishTest,
  setSession,
  toggleFlag,
  updateStudy,
  type StudyState,
} from "@/lib/study/store";
import { ENGLISH, findSubject, loadBank, subjects } from "@/lib/study/subjects";

const current = () => {
  let now!: StudyState;
  updateStudy((state) => (now = state));
  return now;
};
const others = subjects.map(({ name }) => name).filter((name) => name !== ENGLISH);
const choices = others.flatMap((a, i) =>
  others.slice(i + 1).flatMap((b, j) => others.slice(i + j + 2).map((c) => [ENGLISH, a, b, c])),
);

async function mock(names: string[]) {
  const bank = await loadBank(names);
  const asks = names.map((subject) => ({ subject, count: findSubject(subject)!.questions }));
  return { bank, session: startTest("mock", bank, asks, MOCK_MINUTES, {}) };
}

describe("mock exam", () => {
  beforeEach(() => deleteStudy());

  it("has 180 different questions in the right shares for every choice of subjects", async () => {
    expect(choices).toHaveLength(120);
    for (const names of choices) {
      const { session } = await mock(names);
      expect(new Set(session.items.map(({ id }) => id)).size).toBe(180);
      expect(subjectParts(session.items)).toEqual([
        { subject: names[0], from: 0, to: 59 },
        { subject: names[1], from: 60, to: 99 },
        { subject: names[2], from: 100, to: 139 },
        { subject: names[3], from: 140, to: 179 },
      ]);
      expect(session.secondsLeft).toBe(7200);
    }
  });

  it("marks each subject separately and keeps the score", async () => {
    const { bank, session } = await mock(choices[0]!);
    const answers = session.items.map(({ order }, index) => (index < 60 ? order.indexOf(0) : null));
    setSession("mock", { ...session, answers });
    finishTest("mock", bank, new Date());
    const [result] = current().results;
    expect(result).toMatchObject({ kind: "mock", right: 60, total: 180 });
    expect(subjectScores(result!).map((row) => row.percent)).toEqual([100, 0, 0, 0]);
  });

  it("flags and unflags a question, including in a test saved before flags existed", async () => {
    const { session } = await mock(choices[0]!);
    setSession("mock", session);
    toggleFlag("mock", 4);
    toggleFlag("mock", 9);
    toggleFlag("mock", 4);
    expect(current().sessions["mock"]?.flagged).toEqual([9]);
  });
});
