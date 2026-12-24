import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { Avatar } from "@/components/games/play/Art";
import {
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import { showNumber } from "@/lib/account/number";
import { tell, usePlay, type GameKind, type Player } from "@/lib/games/data";
import { isMissing } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import { call } from "@/lib/study/sync";

import { Ask } from "./Ask";
import { plural } from "./board";
import { matches } from "./SearchBox";

type Row = Player & {
  id: string;
  hidden: boolean;
  created_at: string;
  real: string;
  member_number: number | null;
  group: string;
  last_at: string | null;
  rounds: number;
  xp: number;
  /** How many of their scores are almost too fast to be true. */
  odd: number;
};
type Score = {
  id: string;
  game: GameKind;
  subject: string;
  ranked: boolean;
  at: string;
  correct: number;
  wrong: number;
  count: number;
  points: number;
  xp: number;
  seconds: number | null;
  removed: boolean;
  odd: boolean;
};
const KEY = ["admin", "players"];
const games: Record<GameKind, string> = {
  best: "Beat Your Best",
  duel: "JAMB Duel",
  competition: "Competitions",
};
const nameOf = (row: Row) =>
  `${row.real}${row.member_number ? ` (${showNumber(row.member_number)})` : ""}`;

/** Who is behind each nickname, their scores, and a way to stop anything unfair. */
export function Players() {
  const queries = useQueryClient();
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<"all" | "odd" | "hidden">("all");
  const { run, busy, error } = usePlay();
  const query = useQuery({
    queryKey: KEY,
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<{ paused: GameKind[]; players: Row[] }>("admin_players"),
  });
  const all = query.data?.players ?? [];
  const chosen = all.find(({ id }) => id === open);
  const kept = all.filter((row) => only === "all" || (only === "odd" ? row.odd > 0 : row.hidden));
  const shown = kept.filter((row) => matches(search, [row.nickname, nameOf(row), row.group]));
  return (
    <section aria-labelledby="players">
      <h2 id="players" className="text-3xl font-bold">
        Game players
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        The real name behind each nickname, and every score. Changes are kept in the Activity log.
      </p>
      {query.isError ? (
        <p className="text-lg">
          {isMissing(query.error)
            ? "This will open soon."
            : "We could not load the players. Check your connection."}
        </p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <ul className="mb-5 flex flex-wrap gap-3" aria-label="Games">
            {(Object.keys(games) as GameKind[]).map((game) => {
              const paused = query.data.paused.includes(game);
              return (
                <li
                  key={game}
                  className="flex items-center gap-3 rounded-full border py-1 pl-4 pr-1 font-semibold"
                >
                  {games[game]}
                  {paused ? <Flag text="Paused" tone="alert" /> : null}
                  <button
                    type="button"
                    disabled={busy}
                    className={smallButton()}
                    onClick={() =>
                      void run(() =>
                        tell("admin_pause_game", { p_game: game, p_paused: !paused }),
                      ).then(() => queries.invalidateQueries({ queryKey: KEY }))
                    }
                  >
                    {paused ? "Open it" : "Pause"}
                    <span className="sr-only"> {games[game]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <FormError>{error}</FormError>
          <Mailbox
            label="Players"
            items={shown.map((row): MailItem => ({
              id: row.id,
              name: row.nickname,
              about: nameOf(row),
              preview: `${row.xp.toLocaleString("en-GB")} XP, ${plural(row.rounds, "game")}`,
              at: row.last_at ?? row.created_at,
              ...(row.hidden
                ? { flag: { text: "Hidden", tone: "plain" as const } }
                : row.odd
                  ? { flag: { text: "Check", tone: "alert" as const } }
                  : {}),
            }))}
            open={open}
            onOpen={setOpen}
            search={{ label: "Search nickname or name", value: search, onChange: setSearch }}
            empty="No players yet."
            placeholder="Choose a player to see their scores."
            filters={
              <select
                aria-label="Show"
                className="min-h-11 w-full rounded-full border bg-background px-4"
                value={only}
                onChange={(event) => setOnly(event.target.value as typeof only)}
              >
                <option value="all">All players ({all.length})</option>
                <option value="odd">Scores to check ({all.filter(({ odd }) => odd).length})</option>
                <option value="hidden">Hidden ({all.filter(({ hidden }) => hidden).length})</option>
              </select>
            }
          >
            {chosen ? (
              <PlayerPane key={chosen.id} row={chosen} onBack={() => setOpen(null)} />
            ) : null}
          </Mailbox>
        </>
      )}
    </section>
  );
}

function PlayerPane({ row, onBack }: { row: Row; onBack: () => void }) {
  const queries = useQueryClient();
  const { run, busy, error } = usePlay();
  const query = useQuery({
    queryKey: [...KEY, row.id],
    queryFn: () => call<Score[]>("admin_player_rounds", { p_student: row.id }),
  });
  const change = (name: string, args: Record<string, unknown>) =>
    void run(() => tell(name, args)).then(() => queries.invalidateQueries({ queryKey: KEY }));
  return (
    <>
      <PaneHead
        name={row.nickname}
        about={`${nameOf(row)} · ${row.group}`}
        onBack={onBack}
        actions={
          row.hidden ? (
            <button
              type="button"
              disabled={busy}
              className={smallButton("cta")}
              onClick={() => change("admin_hide_player", { p_student: row.id, p_hidden: false })}
            >
              Show on leaderboards
            </button>
          ) : (
            <Ask
              label="Hide from leaderboards"
              title={`Hide ${row.nickname}?`}
              busy={busy}
              onYes={() => change("admin_hide_player", { p_student: row.id, p_hidden: true })}
            >
              They can still play and see their own XP, but no other student sees them on a
              leaderboard. You can show them again.
            </Ask>
          )
        }
      />
      <PaneBody label="Player">
        <FormError>{error}</FormError>
        <p className="flex items-center gap-3 text-lg">
          <Avatar player={row} />
          <span>
            <strong>{row.xp.toLocaleString("en-GB")} XP</strong> from {plural(row.rounds, "game")}.
            Playing since {wat(row.created_at)}.
          </span>
        </p>
        {query.isError ? (
          <p>We could not load the scores.</p>
        ) : !query.data ? (
          <Loading />
        ) : (
          <ul className="divide-y rounded-2xl border bg-background">
            {query.data.map((score) => (
              <li key={score.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 basis-56">
                  <strong className="flex flex-wrap items-center gap-2">
                    {games[score.game]}, {score.subject}
                    {score.odd ? <Flag text="Very fast" tone="alert" /> : null}
                    {score.removed ? <Flag text="Removed" tone="plain" /> : null}
                    {score.ranked ? null : <Flag text="Practice" tone="plain" />}
                  </strong>
                  <span className="text-muted-foreground">
                    {score.seconds === null
                      ? "Not finished"
                      : `${score.points} points, ${score.xp} XP. ${score.correct} right, ${score.wrong} wrong, in ${score.seconds} seconds`}
                    . {wat(score.at)}
                  </span>
                </span>
                {score.ranked && score.seconds !== null ? (
                  score.removed ? (
                    <button
                      type="button"
                      disabled={busy}
                      className={smallButton()}
                      onClick={() =>
                        change("admin_remove_round", { p_round: score.id, p_removed: false })
                      }
                    >
                      Put back
                    </button>
                  ) : (
                    <Ask
                      label="Remove score"
                      title="Remove this score?"
                      busy={busy}
                      onYes={() =>
                        change("admin_remove_round", { p_round: score.id, p_removed: true })
                      }
                    >
                      It stops counting on every leaderboard and in their XP. You can put it back.
                    </Ask>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">
          “Very fast” means every answer was right, in under 2.5 seconds each. It is worth a look,
          but it does not prove anything.
        </p>
      </PaneBody>
    </>
  );
}
