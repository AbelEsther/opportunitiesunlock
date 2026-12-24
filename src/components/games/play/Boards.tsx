import { useState } from "react";

import { SelectField } from "@/components/account/fields";
import { Loading } from "@/components/study/StudyPage";
import { useBoard, type Board, type Player } from "@/lib/games/data";
import { BOARD_FROM } from "@/lib/games/rules";
import { subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Avatar, place } from "./Art";

const kinds = [
  ["overall", "🌍 Overall"],
  ["subject", "📚 Subject"],
  ["game", "🎮 Game"],
] as const;
const games = [
  ["best", "Beat Your Best"],
  ["duel", "JAMB Duel"],
  ["mistake", "Spot the Mistake"],
  ["teaser", "Daily Brain Teaser"],
  ["competition", "Mentor competitions"],
] as const;

export function Boards({ first }: { first?: string | undefined }) {
  const [kind, setKind] = useState<(typeof kinds)[number][0]>("overall");
  const [subject, setSubject] = useState(first || subjects[0]!.name);
  const [game, setGame] = useState<string>("best");
  const [week, setWeek] = useState(true);
  const board = kind === "overall" ? "overall" : kind === "subject" ? subject : game;
  const query = useBoard(board, week);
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
      {kind === "overall" ? null : (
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
        <p className="text-lg">We could not load the leaderboard. Check your connection.</p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <Table
          key={`${board}-${week}`}
          board={query.data}
          unit={board === "best" ? "points" : "XP"}
        />
      )}
      <p className="max-w-2xl text-muted-foreground">
        Only ranked games count. Players with the same score share a place. This week’s leaderboard
        starts again every Monday at midnight, Nigerian time. All-time scores stay.
        {board === "best" ? " Beat Your Best shows each player’s highest score." : ""}
      </p>
    </div>
  );
}

function Table({ board, unit }: { board: Board; unit: string }) {
  if (!board.rows.length || (!board.enough && !board.rows.some(({ me }) => me)))
    return <Quiet players={board.players} />;
  return (
    <>
      <ol className="grid max-w-3xl gap-2">
        {board.rows.map((row, index) => (
          <li key={row.nickname}>
            {row.near && !board.rows[index - 1]?.near ? (
              <p aria-hidden="true" className="py-1 text-center text-2xl leading-none">
                ⋮
              </p>
            ) : null}
            <PlayerRow
              player={row}
              place={row.place}
              me={row.me}
              real={row.real}
              score={`${row.score.toLocaleString("en-GB")} ${unit}`}
              index={index}
            />
          </li>
        ))}
      </ol>
      {board.enough ? null : <Quiet players={board.players} />}
    </>
  );
}

/** Never filled with made-up players. */
const Quiet = ({ players }: { players: number }) => (
  <p className="max-w-2xl rounded-3xl bg-tint p-6 text-lg">
    🌱 This leaderboard opens when {BOARD_FROM} students have a score. So far: {players}. Play a
    ranked game to help open it.
  </p>
);

export function PlayerRow({
  player,
  place: at,
  me,
  real,
  score,
  index = 0,
}: {
  player: Player;
  place: number | null;
  me: boolean;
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
        {me ? " (you)" : ""}
        {real ? (
          <span className="block text-base font-normal text-muted-foreground">{real}</span>
        ) : null}
      </span>
      <strong className="shrink-0 text-right">{score}</strong>
    </div>
  );
}
