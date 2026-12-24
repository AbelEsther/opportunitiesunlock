import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { LETTERS } from "@/components/study/TestRunner";
import { friendly } from "@/lib/account/details";
import { call, useAction } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import type { LiveQuiz, Paper } from "@/lib/live/types";
import { cn } from "@/lib/utils";

import { Confirm } from "./Confirm";
import { Tick } from "./parts";

export function TakeQuiz({ quiz }: { quiz: LiveQuiz }) {
  const { run, busy, error } = useAction();
  const [paper, setPaper] = useState<{ data: Paper; endsAt: number } | null>(null);
  const [shown, setShown] = useState(true);
  const [name, setName] = useState("");

  const start = async () => {
    const got = await run(() =>
      call<Paper>("start_quiz", {
        p_id: quiz.id,
        p_nickname: shown ? name : "",
      }),
    );
    if (!got) return;
    setPaper({ data: got.value, endsAt: Date.now() + got.value.seconds_left * 1000 });
    window.scrollTo(0, 0);
  };

  if (paper && !paper.data.finished) {
    return <Runner id={quiz.id} paper={paper.data} endsAt={paper.endsAt} />;
  }
  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-bold">
        {quiz.started ? "Your quiz is still running" : "Before you start"}
      </h2>
      <ul className="mt-5 grid gap-3 text-lg">
        {(quiz.started
          ? ["The clock has not stopped. Your saved answers are waiting."]
          : [
              `There are ${quiz.count} questions, and you have ${quiz.minutes} minutes.`,
              "You get one try. The clock keeps going, even if you leave the page or lose connection.",
              "Each answer is saved as you choose it. If your connection drops, come back and carry on.",
              `Everyone’s time ends when the quiz closes, on ${wat(quiz.closes_at)}. You see your score when you finish. The answers appear when the quiz closes.`,
            ]
        ).map((fact) => (
          <li key={fact} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="arch mt-1.5 h-5 w-3.5 bg-primary" aria-hidden="true" />
            {fact}
          </li>
        ))}
      </ul>
      {quiz.started ? null : (
        <div className="mt-6 grid gap-4">
          <Tick
            label="Show me on the leaderboard, if this quiz has one"
            hint="Only the top 10 appear. Nobody can see who came last or who missed it."
            checked={shown}
            onChange={(event) => setShown(event.target.checked)}
          />
          {shown ? (
            <Field
              label="Nickname for the leaderboard"
              hint="Use a first name or nickname, not your full name. Leave it empty to stay off the list."
              maxLength={20}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          ) : null}
        </div>
      )}
      <FormError>{error}</FormError>
      <button
        type="button"
        className={buttonClass("cta", "mt-8 min-h-14 px-7 text-lg")}
        disabled={busy}
        onClick={() => void start()}
      >
        {busy ? "Opening…" : quiz.started ? "Continue the quiz" : "Start the quiz"}
      </button>
    </div>
  );
}

type Waiting = Record<number, number>;
const keyFor = (id: string) => `unlockjamb-live-quiz-${id}`;

function readWaiting(id: string): Waiting {
  try {
    return JSON.parse(window.localStorage.getItem(keyFor(id)) ?? "{}") as Waiting;
  } catch {
    return {};
  }
}
function keepWaiting(id: string, waiting: Waiting) {
  try {
    if (Object.keys(waiting).length) {
      window.localStorage.setItem(keyFor(id), JSON.stringify(waiting));
    } else window.localStorage.removeItem(keyFor(id));
  } catch {
    // They are still kept while the page is open.
  }
}

/** Sends answers one at a time, and keeps trying while there is no connection. */
function useAnswers(id: string, saved: (number | null)[]) {
  const waiting = useRef<Waiting | null>(null);
  waiting.current ??= readWaiting(id);
  const [answers, setAnswers] = useState(() =>
    saved.map((answer, place) => waiting.current?.[place] ?? answer),
  );
  const [left, setLeft] = useState(() => Object.keys(waiting.current ?? {}).length);
  const [problem, setProblem] = useState("");
  const sending = useRef<Promise<void> | null>(null);

  const send = useCallback(() => {
    sending.current ??= (async () => {
      const list = waiting.current ?? {};
      try {
        for (;;) {
          const next = Object.keys(list)[0];
          if (next === undefined) break;
          const place = Number(next);
          const choice = list[place];
          await call("answer_quiz", { p_id: id, p_place: place, p_choice: choice });
          if (list[place] === choice) delete list[place];
          keepWaiting(id, list);
          setLeft(Object.keys(list).length);
        }
        setProblem("");
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "";
        if (message.includes("QUIZ_FINISHED")) {
          keepWaiting(id, {});
          setProblem(friendly({ message }));
        }
        // Otherwise it stays in the list, and we try again in a few seconds.
      } finally {
        sending.current = null;
      }
    })();
    return sending.current;
  }, [id]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (Object.keys(waiting.current ?? {}).length) void send();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [send]);

  const answer = (place: number, choice: number) => {
    setAnswers((old) => old.map((given, index) => (index === place ? choice : given)));
    const list = (waiting.current ??= {});
    list[place] = choice;
    keepWaiting(id, list);
    setLeft(Object.keys(list).length);
    void send();
  };
  return { answers, answer, left, problem, send, clear: () => keepWaiting(id, {}) };
}

