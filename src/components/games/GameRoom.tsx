import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { plural } from "@/components/admin/board";
import { AddTime } from "@/components/live/ExtraTime";
import { Confirm } from "@/components/live/Confirm";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Stars } from "@/components/study/Stars";
import { Loading } from "@/components/study/StudyPage";
import { TestReview } from "@/components/study/TestReview";
import { TestRunner } from "@/components/study/TestRunner";
import { useBank } from "@/components/study/use-bank";
import { friendly } from "@/lib/account/details";
import { useAccount } from "@/lib/account/use-account";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import {
  callGame,
  GAMES_KEY,
  isMissing,
  roomSession,
  sessionKey,
  sheetOf,
  useRoom,
  type Room,
} from "@/lib/study/group-games";
import { percent } from "@/lib/study/session";
import { finishTest, removeSession, setSession, useStudy } from "@/lib/study/store";

import { GameName } from "./GameName";
import { keepCode } from "./PlayWithOthers";
import { Leaderboard } from "./Leaderboard";

export function GameRoom({ code }: { code: string }) {
  const account = useAccount();
  const inside = account.status !== "loading" && account.status !== "signed-out";
  const who = "email" in account ? account.email : "";
  const query = useRoom(code, inside && account.status !== "unreachable", who);

  useEffect(() => {
    // Kept until they are in, so that joining the site first does not lose the invitation.
    if (account.status === "signed-out") keepCode(code);
  }, [account.status, code]);
  useEffect(() => {
    if (query.data?.me) keepCode(null);
  }, [query.data?.me]);

  if (account.status === "loading") return <Loading />;
  if (account.status === "signed-out")
    return (
      <div className="max-w-2xl">
        <h2 className="text-2xl font-bold">You have been invited to a game</h2>
        <p className="mt-2 text-lg">
          Log in as a student, or join free. Then open the Game room, and your game code will be
          waiting for you: <strong>{code}</strong>.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/join" className={buttonClass("cta")}>
            {site.joinLabel}
          </Link>
          <Link to="/login" className={buttonClass("outline")}>
            {site.loginLabel}
          </Link>
        </div>
      </div>
    );
  if (query.data) return <Inside room={query.data} />;
  if (query.isError || account.status === "unreachable") {
    const message = (query.error as Error | null)?.message ?? "";
    return (
      <div className="max-w-2xl">
        <p className="text-lg">
          {isMissing(query.error)
            ? "Games with others have not been switched on yet."
            : friendly({ message: message || "network" })}
        </p>
        <Link to="/game-room" className={buttonClass("cta", "mt-6")}>
          Go to the game room
        </Link>
      </div>
    );
  }
  return <Loading />;
}

function Inside({ room }: { room: Room }) {
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: GAMES_KEY });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
    } catch (problem) {
      setError(friendly(problem as Error));
    }
    setBusy(false);
  };
  const { me } = room;
  const addTime =
    room.over || !(room.mine || room.staff) ? null : (
      <AddTime
        choices={[1, 2, 5, 10]}
        note="Everyone who has not finished gets it, up to 60 minutes in all."
        onAdd={async (p_minutes) => {
          await callGame("add_time", { p_code: room.code, p_minutes });
          await refresh();
        }}
      />
    );
  if (me?.started && !me.done && !room.staff)
    return (
      <div className="grid gap-8">
        {addTime}
        <Play room={room} onDone={refresh} />
      </div>
    );

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    void act(() => callGame("join", { p_code: room.code, p_name: name }));
  };
  const remove = room.staff && (room.host_kind !== "student" || !room.mine);

  return (
    <div className="grid gap-12">
      <div className="max-w-2xl">
        <ul className="grid gap-1 text-lg">
          <li>
            {room.count} questions, {room.minutes} minutes
            {room.topics.length ? `, on ${room.topics.join(", ")}` : `, on all of ${room.subject}`}.
          </li>
          <li>
            Set up by {room.mine ? "you" : room.host}.{" "}
            {room.over ? "This game has ended." : `Open until ${wat(room.closes_at)}.`}
          </li>
        </ul>
        {me?.done ? <Won room={room} /> : null}
        {room.over ? null : me && !me.started ? (
          <div className="mt-6">
            <p className="text-lg">
              You are in, {me.name}. Once you start, the clock keeps running even if you leave the
              page, so that it is fair to everyone.
            </p>
            <button
              type="button"
              disabled={busy}
              className={buttonClass("cta", "mt-4 min-h-14 px-7 text-lg")}
              onClick={() => void act(() => callGame("start", { p_code: room.code }))}
            >
              Start playing
            </button>
          </div>
        ) : !me && !room.staff ? (
          <form className="mt-6 grid max-w-md gap-5" onSubmit={join}>
            <GameName />
            <button
              type="submit"
              disabled={busy}
              className={buttonClass("cta", "justify-self-start")}
            >
              Join the game
            </button>
          </form>
        ) : null}
        <FormError>{error}</FormError>
      </div>

      {addTime}
      {room.over || (!me && !room.staff) ? null : <Share room={room} />}

      <section aria-labelledby="board">
        <h2 id="board" className="text-3xl font-bold">
          {room.see ? "Leaderboard" : "Players"} ({room.players.length})
        </h2>
        <p className="mb-4 mt-1 text-muted-foreground">
          {room.see
            ? room.over
              ? "These are the final places."
              : "Places can change until the game ends."
            : "You will see everyone’s scores when you have played."}
        </p>
        <Leaderboard
          room={room}
          action={
            remove
              ? (player) => (
                  <Confirm
                    label="Remove"
                    title={`Remove ${player.name}?`}
                    text="Their score goes too. Use this if a name is unkind. They can join again with another name."
                    yes="Remove"
                    onYes={() =>
                      void act(() => callGame("remove", { p_code: room.code, p_name: player.name }))
                    }
                  />
                )
              : undefined
          }
        />
      </section>

      {me?.done ? <Review room={room} /> : null}

      <div className="flex flex-wrap items-start gap-3">
        {room.staff ? null : (
          <Link to="/game-room" className={buttonClass("outline")}>
            Back to the game room
          </Link>
        )}
        {room.mine && !room.over ? (
          <Confirm
            label="End the game now"
            title="End this game?"
            text="Nobody else can start it. The places stay as they are."
            yes="End it"
            onYes={() => void act(() => callGame("close", { p_code: room.code }))}
          />
        ) : null}
      </div>
      {room.staff ? null : <ReportConcern />}
    </div>
  );
}

