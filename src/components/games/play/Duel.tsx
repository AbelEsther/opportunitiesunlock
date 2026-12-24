import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { tell, useDuel, useDuels, useMe, usePlay, type Duel, type DuelRow } from "@/lib/games/data";
import { beginDuel, finish, openDuel, review } from "@/lib/games/play.functions";
import { DUEL_MINUTES, DUEL_QUESTIONS, type Outcome, type Paper } from "@/lib/games/rules";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import { findSubject, subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Avatar, Confetti, Stage } from "./Art";
import { Explained, rememberTopics } from "./Explained";
import { Mode, whyNot } from "./Mode";
import { Nickname } from "./Nickname";
import { Controls, EnterCode, Room, Rooms, Versus } from "./DuelRoom";
import { Round } from "./Round";

const stateOf = (row: DuelRow) =>
  row.ended
    ? "Ended early"
    : row.running
      ? "The clock is running"
      : !row.shown
        ? row.against
          ? `${row.against} is playing now`
          : "Waiting for someone to play"
        : row.won === 1
          ? `🏆 You beat ${row.against}`
          : row.won === 0
            ? `🤝 A draw with ${row.against}`
            : row.won === -1
              ? `${row.against} won`
              : "Nobody joined in time";

export function DuelLobby({ first }: { first: string }) {
  const navigate = useNavigate();
  const me = useMe(true);
  const [subject, setSubject] = useState(findSubject(first)?.name ?? subjects[0]!.name);
  const [friend, setFriend] = useState(false);
  const [naming, setNaming] = useState(false);
  const duels = useDuels(Boolean(me.data?.profile));
  const { run, busy, error } = usePlay();
  if (me.isPending) return <Loading />;
  if (naming) return <Nickname onDone={() => setNaming(false)} />;
  const start = async (ranked: boolean) => {
    if (!me.data?.profile) return setNaming(true);
    const got = await run(() => beginDuel({ data: { subject, ranked, friend } }));
    if (got) await navigate({ to: "/game-room/duel/$id", params: { id: got.value.duel } });
  };
  return (
    <div className="grid gap-8">
      <Stage faces={["⚔️", "🧠", "🏆", "🔥"]}>
        <h2 className="text-4xl font-extrabold">Same {DUEL_QUESTIONS} questions. Who wins?</h2>
        <ul className="mt-4 grid gap-1 text-lg">
          <li>⏱️ You have {DUEL_MINUTES} minutes. 10 points for each right answer.</li>
          <li>⚡ Up to 2 points more for each right answer if you finish fast.</li>
          <li>🙈 You both see the result once you have both played.</li>
          <li>
            👋 With a friend, you get a code to send. You play at the same time, and you start,
            pause or end it.
          </li>
        </ul>
      </Stage>
      {me.data?.can_rank ? (
        <>
          <Rooms />
          <EnterCode ready={Boolean(me.data.profile)} onNickname={() => setNaming(true)} />
        </>
      ) : null}
      <h2 className="-mb-4 text-3xl font-extrabold">Set up a duel</h2>
      <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
        <SelectField
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        >
          {subjects.map(({ name }) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        <SelectField
          label="Play against"
          value={friend ? "friend" : "any"}
          onChange={(event) => setFriend(event.target.value === "friend")}
        >
          <option value="any">Any student, each in your own time</option>
          <option value="friend">A friend, live with a code</option>
        </SelectField>
      </div>
      <FormError>{error}</FormError>
      <Mode
        me={me.data}
        game="duel"
        busy={busy}
        ranked={
          friend
            ? "Get a code for your friend, and play for XP."
            : "Earn XP and climb the leaderboards."
        }
        practise="A duel for fun. No XP, and not on the leaderboards."
        practiseText={friend ? "Get a practice code" : "Play for practice"}
        canPractise={me.data?.can_rank === true && !me.data.paused.includes("duel")}
        onRanked={() => void start(true)}
        onPractise={() => void start(false)}
      />
      {duels.data?.length ? (
        <section aria-labelledby="mine">
          <h2 id="mine" className="text-3xl font-extrabold">
            Your duels
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {duels.data.map((row) => (
              <li key={row.id}>
                <Link
                  to="/game-room/duel/$id"
                  params={{ id: row.id }}
                  className="flex h-full flex-wrap items-center justify-between gap-2 rounded-2xl border-2 bg-tint px-5 py-4 hover:border-foreground"
                >
                  <span className="min-w-0">
                    <strong className="block text-lg">{stateOf(row)}</strong>
                    {row.subject}
                    {row.ranked ? ", ranked" : ", practice"}. {wat(row.created_at)}
                  </span>
                  <span className="font-semibold text-primary">
                    {row.running ? "Carry on" : "Open"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function DuelRoom({ id }: { id: string }) {
  const query = useDuel(id);
  const me = useMe(true);
  const { run, busy, error } = usePlay();
  const [paper, setPaper] = useState<{ value: Paper; endsAt: number } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [late, setLate] = useState("");
  const duel = query.data;
  const running = duel?.running ?? false;
  const start = async () => {
    const got = await run(() => openDuel({ data: { id } }));
    if (got) setPaper({ value: got.value, endsAt: Date.now() + got.value.left * 1000 });
  };
  useEffect(() => {
    if (running && !paper) void start();
    // Once, when the page opens on a duel that is already running.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const round = duel?.shown ? duel.round : null;
  useEffect(() => {
    if (!round || outcome) return;
    review({ data: { id: round } }).then(
      (result) => {
        if (result.ok && result.value) setOutcome(result.value);
      },
      () => undefined,
    );
  }, [round, outcome]);

  // Paused or ended: the questions go away. The answers so far are kept for when it continues.
  const held = duel?.state === "paused" || duel?.state === "ended";
  useEffect(() => {
    if (held) setPaper(null);
  }, [held]);

  if (paper && duel && !held)
    return (
      <div className="grid gap-6">
        <Versus duel={duel} />
        <Round
          key={paper.value.round}
          id={paper.value.round}
          questions={paper.value.questions}
          seconds={paper.value.seconds}
          endsAt={paper.endsAt}
          onDone={async (answers) => {
            const result = await finish({ data: { id: paper.value.round, answers } });
            if (!result.ok && result.error === "GAME_FAILED") return false;
            // The other student paused or ended it as the last answer was on its way.
            const stopped = !result.ok && /^DUEL_(PAUSED|ENDED)$/.test(result.error);
            if (!result.ok && !stopped) setLate(friendly({ message: result.error }));
            if (result.ok && result.value) {
              setOutcome(result.value);
              rememberTopics(duel.subject, result.value);
            }
            await query.refetch();
            setPaper(null);
            window.scrollTo(0, 0);
            // Not sent yet, so the answers must stay on the device.
            return !stopped;
          }}
        />
        {duel.live && duel.mine ? <Controls duel={duel} /> : null}
      </div>
    );
  if (query.isError)
    return (
      <div className="max-w-2xl text-lg">
        <p>{friendly({ message: (query.error as Error).message })}</p>
        <Link to="/game-room/duel" className={buttonClass("cta", "mt-5")}>
          Start another duel
        </Link>
      </div>
    );
  if (!duel || me.isPending || running)
    return (
      <>
        <Loading />
        <FormError>{error}</FormError>
      </>
    );
  if (duel.live && !duel.shown && (duel.in || duel.state === "ended"))
    return (
      <div className="grid gap-8">
        <Room duel={duel} />
        <FormError>{late || error}</FormError>
        <ReportConcern />
      </div>
    );

  if (!duel.played) {
    if (duel.over) return <p className="text-lg">This duel has ended. Nobody joined in time.</p>;
    if (me.data && !me.data.profile && me.data.can_rank) return <Nickname />;
    const stop =
      me.data?.can_rank && !duel.ranked && !me.data.paused.includes("duel")
        ? null
        : whyNot(me.data, "duel");
    return (
      <Stage faces={["⚔️", "🧠", "🏆", "🔥"]}>
        <div className="flex flex-wrap items-center gap-4">
          {duel.them ? <Avatar player={duel.them} className="size-20 text-5xl" /> : null}
          <h2 className="min-w-0 flex-1 basis-60 text-4xl font-extrabold">
            {duel.them?.nickname ?? "A student"} challenges you!
          </h2>
        </div>
        <p className="mt-4 text-lg">
          {duel.count} {duel.subject} questions in {DUEL_MINUTES} minutes.{" "}
          {duel.ranked ? "This duel is ranked." : "This one is for practice."}
          {duel.live
            ? " You play at the same time, once they start it."
            : duel.expires_at
              ? ` Play before ${wat(duel.expires_at)}.`
              : ""}
        </p>
        {stop ? (
          <p className="mt-4 text-lg font-semibold">{stop}</p>
        ) : (
          <button
            type="button"
            disabled={busy}
            className={buttonClass("cta", "mt-6 min-h-14 px-8 text-lg")}
            onClick={() =>
              duel.live ? void run(() => tell("duel_join", { p_duel: id })) : void start()
            }
          >
            {busy ? "Opening…" : "Accept the duel"}
          </button>
        )}
        <FormError>{error}</FormError>
      </Stage>
    );
  }
  return (
    <div className="grid gap-10">
      {duel.state === "ended" ? (
        <Room duel={duel} />
      ) : duel.shown ? (
        <Finished duel={duel} />
      ) : (
        <Waiting duel={duel} />
      )}
      <FormError>{late || error}</FormError>
      {duel.shown && outcome ? <Explained marked={outcome.marked} /> : null}
      <div className="flex flex-wrap gap-3">
        <Link to="/game-room/duel" className={buttonClass("cta")}>
          Start another duel
        </Link>
        <Link to="/game-room/leaderboards" className={buttonClass("outline")}>
          See the leaderboards
        </Link>
      </div>
      <ReportConcern />
    </div>
  );
}

function Waiting({ duel }: { duel: Duel }) {
  const link = `${window.location.origin}/game-room/duel/${duel.id}`;
  const text = `Can you beat me at ${duel.subject}? Play my JAMB Duel on ${site.name}: ${link}`;
  const [copied, setCopied] = useState(false);
  if (duel.late)
    return (
      <Stage faces={["⏳"]}>
        <h2 className="text-3xl font-extrabold">Your time ran out</h2>
        <p className="mt-3 text-lg">Your answers did not reach us, so this duel does not count.</p>
      </Stage>
    );
  return (
    <Stage faces={["⏳", "⚔️", "🙈"]}>
      <h2 className="text-4xl font-extrabold">Your answers are in!</h2>
      <p className="mt-3 text-lg">
        {duel.them
          ? `${duel.them.nickname} is playing now. The result will appear here.`
          : `We show the result once your opponent has played${duel.expires_at ? `, or on ${wat(duel.expires_at)} if nobody does` : ""}. You will see it under the bell at the top.`}
      </p>
      {duel.them ? null : (
        <>
          <p className="mt-4 text-lg">
            {duel.open
              ? "Any student can join. You can also send the link to a friend."
              : "Only someone with your link can join, so send it now."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("cta")}
            >
              Send on WhatsApp
            </a>
            <button
              type="button"
              className={buttonClass("light")}
              onClick={() =>
                void navigator.clipboard.writeText(link).then(
                  () => setCopied(true),
                  () => setCopied(false),
                )
              }
            >
              {copied ? "Copied" : "Copy the link"}
            </button>
          </div>
        </>
      )}
    </Stage>
  );
}

function Finished({ duel }: { duel: Duel }) {
  const mine = duel.me?.points ?? 0;
  const theirs = duel.them?.points ?? null;
  const won = duel.them !== null && mine > (theirs ?? 0);
  const draw = duel.them !== null && mine === (theirs ?? 0);
  return (
    <Stage faces={won ? ["🏆", "🎉", "🔥", "⭐"] : ["⚔️", "🧠"]}>
      {won ? <Confetti /> : null}
      <h2 className="game-pop text-center text-5xl font-extrabold">
        {duel.them === null
          ? "Nobody joined in time"
          : won
            ? "You won!"
            : draw
              ? "It is a draw!"
              : "Good fight!"}
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-4 text-center">
        {[duel.me, duel.them].map((side, index) =>
          side ? (
            <div
              key={index}
              className={cn(
                "grid justify-items-center gap-2 rounded-2xl p-3",
                (index ? !won && !draw : won) && "bg-white/15",
              )}
            >
              <Avatar player={side} className="size-20 text-5xl" />
              <strong className="break-words text-lg">{index ? side.nickname : "You"}</strong>
              <span className="font-display text-4xl font-extrabold">{side.points ?? 0}</span>
              <span>
                {side.correct ?? 0} of {duel.count} right
              </span>
            </div>
          ) : null,
        )}
      </div>
      <p className="mt-6 text-center text-lg">
        {duel.ranked ? `${duel.me?.xp ?? 0} XP added.` : "This was for practice, so no XP."}
      </p>
    </Stage>
  );
}