function Runner({ id, paper, endsAt: first }: { id: string; paper: Paper; endsAt: number }) {
  const [endsAt, setEndsAt] = useState(first);
  const [added, setAdded] = useState(0);
  const { answers, answer, left, problem, send, clear } = useAnswers(id, paper.answers);
  const { run, busy, error } = useAction();
  const [current, setCurrent] = useState(0);
  const [seconds, setSeconds] = useState(() => Math.ceil((endsAt - Date.now()) / 1000));
  const heading = useRef<HTMLHeadingElement>(null);
  const total = paper.questions.length;
  const question = paper.questions[current];
  const empty = answers.filter((given) => given === null).length;

  const submit = async () => {
    await run(async () => {
      await send();
      await call("submit_quiz", { p_id: id });
      clear();
    });
  };
  const finish = useRef(submit);
  finish.current = submit;

  // The host can add time while students work.
  const checkTime = useCallback(async () => {
    const left = await call<number | null>("quiz_time", { p_id: id }).catch(() => null);
    const more = left ? Date.now() + left * 1000 - endsAt : 0;
    if (more < 30_000) return false;
    setEndsAt(endsAt + more);
    setSeconds(Math.ceil((endsAt + more - Date.now()) / 1000));
    setAdded((old) => old + Math.round(more / 60_000));
    return true;
  }, [id, endsAt]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) void checkTime();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [checkTime]);

  useEffect(() => {
    let ended = false;
    const timer = window.setInterval(() => {
      const now = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSeconds(now);
      if (now === 0 && !ended) {
        ended = true;
        // One last look, in case time was added in the last few seconds.
        void checkTime().then((more) => (more ? undefined : finish.current()));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt, checkTime]);

  const goTo = (index: number) => {
    setCurrent(index);
    window.requestAnimationFrame(() => heading.current?.focus());
  };
  if (!question) return null;
  const over = seconds <= 0 || problem !== "";

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b bg-background px-4 py-3 sm:mx-0 sm:px-0">
          <p className="min-w-0 font-semibold">
            {total - empty} of {total} answered
            <span role="status" className="block text-sm font-medium text-muted-foreground">
              {left ? "Not saved yet. Trying again…" : "All answers saved"}
            </span>
          </p>
          <p
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-bold tabular-nums",
              seconds <= 60 ? "bg-cta text-cta-foreground" : "bg-secondary",
            )}
          >
            <Clock className="size-5" aria-hidden="true" />
            <span className="sr-only">Time left:</span>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </p>
        </div>
        <p role="status" className="mt-4 font-semibold empty:hidden">
          {added ? `${added} minutes were added for everyone.` : ""}
        </p>
        {over ? (
          <p role="alert" className="mt-6 rounded-xl border-2 border-foreground px-4 py-3 text-lg">
            {problem || "Your time is up."}{" "}
            {left
              ? "We are still trying to send your last answers."
              : "Your saved answers will be marked."}
          </p>
        ) : null}
        <div data-read-aloud>
          <h2 ref={heading} tabIndex={-1} className="mt-6 text-2xl font-bold outline-none">
            Question {current + 1} of {total}
          </h2>
          {question.passage ? (
            <div className="mt-4 rounded-2xl bg-tint px-5 py-4">
              <p className="font-semibold">Read the passage, then answer the question.</p>
              <p className="mt-2 whitespace-pre-line">{question.passage}</p>
            </div>
          ) : null}
          <fieldset className="mt-4" disabled={over}>
            <legend className="break-words text-lg font-medium">{question.prompt}</legend>
            <div className="mt-5 grid gap-3">
              {question.options.map((option, place) => {
                const chosen = answers[current] === place;
                return (
                  <label
                    key={place}
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                      chosen ? "border-primary bg-secondary" : "border-border hover:bg-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name={`live-${current}`}
                      className="sr-only"
                      checked={chosen}
                      onChange={() => answer(current, place)}
                    />
                    <span
                      className={cn(
                        "inline-flex size-9 shrink-0 items-center justify-center rounded-full font-bold",
                        chosen ? "bg-primary text-primary-foreground" : "bg-muted",
                      )}
                    >
                      {LETTERS[place]}
                    </span>
                    <span className="min-w-0 break-words">{option}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            className={buttonClass("outline", "disabled:opacity-40")}
            disabled={current === 0}
            onClick={() => goTo(current - 1)}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back
          </button>
          {current < total - 1 ? (
            <button type="button" className={buttonClass("cta")} onClick={() => goTo(current + 1)}>
              Next
              <ArrowRight className="size-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      <nav
        aria-label="Questions"
        className="border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
      >
        <h2 className="text-xl font-bold">All questions</h2>
        <p className="mt-1 text-sm text-muted-foreground">Filled in means answered.</p>
        <ol className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
          {paper.questions.map((_, index) => (
            <li key={index}>
              <button
                type="button"
                aria-current={index === current ? "step" : undefined}
                aria-label={`Question ${index + 1}, ${answers[index] === null ? "not answered" : "answered"}`}
                onClick={() => goTo(index)}
                className={cn(
                  "h-11 w-full rounded-lg border-2 font-semibold tabular-nums",
                  answers[index] === null
                    ? "border-border hover:bg-secondary"
                    : "border-primary bg-primary text-primary-foreground",
                  index === current && "border-cta ring-2 ring-cta",
                )}
              >
                {index + 1}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <FormError>{error}</FormError>
          {busy ? (
            <p role="status">Submitting…</p>
          ) : (
            <Confirm
              cta
              label="Submit my quiz"
              title="Submit your quiz?"
              text={
                empty
                  ? `You have ${empty} ${empty === 1 ? "question" : "questions"} without an answer. You cannot change anything after this.`
                  : "You have answered every question. You cannot change anything after this."
              }
              yes="Submit"
              onYes={() => void submit()}
            />
          )}
        </div>
      </nav>
    </div>
  );
}
