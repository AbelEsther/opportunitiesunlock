import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { useSessionUser } from "@/lib/account/session";
import { useAccount } from "@/lib/account/use-account";
import { friendly } from "@/lib/account/details";
import { tell, useMe, usePlay, useTeaser, type Item } from "@/lib/games/data";
import type { Marked } from "@/lib/games/rules";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

import { Confetti, Stage } from "./Art";
import { Explained } from "./Explained";
import { whyNot } from "./Mode";
import { Nickname } from "./Nickname";

const tiles = ["orange", "teal", "violet", "pink"] as const;
const LETTERS = ["A", "B", "C", "D"];

/** Four big answers. They only show the choices when there is nothing to press. */
function Answers({
  options,
  picked,
  onPick,
}: {
  options: string[];
  picked?: number | null;
  onPick?: (place: number) => void;
}) {
  return (
    <ul className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Answers">
      {options.map((option, place) => {
        const inside = (
          <>
            <span className="grid size-9 shrink-0 place-content-center rounded-full bg-white/70 font-bold">
              {LETTERS[place]}
            </span>
            <span className="min-w-0 break-words">{option}</span>
          </>
        );
        const look = cn(
          "game-card flex h-full min-h-18 w-full items-center gap-3 rounded-2xl border-4 px-4 py-3 text-left text-lg font-semibold",
          picked === place ? "border-foreground" : "border-transparent",
        );
        return (
          <li key={place}>
            {onPick ? (
              <button
                type="button"
                aria-pressed={picked === place}
                data-colour={tiles[place]}
                className={cn(look, "transition-transform active:scale-95")}
                onClick={() => onPick(place)}
              >
                {inside}
              </button>
            ) : (
              <div data-colour={tiles[place]} className={look}>
                {inside}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One question for everyone each day. Visitors see it, and log in to answer. */
export function Teaser() {
  const user = useSessionUser();
  const account = useAccount();
  const query = useTeaser(user === undefined ? null : (user?.id ?? "visitor"));
  const student = account.status === "student" && !account.suspended;
  const me = useMe(student);
  const { run, busy, error } = usePlay();
  const [picked, setPicked] = useState<number | null>(null);
  const [fresh, setFresh] = useState(false);

  if (query.isError)
    return (
      <p className="text-lg">
        {isMissing(query.error)
          ? "The Daily Brain Teaser will open soon."
          : "We could not load it. Check your connection."}
      </p>
    );
  if (!query.data || account.status === "loading" || (student && me.isPending)) return <Loading />;
  const { item, mine, streak, yesterday } = query.data;
  const stop = student && !mine ? whyNot(me.data, "teaser") : null;
  const answer = async () => {
    if (!item || picked === null) return;
    const done = await run(() => tell("teaser_answer", { p_item: item.id, p_choice: picked }));
    if (done !== null) {
      setFresh(true);
      window.scrollTo(0, 0);
    } else await query.refetch();
  };
  if (student && !stop && !mine && item && me.data && !me.data.profile)
    return <Nickname onDone={() => void me.refetch()} />;
  const right = mine !== null && mine.chosen === mine.right;
  return (
    <div className="grid gap-10">
      {mine ? (
        <>
          {fresh && right ? <Confetti /> : null}
          <Stage faces={["🧠", "💡", "🔥", "⭐"]}>
            <h2 className="game-pop text-5xl font-extrabold">{right ? "Correct!" : "Not today"}</h2>
            <p className="mt-3 text-xl font-semibold">
              {right
                ? mine.xp
                  ? `${mine.xp} XP added.`
                  : "You had seen this one lately, so no XP this time."
                : "Read why below, and come back tomorrow for a new one."}
            </p>
            {streak > 1 ? (
              <p className="mt-2 text-lg">🔥 You have played {streak} days in a row.</p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Share dark />
              <Link to="/game-room/leaderboards" className={buttonClass("light")}>
                See the leaderboards
              </Link>
            </div>
          </Stage>
          <Explained marked={[mine]} title="Today’s question" />
        </>
      ) : item ? (
        <section aria-labelledby="today">
          <p className="font-semibold text-muted-foreground">
            {item.subject}. {item.topic}
          </p>
          <h2
            id="today"
            className="game-pop mt-1 break-words text-3xl font-extrabold leading-snug sm:text-4xl"
            data-read-aloud
          >
            {item.prompt}
          </h2>
          {student && !stop ? (
            <>
              <Answers options={item.options} picked={picked} onPick={setPicked} />
              <p className="mt-5">
                You get one try. 10 XP if you are right, and your score goes on the leaderboards.
                {streak ? ` 🔥 ${streak} ${streak === 1 ? "day" : "days"} in a row so far.` : ""}
              </p>
              <button
                type="button"
                disabled={busy || picked === null}
                className={buttonClass("cta", "mt-4 min-h-14 px-8 text-lg disabled:opacity-50")}
                onClick={() => void answer()}
              >
                {busy ? "Checking…" : "Lock in my answer"}
              </button>
            </>
          ) : (
            <>
              <Answers options={item.options} />
              <p className="mt-6 text-lg font-semibold">
                {stop ??
                  (user
                    ? "Students answer this from their own accounts."
                    : "Do you know it? Log in or join free as a student to answer.")}
              </p>
              {user ? null : (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to="/login" className={buttonClass("cta")}>
                    {site.loginLabel}
                  </Link>
                  <Link to="/join" className={buttonClass("outline")}>
                    {site.joinLabel}
                  </Link>
                </div>
              )}
            </>
          )}
          <FormError>{error}</FormError>
        </section>
      ) : (
        <p className="text-lg">There is no teaser today. Come back tomorrow.</p>
      )}
      {yesterday ? (
        <section aria-labelledby="yesterday" className="rounded-3xl bg-tint p-5 sm:p-8">
          <h2 id="yesterday" className="text-2xl font-extrabold">
            Yesterday’s answer
          </h2>
          <p className="mt-2 break-words text-lg">{yesterday.prompt}</p>
          <p className="mt-2 break-words text-lg">
            <strong>{yesterday.answer}</strong>
            <span className="mt-1 block">{yesterday.why}</span>
          </p>
        </section>
      ) : null}
      {item && !mine ? (
        <div className="flex flex-wrap gap-3">
          <Share />
        </div>
      ) : null}
      {account.status === "student" ? <Earlier /> : null}
      {student ? <ReportConcern /> : null}
    </div>
  );
}

function Share({ dark = false }: { dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const link = () => `${window.location.origin}/game-room/teaser`;
  return (
    <>
      <button
        type="button"
        className={buttonClass("cta")}
        onClick={() =>
          window.open(
            `https://wa.me/?text=${encodeURIComponent(`Can you answer today’s JAMB brain teaser on ${site.name}? ${link()}`)}`,
            "_blank",
            "noopener",
          )
        }
      >
        Send to a friend on WhatsApp
      </button>
      <button
        type="button"
        className={buttonClass(dark ? "light" : "outline")}
        onClick={() =>
          void navigator.clipboard.writeText(link()).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? "Copied" : "Copy the link"}
      </button>
    </>
  );
}

/** Just practise: teasers from earlier days, for no XP. */
function Earlier() {
  const { run, busy, error } = usePlay();
  const [items, setItems] = useState<Item[] | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [marked, setMarked] = useState<Marked[] | null>(null);
  const load = async () => {
    const got = await run(() => tell<Item[]>("item_practice", { p_kind: "teaser" }));
    if (!got) return;
    setItems(got.value);
    setAnswers(got.value.map(() => null));
    setMarked(null);
  };
  const check = async () => {
    if (!items) return;
    const got = await run(() =>
      tell<Marked[]>("item_check", { p_items: items.map(({ id }) => id), p_answers: answers }),
    );
    if (got) setMarked(got.value);
  };
  return (
    <section aria-labelledby="earlier">
      <h2 id="earlier" className="text-3xl font-extrabold">
        🌱 Just practise
      </h2>
      <p className="mt-1 text-lg">Teasers from earlier days. No XP, and only you see the result.</p>
      {marked ? (
        <div className="mt-6">
          <Explained marked={marked} />
        </div>
      ) : items ? (
        items.length ? (
          <ol className="mt-6 grid gap-8">
            {items.map((item, index) => (
              <li key={item.id}>
                <p className="text-muted-foreground">{item.subject}</p>
                <p className="break-words text-2xl font-bold">{item.prompt}</p>
                <Answers
                  options={item.options}
                  picked={answers[index] ?? null}
                  onPick={(place) =>
                    setAnswers(answers.map((old, at) => (at === index ? place : old)))
                  }
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-lg">There are no earlier teasers yet.</p>
        )
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        {items?.length && !marked ? (
          <button
            type="button"
            disabled={busy || answers.every((place) => place === null)}
            className={buttonClass("cta", "disabled:opacity-50")}
            onClick={() => void check()}
          >
            Check my answers
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            className={buttonClass("outline")}
            onClick={() => void load()}
          >
            {items ? "Try more" : "Try earlier teasers"}
          </button>
        )}
      </div>
      <FormError>{error && friendly({ message: error })}</FormError>
    </section>
  );
}
