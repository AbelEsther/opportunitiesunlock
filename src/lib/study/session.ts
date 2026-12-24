import { READING_TOPIC } from "../jamb/reading-text";
import type { Bank } from "./subjects";
import type { Question } from "./types";

export type TestKind = "readiness" | "practice" | "quiz" | "mock" | "quick";

export type TestItem = {
  subject: string;
  id: string;
  /** Which stored option appears in places A, B, C and D. Stored option 0 is correct. */
  order: number[];
};

export type Session = {
  kind: TestKind;
  /** Set for a weekly quiz: which week of the plan it belongs to. */
  week: number | null;
  items: TestItem[];
  /** The place chosen for each question (0 to 3), or null if not answered yet. */
  answers: (number | null)[];
  /** Questions the student marked to check again. Tests saved before this was added have none. */
  flagged?: number[];
  current: number;
  secondsLeft: number;
  finished: boolean;
};

export type TopicScore = { subject: string; topic: string; right: number; total: number };

export type Result = {
  /** Made on this device, so that the same result is never saved to the account twice. */
  id?: string;
  kind: TestKind | "tutor";
  week: number | null;
  subjects: string[];
  date: string;
  right: number;
  total: number;
  topics: TopicScore[];
};

export type Seen = Record<string, number>;
type Entry = { subject: string; question: Question };

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/**
 * Takes questions from each topic in turn. Within a topic it prefers questions the student
 * has seen least, then kinds not used yet in this test. A question is never used twice.
 */
function choose(entries: readonly Entry[], count: number, seen: Seen, random: () => number) {
  const topics = new Map<string, Entry[]>();
  for (const entry of shuffle(entries, random)) {
    const key = `${entry.subject}|${entry.question.topic}`;
    topics.set(key, [...(topics.get(key) ?? []), entry]);
  }
  const usedKinds = new Map<string, number>();
  const chosen: Entry[] = [];
  const queues = shuffle([...topics.values()], random);
  while (chosen.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      if (queue.length === 0 || chosen.length >= count) continue;
      const cost = ({ question }: Entry) =>
        (seen[question.id] ?? 0) * 100 + (usedKinds.get(question.kind) ?? 0);
      const best = queue.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      queue.splice(queue.indexOf(best), 1);
      usedKinds.set(best.question.kind, (usedKinds.get(best.question.kind) ?? 0) + 1);
      chosen.push(best);
    }
  }
  // Questions on the same passage stay together, so the student reads it once.
  const passages = [...new Set(chosen.flatMap(({ question }) => question.passage ?? []))];
  const place = ({ question }: Entry) =>
    question.passage ? passages.indexOf(question.passage) : passages.length;
  return shuffle(chosen, random).sort((a, b) => place(a) - place(b));
}

export type Ask = { subject: string; count: number };

const entriesFor = (bank: Bank, subject: string): Entry[] =>
  (bank[subject] ?? []).map((question) => ({ subject, question }));

function newSession(
  kind: TestKind,
  week: number | null,
  entries: Entry[],
  minutes: number,
  random: () => number,
): Session {
  return {
    kind,
    week,
    items: entries.map(({ subject, question }) => ({
      subject,
      id: question.id,
      order: shuffle([0, 1, 2, 3], random),
    })),
    answers: entries.map(() => null),
    current: 0,
    secondsLeft: minutes * 60,
    finished: false,
  };
}

export function startTest(
  kind: "readiness" | "practice" | "mock",
  bank: Bank,
  asks: readonly Ask[],
  minutes: number,
  seen: Seen,
  random: () => number = Math.random,
) {
  const entries = asks.flatMap(({ subject, count }) =>
    choose(
      // Someone taking the readiness test may not have the book yet.
      entriesFor(bank, subject).filter(
        ({ question }) => kind !== "readiness" || question.topic !== READING_TOPIC,
      ),
      count,
      seen,
      random,
    ),
  );
  return newSession(kind, null, entries, minutes, random);
}

