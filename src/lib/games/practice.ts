import { loadBank } from "@/lib/study/subjects";

import { mark, mixedOrder, pick, RIGHT, show, type Outcome, type Paper } from "./rules";

/** A round on this device only. It is marked here, because nothing about it counts. */
export async function practiceRound(
  subject: string,
  count: number,
  minutes: number,
  topics: readonly string[] = [],
): Promise<{ paper: Paper; mark: (answers: (number | null)[]) => Outcome }> {
  const chosen = pick((await loadBank([subject]))[subject] ?? [], count, { topics });
  const orders = chosen.map(() => mixedOrder());
  return {
    paper: {
      round: `practice-${Date.now()}`,
      left: minutes * 60,
      seconds: minutes * 60,
      questions: chosen.map((question, i) => show(question, orders[i]!)),
    },
    mark: (answers) => {
      const marked = chosen.map((question, i) => mark(question, orders[i]!, answers[i] ?? null));
      const correct = marked.filter(({ chosen, right }) => chosen === right).length;
      const wrong = marked.filter(({ chosen }) => chosen !== null).length - correct;
      return { points: correct * RIGHT, xp: 0, correct, wrong, marked };
    },
  };
}
