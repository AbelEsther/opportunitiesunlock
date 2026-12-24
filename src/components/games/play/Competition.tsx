import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Field, FormError } from "@/components/account/fields";
import { Confirm } from "@/components/live/Confirm";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import {
  tell,
  useCompetition,
  useMe,
  usePlay,
  type Competition as Data,
  type CompetitionRow,
} from "@/lib/games/data";
import { finish, openCompetition, review } from "@/lib/games/play.functions";
import type { Outcome, Paper } from "@/lib/games/rules";
import { fromBox, toBox, wat } from "@/lib/live/time";

import { Confetti, Stage } from "./Art";
import { PlayerRow } from "./Boards";
import { Explained, rememberTopics } from "./Explained";
import { whyNot } from "./Mode";
import { Nickname } from "./Nickname";
import { Round } from "./Round";

export function CompetitionList({ rows }: { rows: CompetitionRow[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {rows.map((row) => {
        const later = new Date(row.opens_at).getTime() > Date.now();
        return (
          <li key={row.id}>
            <Link
              to="/game-room/competition/$id"
              params={{ id: row.id }}
              className="game-lift flex h-full items-center justify-between gap-3 rounded-2xl border-2 bg-tint px-5 py-4"
            >
              <span className="min-w-0 break-words">
                <strong className="block text-lg">🏅 {row.title}</strong>
                {row.subject}, by {row.mine ? "you" : row.host_name}.{" "}
                {row.over
                  ? "Ended"
                  : later
                    ? `Opens ${wat(row.opens_at)}`
                    : `Open until ${wat(row.closes_at)}`}
                .
              </span>
              <span className="shrink-0 font-semibold text-primary">
                {row.over || row.played || row.mine || later ? "Open" : "Play"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CompetitionRoom({ id }: { id: string }) {
  const query = useCompetition(id);
  const me = useMe(true);
  const { run, busy, error } = usePlay();
  const [paper, setPaper] = useState<{ value: Paper; endsAt: number } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [late, setLate] = useState("");
  const item = query.data;
  const round = item?.finished ? item.round : null;
  useEffect(() => {
    if (!round || outcome) return;
    review({ data: { id: round } }).then(
      (result) => {
        if (result.ok && result.value) setOutcome(result.value);
      },
      () => undefined,
    );
  }, [round, outcome]);

  if (query.isError)
    return <p className="text-lg">{friendly({ message: (query.error as Error).message })}</p>;
  if (!item || me.isPending) return <Loading />;
  const start = async () => {
    const got = await run(() => openCompetition({ data: { id, count: item.count } }));
    if (got) setPaper({ value: got.value, endsAt: Date.now() + got.value.left * 1000 });
  };
  if (paper)
    return (
      <Round
        key={paper.value.round}
        id={paper.value.round}
        questions={paper.value.questions}
        seconds={paper.value.seconds}
        endsAt={paper.endsAt}
        quick={item.style === "best"}
        lines={item.style === "mistake"}
        onDone={async (answers) => {
          const result = await finish({ data: { id: paper.value.round, answers } });
          if (!result.ok && result.error === "GAME_FAILED") return false;
          if (!result.ok) setLate(friendly({ message: result.error }));
          else if (result.value) {
            setOutcome(result.value);
            rememberTopics(item.subject, result.value);
          }
          await query.refetch();
          setPaper(null);
          window.scrollTo(0, 0);
          return true;
        }}
      />
    );
  const mine = item.players.find((player) => player.me);
  const later = new Date(item.opens_at).getTime() > Date.now();
  const canPlay = !item.staff && !item.over && !later && (!item.played || item.running);
  const stop = whyNot(me.data, "competition");
  if (canPlay && !stop && me.data && !me.data.profile) return <Nickname />;
  return (
    <div className="grid gap-10">
      <Stage faces={["🏅", "🏆", "📣", "⭐"]}>
        {outcome && mine?.place === 1 ? <Confetti /> : null}
        <p className="text-lg">
          {item.subject}
          {item.topics.length ? `: ${item.topics.join(", ")}` : ""}
        </p>
        <h2 className="mt-1 break-words text-4xl font-extrabold">{item.title}</h2>
        <p className="mt-3 text-lg">
          {item.style === "best"
            ? "As many as you can in 60 seconds."
            : item.style === "mistake"
              ? `Find the wrong line in ${item.count} problems, in ${item.minutes} minutes.`
              : `${item.count} questions in ${item.minutes} minutes.`}{" "}
          Set up by {item.staff ? "you or your team" : item.host_name}.{" "}
          {item.over
            ? "This competition has ended."
            : later
              ? `It opens ${wat(item.opens_at)}.`
              : `Play before ${wat(item.closes_at)}.`}
        </p>
        {mine?.points !== null && mine?.points !== undefined ? (
          <p className="game-pop mt-5 text-3xl font-extrabold" role="status">
            {mine.points} points{mine.place ? `, place ${mine.place}` : ""}
            {item.over ? "" : " so far"}
          </p>
        ) : null}
        {outcome ? <p className="mt-1 text-lg">{outcome.xp} XP added.</p> : null}
        {canPlay ? (
          stop ? (
            <p className="mt-5 text-lg font-semibold">{stop}</p>
          ) : (
            <>
              <p className="mt-4">
                You get one try. 10 points for each right answer
                {item.style === "best"
                  ? ", and 4 off for a wrong one, so do not guess."
                  : ", and up to 2 more if you finish fast."}{" "}
                Your first three competitions in a day give XP.
              </p>
              <button
                type="button"
                disabled={busy}
                className={buttonClass("cta", "mt-5 min-h-14 px-8 text-lg")}
                onClick={() => void start()}
              >
                {busy ? "Opening…" : item.running ? "Carry on" : "Start playing"}
              </button>
            </>
          )
        ) : null}
        <FormError>{error}</FormError>
      </Stage>
      <FormError>{late}</FormError>
      {item.staff ? <Manage item={item} /> : null}
      <section aria-labelledby="board">
        <h2 id="board" className="text-3xl font-extrabold">
          {item.see ? "Leaderboard" : "Players"} ({item.players.length}
          {item.invited === null ? "" : ` of ${item.invited} invited`})
        </h2>
        {item.see ? null : (
          <p className="mt-1 text-muted-foreground">
            You will see the scores when you have played.
          </p>
        )}
        {item.staff ? (
          <p className="mt-1 text-muted-foreground">Students see only the nicknames.</p>
        ) : null}
        {item.players.length ? (
          <ol className="mt-4 grid max-w-3xl gap-2">
            {item.players.map((player, index) => (
              <li key={player.nickname}>
                <PlayerRow
                  player={player}
                  place={player.place}
                  me={player.me}
                  real={player.real}
                  score={
                    player.points === null
                      ? "Played"
                      : `${player.points} points, ${player.correct} right`
                  }
                  index={index}
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-lg">Nobody has played yet.</p>
        )}
      </section>
      {outcome ? <Explained marked={outcome.marked} lines={item.style === "mistake"} /> : null}
      {item.staff ? null : <ReportConcern />}
    </div>
  );
}

function Manage({ item }: { item: Data }) {
  const { run, busy, error } = usePlay();
  const [closes, setCloses] = useState(() => toBox(item.closes_at));
  if (item.over) return null;
  const save = (p_closes: string) =>
    void run(() => tell("play_close_competition", { p_id: item.id, p_closes }));
  return (
    <section aria-label="Manage" className="grid max-w-2xl gap-4 rounded-3xl bg-tint p-5">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          save(fromBox(closes));
        }}
      >
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label="Students can play until"
            hint="Nigerian time (WAT)"
            type="datetime-local"
            required
            value={closes}
            onChange={(event) => setCloses(event.target.value)}
          />
        </div>
        <button type="submit" disabled={busy} className={buttonClass("cta")}>
          Save the time
        </button>
      </form>
      <div>
        <Confirm
          label="End it now"
          title="End this competition?"
          text="Nobody else can start. The places stay as they are."
          yes="End it"
          onYes={() => save(new Date().toISOString())}
        />
      </div>
      <FormError>{error}</FormError>
    </section>
  );
}
