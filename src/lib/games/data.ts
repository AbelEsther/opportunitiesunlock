import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { friendly } from "@/lib/account/details";
import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

import words from "./words.json";

/** All from docs/database/game-room.sql. */
export type Player = { nickname: string; avatar: string; colour: string };
export type GameKind = "best" | "duel" | "competition";
export type Me = {
  can_rank: boolean;
  paused: GameKind[];
  profile: (Player & { rename_from: string }) | null;
  left: { best: number; duel: number };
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
};
export type CompetitionRow = {
  id: string;
  title: string;
  subject: string;
  host_name: string;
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
export const useDuel = (p_id: string) => useQuery(get<Duel>("duel", { p_id }, 20_000));
export const useDuels = (enabled: boolean) =>
  useQuery({ ...get<DuelRow[]>("my_duels", undefined, 60_000), enabled });
export const useCompetitions = (enabled: boolean) =>
  useQuery({ ...get<CompetitionRow[]>("competitions", undefined, 60_000), enabled });
export const useCompetition = (p_id: string) =>
  useQuery(get<Competition>("competition", { p_id }, 20_000));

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