/** Only the JAMB reading text, as many questions as they like. */
export function startBookPractice(
  bank: Bank,
  subject: string,
  count: number,
  minutes: number,
  seen: Seen,
  random: () => number = Math.random,
) {
  const entries = entriesFor(bank, subject).filter(
    ({ question }) => question.topic === READING_TOPIC,
  );
  return newSession("practice", null, choose(entries, count, seen, random), minutes, random);
}
/** Practice on the book alone, which should not stand for the whole of Use of English. */
export const isBookOnly = ({ topics }: Pick<Result, "topics">) =>
  topics.length > 0 && topics.every(({ topic }) => topic === READING_TOPIC);

/** A short quiz on topics the student picks, apart from the study plan. */
export function startQuickQuiz(
  bank: Bank,
  subject: string,
  topics: readonly string[],
  count: number,
  minutes: number,
  seen: Seen,
  random: () => number = Math.random,
) {
  const entries = entriesFor(bank, subject).filter(({ question }) =>
    topics.includes(question.topic),
  );
  return newSession("quick", null, choose(entries, count, seen, random), minutes, random);
}

export function startQuiz(
  week: number,
  bank: Bank,
  topics: readonly { subject: string; topic: string }[],
  count: number,
  minutes: number,
  seen: Seen,
  random: () => number = Math.random,
) {
  const wanted = new Set(topics.map(({ subject, topic }) => `${subject}|${topic}`));
  const entries = Object.keys(bank)
    .flatMap((subject) => entriesFor(bank, subject))
    .filter(({ subject, question }) => wanted.has(`${subject}|${question.topic}`));
  return newSession("quiz", week, choose(entries, count, seen, random), minutes, random);
}

export const isCorrect = (item: TestItem, answer: number | null | undefined) =>
  answer !== null && answer !== undefined && item.order[answer] === 0;

export function markTest(session: Session, bank: Bank, date: string): Result {
  const topics = new Map<string, TopicScore>();
  let right = 0;
  session.items.forEach((item, index) => {
    const topic = (bank[item.subject] ?? []).find((question) => question.id === item.id)?.topic;
    if (!topic) return;
    const key = `${item.subject}|${topic}`;
    const score = topics.get(key) ?? { subject: item.subject, topic, right: 0, total: 0 };
    score.total += 1;
    if (isCorrect(item, session.answers[index])) {
      score.right += 1;
      right += 1;
    }
    topics.set(key, score);
  });
  return {
    kind: session.kind,
    week: session.week,
    subjects: [...new Set(session.items.map((item) => item.subject))],
    date,
    right,
    total: session.items.length,
    topics: [...topics.values()],
  };
}

export const percent = (right: number, total: number) =>
  total === 0 ? 0 : Math.round((right / total) * 100);

/** Below this, a topic is worth studying again. */
export const PASS_MARK = 60;

export const weakTopics = (result: Pick<Result, "topics">) =>
  result.topics
    .filter(({ right, total }) => percent(right, total) < PASS_MARK)
    .sort((a, b) => a.right / a.total - b.right / b.total);

export function subjectScores(result: Result) {
  return result.subjects.map((subject) => {
    const own = result.topics.filter((topic) => topic.subject === subject);
    const right = own.reduce((sum, topic) => sum + topic.right, 0);
    const total = own.reduce((sum, topic) => sum + topic.total, 0);
    return { subject, right, total, percent: percent(right, total) };
  });
}

/** The full exam: Use of English and three other subjects, 180 questions in two hours. */
export const MOCK_MINUTES = 120;

/** Where each subject starts and ends in a test that keeps its subjects together. */
export function subjectParts(items: readonly TestItem[]) {
  const parts: { subject: string; from: number; to: number }[] = [];
  items.forEach(({ subject }, index) => {
    const part = parts.at(-1);
    if (part?.subject === subject) part.to = index;
    else parts.push({ subject, from: index, to: index });
  });
  return parts;
}
