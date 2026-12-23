import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import { startQuickQuiz, type Session } from "./session";
import type { Bank } from "./subjects";

type Failure = { message: string; code?: string };
/** These functions are in docs/database/games-with-others.sql, not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};
export async function callGame<T = void>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await database.rpc(`game_${name}`, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}
export const isMissing = (error: unknown) => (error as Failure | null)?.code === "PGRST202";

export type Player = {
  name: string;
  /** For a mentor or administrator: the name the student likes to be called. */
  real: string | null;
  me: boolean;
  started: boolean;
  done: boolean;
  answered: number;
  /** Null until the person looking has played. */
  right: number | null;
  seconds: number | null;
  place: number | null;
};
export type Room = {
  code: string;
  title: string;
  subject: string;
  topics: string[];
  count: number;
  minutes: number;
  closes_at: string;
  over: boolean;
  host: string;
  host_kind: "student" | "mentor" | "admin";
  mine: boolean;
  staff: boolean;
  see: boolean;
  questions: string[] | null;
  me: {
    name: string;
    started: boolean;
    done: boolean;
    left: number;
    answers: (number | null)[];
  } | null;
  players: Player[];
};
export type RoomRow = {
  code: string;
  title: string;
  subject: string;
  host: string;
  closes_at: string;
  created_at: string;
  over: boolean;
  mine: boolean;
  joined: boolean;
  started: boolean;
  done: boolean;
  players: number;
};

export const GAMES_KEY = ["live", "group-games"];
export const useRoom = (code: string, enabled: boolean, who: string) =>
  useQuery({
    queryKey: [...GAMES_KEY, "room", who, code],
    enabled,
    retry: (count, error) => count < 1 && (error as Failure).code === undefined,
    // Often enough to feel live, and it stops when the page is hidden.
    refetchInterval: (query) => (query.state.data?.over ? false : 5000),
    queryFn: () => callGame<Room>("room", { p_code: code }),
  });
export const useRooms = (enabled: boolean, who: string) =>
  useQuery({
    queryKey: [...GAMES_KEY, "list", who],
    enabled,
    retry: (count, error) => count < 1 && !isMissing(error),
    refetchInterval: 60_000,
    queryFn: () => callGame<RoomRow[]>("list"),
  });

/** 45 seconds for each question, as in the games a student plays alone. */
export const minutesFor = (questions: number) => Math.max(2, Math.ceil(questions * 0.75));

/** Picks the questions that everyone in a game will answer. */
export const pickQuestions = (
  bank: Bank,
  subject: string,
  topics: readonly string[],
  count: number,
) => startQuickQuiz(bank, subject, topics, count, 1, {}).items.map(({ id }) => id);

export const sessionKey = (code: string) => `game:${code}`;
export const isGameKey = (key: string) => key.startsWith("game:");

/** Everyone gets the same questions, in the same order. The options are mixed for each student. */
export function roomSession(room: Room, random: () => number = Math.random): Session {
  const items = (room.questions ?? []).map((id) => ({
    subject: room.subject,
    id,
    order: [0, 1, 2, 3]
      .map((option) => ({ option, at: random() }))
      .sort((a, b) => a.at - b.at)
      .map(({ option }) => option),
  }));
  return {
    kind: "quick",
    week: null,
    items,
    // Kept if the student opens the game on another phone half way through.
    answers: items.map(({ order }, index) => {
      const saved = room.me?.answers[index] ?? null;
      return saved === null ? null : order.indexOf(saved);
    }),
    current: 0,
    secondsLeft: room.me?.left ?? room.minutes * 60,
    finished: false,
  };
}

/** The answers as they are numbered in the bank, which is how the database marks them. */
export const sheetOf = ({ items, answers }: Session) =>
  items.map(({ order }, index) => {
    const place = answers[index];
    return place === null || place === undefined ? null : (order[place] ?? null);
  });

/** "ABC123" from a code, or from a whole link that someone pasted. */
export const readCode = (text: string) =>
  (text.split(/\/with\//).at(-1) ?? "")
    .replace(/[?#].*$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
