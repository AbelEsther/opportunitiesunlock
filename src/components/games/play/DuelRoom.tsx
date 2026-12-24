import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { tell, useDuelRooms, usePlay, type Duel } from "@/lib/games/data";
import { DUEL_MINUTES } from "@/lib/games/rules";
import { watClock } from "@/lib/live/time";
import { site } from "@/lib/site";

import { Avatar, Stage } from "./Art";

/** Who is playing whom. Other students are only ever a nickname and a picture. */
export function Versus({ duel, big = false }: { duel: Duel; big?: boolean }) {
  const { me, them } = duel;
  if (!me) return null;
  const size = big ? "size-20 text-5xl" : "size-11 text-2xl";
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-2xl bg-tint px-4 py-3 text-foreground"
      aria-label="Players"
      role="group"
    >
      <span className="flex min-w-0 items-center gap-3">
        <Avatar player={me} className={size} />
        <span className="min-w-0">
          <strong className="block break-words text-lg">You</strong>
          {me.nickname}
        </span>
      </span>
      <span className="font-display text-2xl font-extrabold">vs</span>
      {them ? (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar player={them} className={size} />
          <strong className="min-w-0 break-words text-lg">{them.nickname}</strong>
        </span>
      ) : (
        <span className="text-lg text-muted-foreground">
          {duel.live ? "Waiting for your friend" : "Someone will join soon"}
        </span>
      )}
    </div>
  );
}

/** For the student who set the duel up, while it is running or paused. */
export function Controls({ duel }: { duel: Duel }) {
  const { run, busy, error } = usePlay();
  const act = (name: string) => void run(() => tell(name, { p_duel: duel.id }));
  const left = duel.pauses_left ?? 0;
  return (
    <section aria-label="Run the duel" className="grid gap-3 border-t pt-5">
      <p className="text-muted-foreground">You set up this duel, so you can pause or end it.</p>
      <div className="flex flex-wrap gap-3">
        {duel.state === "paused" ? (
          <button
            type="button"
            disabled={busy}
            className={buttonClass("cta")}
            onClick={() => act("duel_continue")}
          >
            ▶ Continue
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || left === 0}
            className={buttonClass("outline", "disabled:opacity-50")}
            onClick={() => act("duel_pause")}
          >
            ⏸ Pause ({left} left)
          </button>
        )}
        <Confirm
          label="End the duel"
          title="End this duel?"
          text={`Anyone who has not finished gets no points.${duel.ranked ? " It still counts as one of your ranked duels today, but not as one of your friend’s." : ""}`}
          yes="End it"
          onYes={() => act("duel_end")}
        />
      </div>
      <FormError>{error}</FormError>
    </section>
  );
}

