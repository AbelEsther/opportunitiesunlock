import { useState } from "react";

import { SelectField } from "@/components/account/fields";
import { Loading } from "@/components/study/StudyPage";
import { useBoard, useTeamBoard, type Player } from "@/lib/games/data";
import { BOARD_FROM, TEAMS_FROM } from "@/lib/games/rules";
import { isMissing } from "@/lib/live/api";
import { subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Avatar, place } from "./Art";

const kinds = [
  ["overall", "🌍 Overall"],
  ["subject", "📚 Subject"],
  ["game", "🎮 Game"],
  ["team", "🚩 Teams"],
] as const;
const games = [
  ["best", "Beat Your Best"],
  ["duel", "JAMB Duel"],
  ["mistake", "Spot the Mistake"],
  ["teaser", "Daily Brain Teaser"],
  ["campus", "Unlock the Campus"],
  ["quest", "Team Quest"],
  ["competition", "Mentor competitions"],
] as const;

export function Boards({ first, team = false }: { first?: string | undefined; team?: boolean }) {
  const [kind, setKind] = useState<(typeof kinds)[number][0]>(team ? "team" : "overall");
  const [subject, setSubject] = useState(first || subjects[0]!.name);
  const [game, setGame] = useState<string>("best");
  const [week, setWeek] = useState(true);
  const board = kind === "overall" ? "overall" : kind === "subject" ? subject : game;
  const teams = kind === "team";
  const players = useBoard(board, week, !teams);
  const ranked = useTeamBoard(week, teams);
  const query = teams ? ranked : players;
  const tab = (on: boolean) =>
    cn(
      "min-h-11 rounded-full px-4 font-semibold",
      on ? "bg-foreground text-background" : "bg-tint hover:bg-tint-strong",
    );
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Leaderboard">
          {kinds.map(([name, label]) => (
            <button
              key={name}
              type="button"
              aria-pressed={kind === name}
              className={tab(kind === name)}
              onClick={() => setKind(name)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Time">
          {([true, false] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={week === value}
              className={tab(week === value)}
              onClick={() => setWeek(value)}
            >
              {value ? "This week" : "All time"}
            </button>
          ))}
        </div>
      </div>
      {kind === "overall" || teams ? null : (
        <div className="max-w-sm">
          <SelectField
            label={kind === "subject" ? "Subject" : "Game"}
            value={kind === "subject" ? subject : game}
            onChange={(event) =>
              kind === "subject" ? setSubject(event.target.value) : setGame(event.target.value)
            }
          >
            {kind === "subject"
              ? subjects.map(({ name }) => <option key={name}>{name}</option>)
              : games.map(([name, label]) => (
                  <option key={name} value={name}>
                    {label}
                  </option>
                ))}
          </SelectField>
        </div>
      )}
      {query.isError ? (
        <p className="text-lg">
          {isMissing(query.error)
            ? "The team leaderboard will open soon."
            : "We could not load the leaderboard. Check your connection."}
        </p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <Table
          key={`${kind}-${board}-${week}`}
          rows={query.data.rows}
          enough={query.data.enough}
          unit={!teams && board === "best" ? "points" : "XP"}
          quiet={
            teams
              ? `This leaderboard opens when ${TEAMS_FROM} teams have a score. So far: ${ranked.data?.teams ?? 0}. Play a Team Quest round to help open it.`
              : `This leaderboard opens when ${BOARD_FROM} students have a score. So far: ${players.data?.players ?? 0}. Play a ranked game to help open it.`
          }
        />
      )}
      <p className="max-w-2xl text-muted-foreground">
        Only ranked games count. {teams ? "Teams" : "Players"} with the same score share a place.
        This week’s leaderboard starts again every Monday at midnight, Nigerian time. All-time
        scores stay.
        {teams
          ? " A team’s score is the XP its members earned in Team Quest, and a team needs at least 2 students."
          : ""}
        {!teams && board === "best" ? " Beat Your Best shows each player’s highest score." : ""}
      </p>
    </div>
  );
}

type Row = Player & {
  place: number;
  score: number;
  me: boolean;
  near: boolean;
  real?: string | null;
  members?: number;
};
/** Never filled with made-up players: `quiet` says how many more are needed. */
function Table({
  rows,
  enough,
  unit,
  quiet,
}: {
  rows: Row[];
  enough: boolean;
  unit: string;
  quiet: string;
}) {
  const note = <p className="max-w-2xl rounded-3xl bg-tint p-6 text-lg">🌱 {quiet}</p>;
  if (!rows.length || (!enough && !rows.some(({ me }) => me))) return note;
  return (
    <>
      <ol className="grid max-w-3xl gap-2">
        {rows.map((row, index) => (
          <li key={row.nickname}>
            {row.near && !rows[index - 1]?.near ? (
              <p aria-hidden="true" className="py-1 text-center text-2xl leading-none">
                ⋮
              </p>
            ) : null}
            <PlayerRow
              player={row}
              place={row.place}
              me={row.me}
              you={row.members ? "your team" : "you"}
              real={row.members ? `${row.members} students` : (row.real ?? null)}
              score={`${row.score.toLocaleString("en-GB")} ${unit}`}
              index={index}
            />
          </li>
        ))}
      </ol>
      {enough ? null : note}
    </>
  );
}

export function PlayerRow({
  player,
  place: at,
  me,
  you = "you",
  real,
  score,
  index = 0,
}: {
  player: Player;
  place: number | null;
  me: boolean;
  you?: string;
  real?: string | null;
  score: string;
  index?: number;
}) {
  return (
    <div
      style={{ "--i": Math.min(index, 12) } as React.CSSProperties}
      className={cn(
        "game-pop flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 sm:gap-4 sm:px-5",
        me ? "border-cta bg-cta/15" : at !== null && at <= 3 ? "border-tint-strong bg-tint" : "",
      )}
    >
      <span className="w-10 shrink-0 text-center font-display text-2xl font-extrabold">
        <span className="sr-only">{at ? `Place ${at}` : "Not placed"}</span>
        <span aria-hidden="true">{at ? place(at) : ""}</span>
      </span>
      <Avatar player={player} />
      <span className="min-w-0 flex-1 break-words text-lg font-semibold leading-tight">
        {player.nickname}
        {me ? ` (${you})` : ""}
        {real ? (
          <span className="block text-base font-normal text-muted-foreground">{real}</span>
        ) : null}
      </span>
      <strong className="shrink-0 text-right">{score}</strong>
    </div>
  );
}
