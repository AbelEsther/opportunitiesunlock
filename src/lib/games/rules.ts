import type { Question } from "@/lib/study/types";

/** The same numbers are in docs/database/game-room.sql, which has the last word. */
export const RIGHT = 10;
export const FAST = 2;
export const WRONG_IN_BEST = 4;
export const BEST_SECONDS = 60;
export const BEST_QUESTIONS = 20;
export const DUEL_QUESTIONS = 10;
export const DUEL_MINUTES = 8;
export const MISTAKE_QUESTIONS = 5;
export const MISTAKE_MINUTES = 5;
/** How a mentor competition is played. */
export const styles = ["quiz", "best", "mistake"] as const;
export type CompetitionStyle = (typeof styles)[number];
export const ATTEMPTS = 3;
/** Team Quest. Each member can play three rounds a week, and the team shares one goal. */
export const QUEST_QUESTIONS = 10;
export const QUEST_MINUTES = 8;
export const QUEST_EACH = 20;
export const TEAM_SIZE = 5;
export const TEAMS_FROM = 3;
export const BOARD_FROM = 5;

export const bestPoints = (right: number, wrong: number) =>
  Math.max(0, right * RIGHT - wrong * WRONG_IN_BEST);

function mix<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}
export const mixedOrder = (random: () => number = Math.random) => mix([0, 1, 2, 3], random);

/**
 * Takes questions from every topic in turn. Ones the student met lately come last, and ones with an
 * explanation come first, because a game explains every mistake.
 */
export function pick(
  bank: readonly Question[],
  count: number,
  {
    topics = [],
    recent = new Set(),
    short = false,
    random = Math.random,
  }: {
    topics?: readonly string[];
    recent?: ReadonlySet<string>;
    /** For the 60-second game, where nobody has time for a long question. */
    short?: boolean;
    random?: () => number;
  } = {},
): Question[] {
  const fits = bank.filter(
    ({ passage, prompt, options, topic }) =>
      !passage &&
      new Set(options).size === 4 &&
      (!topics.length || topics.includes(topic)) &&
      prompt.length <= (short ? 140 : 500) &&
      options.every((option) => option.length <= (short ? 60 : 200)),
  );
  const cost = ({ id, why }: Question) => (recent.has(id) ? 2 : 0) + (why ? 0 : 1);
  const queues = new Map<string, Question[]>();
  for (const question of mix(fits, random).sort((a, b) => cost(a) - cost(b)))
    queues.set(question.topic, [...(queues.get(question.topic) ?? []), question]);
  const chosen: Question[] = [];
  const kinds = new Set<string>();
  const lists = mix([...queues.values()], random);
  while (chosen.length < count && lists.some((list) => list.length)) {
    for (const list of lists) {
      if (chosen.length >= count) break;
      // Questions of one kind differ only in their numbers, so one of each while there are others.
      const at = list.findIndex(({ kind }) => !kinds.has(kind));
      const [question] = list.splice(Math.max(0, at), 1);
      if (!question) continue;
      kinds.add(question.kind);
      chosen.push(question);
    }
  }
  return mix(chosen, random);
}

/** What the browser gets: never which option is right. */
export type Asked = { prompt: string; options: string[] };
export type Paper = { round: string; left: number; seconds: number; questions: Asked[] };
export type Marked = {
  prompt: string;
  topic: string;
  options: string[];
  right: number;
  chosen: number | null;
  why: string | null;
};
export type Outcome = {
  points: number;
  xp: number;
  correct: number;
  wrong: number;
  marked: Marked[];
};

export const show = (question: Question, order: readonly number[]): Asked => ({
  prompt: question.prompt,
  options: order.map((option) => question.options[option] ?? ""),
});
export const mark = (
  question: Question,
  order: readonly number[],
  chosen: number | null,
): Marked => ({
  prompt: question.prompt,
  topic: question.topic,
  options: show(question, order).options,
  right: order.indexOf(0),
  chosen,
  why: question.why ?? null,
});