/** A live duel before it starts, while it is paused, and after someone has finished or ended it. */
export function Room({ duel }: { duel: Duel }) {
  const { run, busy, error } = usePlay();
  const act = (name: string) => void run(() => tell(name, { p_duel: duel.id }));
  const friend = duel.them?.nickname ?? "Your friend";
  if (duel.state === "ended" || duel.over)
    return (
      <Stage faces={["⚔️", "🏁"]}>
        <h2 className="text-4xl font-extrabold">This duel has ended</h2>
        <p className="mt-3 text-lg">
          {duel.over
            ? "It was open for a day and was never started."
            : duel.played
              ? `${duel.mine ? "You" : friend} ended it early, so nobody won.${duel.finished ? " You had finished, so your own points still count." : ""}`
              : `${duel.mine ? "You" : friend} closed it before it started.`}
        </p>
        <Link to="/game-room/duel" className={buttonClass("cta", "mt-6")}>
          Set up another duel
        </Link>
      </Stage>
    );
  if (duel.state === "paused")
    return (
      <div className="grid gap-6">
        <Versus duel={duel} />
        <Stage faces={["⏸️", "☕"]}>
          <h2 className="text-4xl font-extrabold">Paused</h2>
          <p className="mt-3 text-lg" role="status">
            {duel.mine ? "Press Continue when you are both ready." : `${friend} paused the duel.`}{" "}
            Both clocks have stopped.
            {duel.paused_until
              ? ` It goes on by itself at ${watClock(duel.paused_until)}, Nigerian time.`
              : ""}
          </p>
        </Stage>
        {duel.mine ? <Controls duel={duel} /> : null}
      </div>
    );
  if (duel.state === "playing")
    return (
      <div className="grid gap-6">
        <Versus duel={duel} big />
        <Stage faces={["⏳", "🙈"]}>
          <h2 className="text-4xl font-extrabold">
            {duel.late ? "Your time ran out" : "Your answers are in!"}
          </h2>
          <p className="mt-3 text-lg" role="status">
            {friend} is still playing. The result will appear here.
          </p>
        </Stage>
        {duel.mine && !duel.late ? <Controls duel={duel} /> : null}
      </div>
    );
  return (
    <div className="grid gap-6">
      <Versus duel={duel} big />
      <Stage faces={["⚔️", "🧠", "🏆", "🔥"]}>
        <p className="text-lg">
          {duel.subject}. {duel.count} questions, {DUEL_MINUTES} minutes.{" "}
          {duel.ranked ? "Ranked." : "For practice."}
        </p>
        <div role="status">
          <h2 className="mt-1 text-4xl font-extrabold">
            {duel.mine
              ? duel.them
                ? `${friend} is here. Start when you are ready!`
                : "Send your friend this code"
              : `Waiting for ${friend} to start`}
          </h2>
        </div>
        {duel.mine && !duel.them ? <Code duel={duel} /> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {duel.mine ? (
            <>
              <button
                type="button"
                disabled={busy || !duel.them}
                className={buttonClass("cta", "min-h-14 px-8 text-lg disabled:opacity-50")}
                onClick={() => act("duel_start")}
              >
                Start the duel
              </button>
              <button
                type="button"
                disabled={busy}
                className={buttonClass("light")}
                onClick={() => act("duel_end")}
              >
                Close it
              </button>
            </>
          ) : (
            <>
              <p className="w-full text-lg">
                Keep this page open. It begins for you both together.
              </p>
              <button
                type="button"
                disabled={busy}
                className={buttonClass("light")}
                onClick={() => act("duel_leave")}
              >
                Leave
              </button>
            </>
          )}
        </div>
        <FormError>{error}</FormError>
      </Stage>
      {duel.mine && !duel.them ? <Invite id={duel.id} /> : null}
    </div>
  );
}

function Code({ duel }: { duel: Duel }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/game-room/duel/${duel.id}`;
  const text = `Play with me in a JAMB Duel in ${duel.subject} on ${site.name}! My code is ${duel.code}. Or open ${link}`;
  return (
    <>
      <p className="mt-4 w-fit rounded-2xl bg-white px-6 py-3 font-mono text-5xl font-bold tracking-[0.2em] text-deep">
        {duel.code}
      </p>
      <p className="mt-3">
        They log in, open JAMB Duel and enter it. They need a student account that we have approved.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("light")}
        >
          Send on WhatsApp
        </a>
        <button
          type="button"
          className={buttonClass("light")}
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? "Copied" : "Copy the code"}
        </button>
      </div>
    </>
  );
}

function Invite({ id }: { id: string }) {
  const { run, busy, error } = usePlay();
  const [who, setWho] = useState("");
  const [sent, setSent] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSent("");
    const done = await run(() => tell("duel_invite", { p_duel: id, p_who: who }));
    if (!done) return;
    setSent(who.trim());
    setWho("");
  };
  return (
    <form
      className="grid max-w-2xl gap-4 rounded-3xl bg-tint p-5"
      onSubmit={(event) => void submit(event)}
    >
      <h3 className="text-2xl font-extrabold">Or invite them here</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label="Their full name, nickname or student number"
            hint="Type the whole name, for example Ada Obi, or 012."
            required
            maxLength={100}
            autoComplete="off"
            value={who}
            onChange={(event) => setWho(event.target.value)}
          />
        </div>
        <button type="submit" disabled={busy} className={buttonClass("cta")}>
          {busy ? "Inviting…" : "Invite"}
        </button>
      </div>
      {sent ? (
        <p role="status" className="break-words font-semibold">
          Invitation sent to {sent}. They will see it on the JAMB Duel page and under Reminders and
          news.
        </p>
      ) : null}
      <FormError>{error}</FormError>
    </form>
  );
}

/** Joining with a friend's code. */
export function EnterCode({ ready, onNickname }: { ready: boolean; onNickname: () => void }) {
  const navigate = useNavigate();
  const { run, busy, error } = usePlay();
  const [code, setCode] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return onNickname();
    const got = await run(() => tell<string>("duel_join", { p_code: code }));
    if (got) await navigate({ to: "/game-room/duel/$id", params: { id: got.value } });
  };
  return (
    <form
      className="grid max-w-2xl gap-3 rounded-3xl bg-tint p-5"
      onSubmit={(event) => void submit(event)}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label="Has a friend sent you a code?"
            required
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="ABC234"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
        </div>
        <button type="submit" disabled={busy} className={buttonClass("cta")}>
          {busy ? "Joining…" : "Join the duel"}
        </button>
      </div>
      <FormError>{error}</FormError>
    </form>
  );
}

/** Live duels that are open now, and invitations. */
export function Rooms() {
  const { data } = useDuelRooms(true);
  if (!data || (!data.rooms.length && !data.invites.length)) return null;
  return (
    <section aria-labelledby="open-duels">
      <h2 id="open-duels" className="text-3xl font-extrabold">
        Waiting for you
      </h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {data.invites.map((row) => (
          <li key={row.id}>
            <Link
              to="/game-room/duel/$id"
              params={{ id: row.id }}
              className="game-lift flex h-full items-center gap-4 rounded-2xl border-2 border-foreground px-5 py-4"
            >
              <Avatar player={row} />
              <span className="min-w-0 flex-1 break-words">
                <strong className="block text-lg">{row.nickname} invites you</strong>
                {row.subject}, {row.ranked ? "ranked" : "practice"}
              </span>
              <span className="font-semibold text-primary">Open</span>
            </Link>
          </li>
        ))}
        {data.rooms.map((row) => (
          <li key={row.id}>
            <Link
              to="/game-room/duel/$id"
              params={{ id: row.id }}
              className="game-lift flex h-full items-center gap-4 rounded-2xl border-2 bg-tint px-5 py-4"
            >
              <span className="min-w-0 flex-1 break-words">
                <strong className="block text-lg">
                  {row.started
                    ? "Your duel is running"
                    : row.mine && !row.against
                      ? "Waiting for your friend"
                      : "Ready to start"}
                </strong>
                {row.subject}
                {row.against ? `, against ${row.against}` : ""}
              </span>
              <span className="font-semibold text-primary">Open</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
