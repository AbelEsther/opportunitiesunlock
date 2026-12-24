import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { loadBank } from "@/lib/study/subjects";
import type { Question } from "@/lib/study/types";

import {
  BEST_QUESTIONS,
  BEST_SECONDS,
  DUEL_MINUTES,
  DUEL_QUESTIONS,
  mark,
  mixedOrder,
  pick,
  show,
  type Outcome,
  type Paper,
} from "./rules";

/** The functions in docs/database/game-room.sql that only this server may call. */
type Failure = { message: string; code?: string };
type Rpc = {
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};
async function ask<T>(database: unknown, name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (database as Rpc).rpc(name, args);
  if (error) throw new Stop(error.code === "PGRST202" ? "GAMES_OFF" : error.message);
  return data as T;
}
const db = <T>(name: string, args: Record<string, unknown>) => ask<T>(supabaseAdmin, name, args);

/** A reason to show the student, not a fault. */
class Stop extends Error {}
export type Reply<T> = { ok: true; value: T } | { ok: false; error: string };
const known = /^[A-Z][A-Z_]{4,60}$/;
async function reply<T>(work: () => Promise<T>): Promise<Reply<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof Stop && known.test(error.message))
      return { ok: false, error: error.message };
    console.error("[games]", error instanceof Error ? error.message : "failed");
    return { ok: false, error: "GAME_FAILED" };
  }
}

type Round = {
  id: string;
  game: "best" | "duel" | "competition";
  subject: string;
  questions: string[];
  orders: number[][];
  answers: (number | null)[] | null;
  started_at: string;
  ends_at: string;
  finished_at: string | null;
  points: number;
  xp: number;
  correct: number;
  wrong: number;
  shown: boolean;
  left?: number;
};

const bankOf = async (subject: string) => (await loadBank([subject]))[subject] ?? [];
function find(bank: readonly Question[], ids: readonly string[]) {
  const byId = new Map(bank.map((question) => [question.id, question]));
  return ids.map((id) => {
    const question = byId.get(id);
    if (!question) throw new Stop("QUESTIONS_CHANGED");
    return question;
  });
}
const ordersFor = (count: number) => Array.from({ length: count }, () => mixedOrder());

async function paperOf(student: string, id: string): Promise<Paper> {
  const round = await db<Round>("play_round", { p_student: student, p_round: id });
  const questions = find(await bankOf(round.subject), round.questions);
  const ends = new Date(round.ends_at).getTime();
  return {
    round: round.id,
    left: Math.max(1, Math.floor((ends - Date.now()) / 1000)),
    seconds: Math.round((ends - new Date(round.started_at).getTime()) / 1000),
    questions: questions.map((question, index) => show(question, round.orders[index]!)),
  };
}
const running = (student: string, game: string, more: Record<string, unknown>) =>
  db<Round | null>("play_running", {
    p_student: student,
    p_game: game,
    p_subject: null,
    p_duel: null,
    p_competition: null,
    ...more,
  });
const recent = async (student: string) =>
  new Set(await db<string[]>("play_recent", { p_student: student }));

export const startBest = (student: string, subject: string) =>
  reply(async () => {
    const open = await running(student, "best", { p_subject: subject });
    if (open) return paperOf(student, open.id);
    const questions = pick(await bankOf(subject), BEST_QUESTIONS, {
      recent: await recent(student),
      short: true,
    });
    if (questions.length < 5) throw new Stop("TOO_FEW_QUESTIONS");
    const id = await db<string>("play_start_best", {
      p_student: student,
      p_subject: subject,
      p_questions: questions.map((question) => question.id),
      p_orders: ordersFor(questions.length),
    });
    return paperOf(student, id);
  });

