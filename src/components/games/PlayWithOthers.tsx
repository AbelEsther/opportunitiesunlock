import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { ExtraTimeChoice } from "@/components/live/ExtraTime";
import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import { isApproved } from "@/lib/account/review";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";
import {
  callGame,
  GAMES_KEY,
  isMissing,
  minutesFor,
  pickQuestions,
  readCode,
  useRooms,
} from "@/lib/study/group-games";
import { findBySlug, loadBank, subjects } from "@/lib/study/subjects";

import { GameName } from "./GameName";
import { RoomList } from "./RoomList";

const INVITE = "opportunities-unlock-game-code";
/** Keeps the code while someone joins or logs in, because that takes them to their dashboard. */
export function keepCode(code: string | null) {
  try {
    if (code) window.localStorage.setItem(INVITE, code);
    else window.localStorage.removeItem(INVITE);
  } catch {
    // They can still type the code.
  }
}
const keptCode = () => {
  try {
    return window.localStorage.getItem(INVITE) ?? "";
  } catch {
    return "";
  }
};

/** In the Game room: start a game with friends, join one with a code, and see your games. */
export function PlayWithOthers({ slug }: { slug: string }) {
  const account = useAccount();
  const student = account.status === "student" ? account.student : null;
  const paused = account.status === "student" && account.suspended;
  const reviewed = student === null || isApproved(student);
  const allowed = student !== null && reviewed && student.consent_status !== "pending" && !paused;
  const rooms = useRooms(allowed, student?.user_id ?? "");
  if (isMissing(rooms.error)) return null;
  return (
    <section aria-labelledby="others" className="mt-6">
      <h2 id="others" className="text-3xl font-bold">
        👋 Play with friends
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        Everyone answers the same questions. The most right answers wins, and if two people are
        level, the faster one does. These games are for fun: no XP, and not on the leaderboards.
      </p>
      {account.status === "signed-out" ? (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-tint p-6">
          <p className="basis-full text-lg">
            You need a free student account to play with others, so that we can keep it safe.
          </p>
          <Link to="/join" className={buttonClass("cta")}>
            {site.joinLabel}
          </Link>
          <Link to="/login" className={buttonClass("outline", "bg-background")}>
            {site.loginLabel}
          </Link>
        </div>
      ) : !reviewed ? (
        <p className="mt-6 max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          You can play with others once an administrator has approved your account. Until then, you
          can play all the games above.
        </p>
      ) : student && student.consent_status === "pending" ? (
        <p className="mt-6 max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          You can play with others once we have your parent or guardian’s consent. Until then, you
          can play all the games above.
        </p>
      ) : allowed ? (
        <>
          {rooms.data?.length ? (
            <div className="mt-6">
              <h3 className="mb-3 text-2xl font-bold">Your games</h3>
              <RoomList rows={rooms.data} />
            </div>
          ) : null}
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <StartOne slug={slug} name={student.preferred_name} />
            <JoinOne />
          </div>
        </>
      ) : account.status === "mentor" || (account.status === "new" && account.admin) ? (
        <p className="mt-4 text-lg">
          To set up a competition for students, open Set up a competition in your dashboard.
        </p>
      ) : null}
    </section>
  );
}

const cardClass = "flex flex-col gap-5 rounded-2xl border bg-tint p-6";

function StartOne({ slug: first, name }: { slug: string; name: string }) {
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [slug, setSlug] = useState(first);
  const [extra, setExtra] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const subject = findBySlug(slug);
    if (!subject) return;
    setBusy(true);
    setError("");
    try {
      const count = Number(form.get("count"));
      const questions = pickQuestions(
        await loadBank([subject.name]),
        subject.name,
        subject.topics,
        count,
      );
      const code = await callGame<string>("create", {
        p: {
          subject: subject.name,
          questions,
          minutes: minutesFor(questions.length) + extra,
          name: String(form.get("name")),
        },
      });
      await queries.invalidateQueries({ queryKey: GAMES_KEY });
      await navigate({ to: "/game-room/with/$code", params: { code } });
    } catch (problem) {
      setError(friendly(problem as Error));
      setBusy(false);
    }
  };
  return (
    <form className={cardClass} onSubmit={(event) => void submit(event)}>
      <h3 className="text-2xl font-bold">Invite your friends</h3>
      <p>Start a game, then send your friends the link or code. It stays open for 24 hours.</p>
      <SelectField label="Subject" value={slug} onChange={(event) => setSlug(event.target.value)}>
        {subjects.map((item) => (
          <option key={item.slug} value={item.slug}>
            {item.name}
          </option>
        ))}
      </SelectField>
      <SelectField label="Questions" name="count" defaultValue="10">
        {[5, 10, 20].map((count) => (
          <option key={count} value={count}>
            {count} questions, {minutesFor(count)} minutes
          </option>
        ))}
      </SelectField>
      <ExtraTimeChoice label="Extra time for everyone" value={extra} onChange={setExtra} />
      <GameName defaultValue={/^[\p{L}][\p{L} '’-]{1,19}$/u.test(name) ? name : ""} />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "mt-auto self-start disabled:opacity-60")}
      >
        {busy ? "Setting up…" : "Create the game"}
      </button>
    </form>
  );
}

function JoinOne() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  useEffect(() => {
    setCode(keptCode());
  }, []);
  return (
    <form
      className={cardClass}
      onSubmit={(event) => {
        event.preventDefault();
        const read = readCode(code);
        if (read) void navigate({ to: "/game-room/with/$code", params: { code: read } });
      }}
    >
      <h3 className="text-2xl font-bold">Have you been invited?</h3>
      <p>Enter the code your friend or mentor gave you.</p>
      <Field
        label="Game code"
        required
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={200}
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <button type="submit" className={buttonClass("cta", "self-start")}>
        Find the game
      </button>
    </form>
  );
}