function Won({ room }: { room: Room }) {
  const mine = room.players.find(({ me }) => me);
  if (!mine || mine.right === null) return null;
  const score = percent(mine.right, room.count);
  return (
    <p role="status" className="mt-6 flex flex-wrap items-center gap-3 text-xl font-semibold">
      <Stars score={score} className="size-9" />
      {mine.place === 1
        ? room.over
          ? "You won. Well played!"
          : "You are in first place so far!"
        : `You are in place ${mine.place} of ${room.players.length}.`}
    </p>
  );
}

function Share({ room }: { room: Room }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/game-room/with/${room.code}`;
  const text = `Play ${room.title} with me on ${site.name}. Code: ${room.code}. ${link}`;
  return (
    <section aria-labelledby="share" className="max-w-2xl rounded-2xl bg-tint p-6">
      <h2 id="share" className="text-2xl font-bold">
        Invite players
      </h2>
      <p className="mt-3">Game code</p>
      <p className="font-mono text-4xl font-bold tracking-widest">{room.code}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("cta")}
        >
          Share on WhatsApp
        </a>
        <button
          type="button"
          className={buttonClass("outline", "bg-background")}
          onClick={() =>
            void navigator.clipboard.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          <Copy className="size-5" aria-hidden="true" />
          {copied ? "Copied" : "Copy the link"}
        </button>
      </div>
      <p className="mt-4 text-muted-foreground">
        Share it only with people you know. They need a free student account.
      </p>
    </section>
  );
}

/** The questions. Answers go to the account as the student plays, and again if one did not arrive. */
function Play({ room, onDone }: { room: Room; onDone: () => Promise<unknown> }) {
  const study = useStudy();
  const key = sessionKey(room.code);
  const session = study?.sessions[key];
  const { bank, failed, retry } = useBank([room.subject]);
  const left = room.me?.left ?? 0;
  // Worked out once from the server's clock, so a wrong clock on the phone does not matter.
  const [endsAt, setEndsAt] = useState(() => Date.now() + left * 1000);
  const [added, setAdded] = useState(0);
  useEffect(() => {
    // Every look at the room is a few seconds out. Half a minute or more means that time was added.
    const more = Date.now() + left * 1000 - endsAt;
    if (more < 30_000) return;
    setEndsAt(endsAt + more);
    setAdded((old) => old + Math.round(more / 60_000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  useEffect(() => {
    if (study && !session) setSession(key, roomSession(room));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [study === null, session === undefined, key]);

  const sheet = session ? sheetOf(session) : null;
  const now = JSON.stringify(sheet);
  const saved = JSON.stringify(room.me?.answers);
  const finished = session?.finished ?? false;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!sheet || (now === saved && !finished)) return;
    const timer = window.setTimeout(
      () =>
        void callGame("save", { p_code: room.code, p_answers: sheet, p_done: finished })
          .then(() => (finished ? done.current() : undefined))
          // The next answer, or the next look at the room, sends it again.
          .catch(() => undefined),
      finished ? 0 : 400,
    );
    return () => window.clearTimeout(timer);
    // `room` changes at every look, which is what sends a lost answer again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, saved, finished, room]);

  if (failed)
    return (
      <div role="alert">
        <p className="text-lg">
          The questions did not load. Check your connection quickly: the clock is running.
        </p>
        <button type="button" className={buttonClass("cta", "mt-6")} onClick={retry}>
          Try again
        </button>
      </div>
    );
  if (!bank || !session) return <Loading>Loading questions</Loading>;
  if (session.finished)
    return (
      <p role="status" className="text-lg">
        Sending your answers. If this takes long, check your connection.
      </p>
    );
  return (
    <div className="grid gap-4">
      <p role="status" className="font-semibold empty:hidden">
        {added && !room.mine ? `${room.host} added ${plural(added, "minute")} for everyone.` : ""}
      </p>
      <TestRunner testKey={key} session={session} bank={bank} endsAt={endsAt} />
    </div>
  );
}

function Review({ room }: { room: Room }) {
  const study = useStudy();
  const key = sessionKey(room.code);
  const local = study?.sessions[key];
  const { bank } = useBank([room.subject]);
  // Time ran out while the page was closed: the answers that arrived still count here too.
  useEffect(() => {
    if (local && !local.finished && bank) finishTest(key, bank, new Date());
  }, [local, bank, key]);
  // Old games do not pile up on the phone.
  useEffect(() => () => removeSession(key), [key]);
  const made = useMemo(
    () => ({ ...roomSession(room), finished: true }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room.code],
  );
  if (!bank) return null;
  return (
    <TestReview
      session={local?.finished ? local : made}
      bank={bank}
      after={
        <Link to="/game-room" className={buttonClass("outline")}>
          Play another game
        </Link>
      }
    />
  );
}