/** Joins somebody who is waiting, or starts a duel that somebody else can join. */
export const startDuel = (
  student: string,
  { subject, ranked, friend }: { subject: string; ranked: boolean; friend: boolean },
) =>
  reply(async () => {
    const open = await running(student, "duel", { p_subject: subject });
    if (open) return { duel: (open as Round & { duel_id: string }).duel_id };
    if (!friend) {
      const waiting = await db<{ id: string; questions: string[] } | null>("play_find_duel", {
        p_student: student,
        p_subject: subject,
        p_ranked: ranked,
      });
      if (waiting) {
        try {
          await db("play_join_duel", {
            p_student: student,
            p_duel: waiting.id,
            p_orders: ordersFor(waiting.questions.length),
          });
          return { duel: waiting.id };
        } catch (error) {
          // Somebody else took it first, so this student starts a new one.
          if (!(error instanceof Stop && /^DUEL_/.test(error.message))) throw error;
        }
      }
    }
    const questions = pick(await bankOf(subject), DUEL_QUESTIONS, {
      recent: await recent(student),
    });
    if (questions.length < DUEL_QUESTIONS) throw new Stop("TOO_FEW_QUESTIONS");
    const duel = await db<string>("play_start_duel", {
      p_student: student,
      p_subject: subject,
      p_ranked: ranked,
      p_open: !friend,
      p_questions: questions.map((question) => question.id),
      p_orders: ordersFor(questions.length),
    });
    return { duel };
  });

/** Opens this student's part of a duel, and joins it first if they came from a friend's link. */
export const playDuel = (student: string, id: string) =>
  reply(async () => {
    const open = await running(student, "duel", { p_duel: id });
    if (open) return paperOf(student, open.id);
    const duel = await db<{ questions: string[] } | null>("play_duel_for", {
      p_student: student,
      p_duel: id,
    });
    if (!duel) throw new Stop("DUEL_NOT_FOUND");
    const round = await db<string>("play_join_duel", {
      p_student: student,
      p_duel: id,
      p_orders: ordersFor(duel.questions.length),
    });
    return paperOf(student, round);
  });

export const playCompetition = (student: string, id: string, count: number) =>
  reply(async () => {
    const open = await running(student, "competition", { p_competition: id });
    if (open) return paperOf(student, open.id);
    const round = await db<string>("play_start_competition", {
      p_student: student,
      p_competition: id,
      p_orders: ordersFor(count),
    });
    return paperOf(student, round);
  });

async function outcome(student: string, id: string): Promise<Outcome | null> {
  const round = await db<Round | null>("play_round", { p_student: student, p_round: id });
  if (!round) throw new Stop("ROUND_NOT_FOUND");
  // In a duel nothing is shown until both have played.
  if (!round.shown) return null;
  const questions = find(await bankOf(round.subject), round.questions);
  const answers = round.answers ?? [];
  const marked = questions.map((question, index) =>
    mark(question, round.orders[index]!, answers[index] ?? null),
  );
  return {
    points: round.points,
    xp: round.xp,
    correct: round.correct,
    wrong: round.wrong,
    // In the 60-second game nobody reaches every question, so the rest are kept for another day.
    marked: round.game === "best" ? marked.filter(({ chosen }) => chosen !== null) : marked,
  };
}
export const lookBack = (student: string, id: string) => reply(() => outcome(student, id));

/** Marks the answers here. The browser sends only which place was chosen. */
export const finishRound = (student: string, id: string, answers: (number | null)[]) =>
  reply(async () => {
    const round = await db<Round | null>("play_round", { p_student: student, p_round: id });
    if (!round) throw new Stop("ROUND_NOT_FOUND");
    if (!round.finished_at) {
      const given = round.questions.map((_, index) => answers[index] ?? null);
      find(await bankOf(round.subject), round.questions);
      await db("play_finish", {
        p_student: student,
        p_round: id,
        p_answers: given,
        // Option 0 of the bank is always the right one.
        p_right: given.map((place, index) =>
          place === null ? null : round.orders[index]![place] === 0,
        ),
      });
    }
    return outcome(student, id);
  });

/** The host's own login decides whether they may. The questions are picked here, so the host does not see them first. */
export const newCompetition = (
  supabase: SupabaseClient<Database>,
  form: { subject: string; topics: string[]; count: number } & Record<string, unknown>,
) =>
  reply(async () => {
    const questions = pick(await bankOf(form.subject), form.count, { topics: form.topics });
    if (questions.length < form.count) throw new Stop("TOO_FEW_QUESTIONS");
    const id = await ask<string>(supabase, "play_new_competition", { p: form });
    await db("play_fill_competition", {
      p_id: id,
      p_questions: questions.map((question) => question.id),
    });
    return id;
  });
