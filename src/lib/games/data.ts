import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { friendly } from "@/lib/account/details";
import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

import type { Asked, CompetitionStyle, Marked } from "./rules";
import words from "./words.json";

/** All from docs/database/game-room.sql. */
export type Player = { nickname: string; avatar: string; colour: string };
export type GameKind = "best" | "duel" | "mistake" | "teaser" | "competition";
export const gameNames: Record<GameKind, string> = {
  best: "Beat Your Best",
  duel: "JAMB Duel",
  mistake: "Spot the Mistake",
  teaser: "Daily Brain Teaser",
  competition: "Competitions",
};
export type Me = {
  can_rank: boolean;
  paused: GameKind[];
  profile: (Player & { rename_from: string }) | null;
  /** The last two are missing until docs/database/question-checks.sql is applied. */
  left: { best: number; duel: number; mistake?: number; teaser?: number };
  week_xp: number;
  all_xp: number;
  /** The best ranked Beat Your Best score in each subject. */
  best: Record<string, number>;
};
export type Board = {
  players: number;
  enough: boolean;
  week_from: string;
  rows: (Player & {
    place: number;
    score: number;
    me: boolean;
    near: boolean;
    real: string | null;
  })[];
};
type Side = Player & { points: number | null; correct: number | null };
export type Duel = {
  id: string;
  subject: string;
  ranked: boolean;
  open: boolean;
  count: number;
  expires_at: string | null;
  over: boolean;
  mine: boolean;
  /** The rest of this group is missing until docs/database/live-duels.sql is applied. */
  live?: boolean;
  in?: boolean;
  code?: string | null;
  state?: "waiting" | "ready" | "playing" | "paused" | "ended";
  pauses_left?: number;
  paused_until?: string | null;
  finished?: boolean;
  round: string | null;
  played: boolean;
  running: boolean;
  late: boolean;
  shown: boolean;
  me: (Side & { xp: number | null }) | null;
  them: Side | null;
};
export type DuelRow = {
  id: string;
  subject: string;
  ranked: boolean;
  created_at: string;
  expires_at: string | null;
  shown: boolean | null;
  running: boolean;
  against: string | null;
  won: -1 | 0 | 1 | null;
  ended?: boolean;
};
export type CompetitionRow = {
  id: string;
  title: string;
  subject: string;
  host_name: string;
  /** Missing until docs/database/live-duels.sql is applied. */
  style?: CompetitionStyle;
  opens_at: string;
  closes_at: string;
  count: number;
  minutes: number;
  over: boolean;
  mine: boolean;
  played: boolean;
  players: number;
};
export type Competition = Omit<CompetitionRow, "mine" | "players"> & {
  topics: string[];
  staff: boolean;
  see: boolean;
  round: string | null;
  finished: boolean;
  running: boolean | null;
  invited: number | null;
  players: (Player & {
    place: number | null;
    me: boolean;
    points: number | null;
    correct: number | null;
    real: string | null;
  })[];
};

export const PLAY = ["live", "play"];
const get = <T>(name: string, args?: Record<string, unknown>, every?: number) => ({
  queryKey: [...PLAY, name, args ?? {}],
  retry: (count: number, error: Error) => count < 1 && !isMissing(error),
  refetchInterval: every ?? (false as const),
  queryFn: () => call<T>(`play_${name}`, args),
});
export const useMe = (enabled: boolean) => useQuery({ ...get<Me>("me"), enabled });
export const useBoard = (p_board: string, p_week: boolean) =>
  useQuery(get<Board>("board", { p_board, p_week }, 60_000));
/** A live duel is asked about often, so that joining, starting and pausing show on both phones. */
export const useDuel = (p_id: string) =>
  useQuery({
    ...get<Duel>("duel", { p_id }),
    refetchInterval: ({ state: { data } }) =>
      data?.live && !data.shown && data.state !== "ended" ? 2500 : 20_000,
  });
export type DuelRooms = {
  rooms: {
    id: string;
    subject: string;
    ranked: boolean;
    started: boolean;
    mine: boolean;
    against: string | null;
  }[];
  invites: (Player & { id: string; subject: string; ranked: boolean })[];
};
export const useDuelRooms = (enabled: boolean) =>
  useQuery({
    queryKey: [...PLAY, "duel-rooms"],
    enabled,
    retry: false,
    refetchInterval: 15_000,
    queryFn: () => call<DuelRooms>("duel_rooms"),
  });
export const useDuels = (enabled: boolean) =>
  useQuery({ ...get<DuelRow[]>("my_duels", undefined, 60_000), enabled });
export const useCompetitions = (enabled: boolean) =>
  useQuery({ ...get<CompetitionRow[]>("competitions", undefined, 60_000), enabled });
export const useCompetition = (p_id: string) =>
  useQuery(get<Competition>("competition", { p_id }, 20_000));

/** From docs/database/question-checks.sql. An item never comes with its answer. */
export type Item = Asked & { id: string; subject: string; topic: string };
export type TeaserToday = {
  item: Item | null;
  /** This student's answer today. */
  mine: (Marked & { xp: number }) | null;
  streak: number;
  yesterday: { subject: string; prompt: string; answer: string; why: string } | null;
};
/** For visitors too. Null until we know who is asking. */
export const useTeaser = (who: string | null) =>
  useQuery({
    queryKey: [...PLAY, "teaser", who],
    enabled: who !== null,
    retry: (count, error) => count < 1 && !isMissing(error),
    // A new question comes at midnight, Nigerian time.
    refetchInterval: 10 * 60_000,
    queryFn: () => call<TeaserToday>("teaser_today"),
  });
export const useMistakeSubjects = (enabled = true) =>
  useQuery({
    queryKey: [...PLAY, "mistake-subjects"],
    enabled,
    retry: (count, error) => count < 1 && !isMissing(error),
    queryFn: () => call<string[]>("mistake_subjects"),
  });
/** Numbers that other students already have with these two words. */
export const useTakenNumbers = (p_first: string, p_second: string) =>
  useQuery({
    queryKey: [...PLAY, "taken", p_first, p_second],
    retry: false,
    queryFn: () => call<number[]>("play_taken_numbers", { p_first, p_second }),
  });

export type Reply<T> = { ok: true; value: T } | { ok: false; error: string };
/** Runs something on the server, says plainly if it did not work, and brings the page up to date. */
export function usePlay() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async <T>(work: () => Promise<Reply<T>>): Promise<{ value: T } | null> => {
    setBusy(true);
    setError("");
    try {
      const result = await work();
      if (!result.ok) {
        setError(friendly({ message: result.error }));
        return null;
      }
      void queries.invalidateQueries({ queryKey: PLAY });
      return { value: result.value };
    } catch {
      setError("We could not reach the site. Check your connection, then try again.");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}
/** For the calls that go straight to the database. */
export const tell = async <T>(name: string, args: Record<string, unknown>): Promise<Reply<T>> => {
  try {
    return { ok: true, value: await call<T>(name, args) };
  } catch (problem) {
    return { ok: false, error: (problem as Error).message };
  }
};

export { words };
export const faces: Record<string, string> = {
  lion: "🦁",
  eagle: "🦅",
  owl: "🦉",
  tiger: "🐯",
  dolphin: "🐬",
  turtle: "🐢",
  panda: "🐼",
  koala: "🐨",
  giraffe: "🦒",
  zebra: "🦓",
  rhino: "🦏",
  parrot: "🦜",
  rocket: "🚀",
  star: "🌟",
  drum: "🥁",
  phoenix: "🔥",
};
