import { Check, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { call, useAction, useLive } from "@/lib/live/api";
import type { LiveQuiz, QuizResult } from "@/lib/live/types";
import { PASS_MARK, percent } from "@/lib/study/session";

import { AddToPlan } from "./AddToPlan";
import { textLink } from "./parts";

export function QuizResultView({ quiz, who }: { quiz: LiveQuiz; who: string }) {
  const query = useLive<QuizResult>("quiz_result", { p_id: quiz.id }, { who });
  if (query.isError) return <p className="text-lg">We could not load your result. Try again.</p>;
  if (!query.data) return <Loading />;
  const { data } = query;
  if (!data.taken || !data.questions) {
    return (
      <p className="text-lg">
        This quiz has closed, and you did not take it. Look out for the next one.
      </p>
    );
  }
  const topics = new Map<string, { right: number; total: number }>();
  for (const { topic, chosen, correct } of data.questions) {
    const row = topics.get(topic) ?? { right: 0, total: 0 };
    topics.set(topic, {
      right: row.right + Number(chosen === correct),
      total: row.total + 1,
    });
  }
  const weak = [...topics].filter(([, row]) => percent(row.right, row.total) < PASS_MARK);
  const total = data.questions.length;
  const right = data.right ?? 0;
  return (
    <>
      <section aria-label="Your result" className="grid gap-10 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="arch mx-auto flex h-64 w-48 flex-col items-center justify-center bg-deep pt-6 text-deep-foreground lg:mx-0">
          <h2 className="text-base font-semibold">Your score</h2>
          <p className="font-display text-6xl font-extrabold leading-tight">
            {percent(right, total)}%
          </p>
          <p>
            {right} of {total}
          </p>
        </div>
        <div className="grid content-start gap-6">
          <div>
            <h3 className="text-2xl font-bold">
              {weak.length ? "Work on these topics next" : "No weak topics this time"}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-2 empty:hidden">
              {weak.map(([topic, row]) => (
                <li key={topic} className="rounded-lg bg-secondary px-3 py-1.5">
                  {topic} ({row.right}/{row.total})
                </li>
              ))}
            </ul>
          </div>
          {weak.length ? (
            <AddToPlan topics={weak.map(([topic]) => ({ subject: data.subject, topic }))} />
          ) : null}
          {data.feedback || data.group_feedback ? (
            <div className="max-w-2xl rounded-2xl bg-tint px-5 py-4">
              <h3 className="text-xl font-bold">Feedback from {quiz.host_name}</h3>
              {[data.feedback, data.group_feedback].map((text, index) =>
                text ? (
                  <p key={index} className="mt-2 whitespace-pre-line break-words">
                    {index ? <strong>To everyone: </strong> : null}
                    {text}
                  </p>
                ) : null,
              )}
            </div>
          ) : null}
        </div>
      </section>

      {data.leaderboard ? (
        <section aria-labelledby="board">
          <h2 id="board" className="text-3xl font-bold">
            Top 10
          </h2>
          {data.leaderboard.length ? (
            <ol className="mt-4 max-w-xl divide-y border-y text-lg">
              {data.leaderboard.map((row, index) => (
                <li key={index} className="flex justify-between gap-4 py-2.5">
                  <span className="min-w-0 break-words">
                    {index + 1}. {row.name}
                    {row.me ? <strong> (you)</strong> : null}
                  </span>
                  <strong className="shrink-0">
                    {row.right} of {total}
                  </strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-lg">Nobody chose to appear this time.</p>
          )}
        </section>
      ) : null}

      <section aria-labelledby="answers">
        <h2 id="answers" className="text-3xl font-bold">
          Answers
        </h2>
        <ol className="mt-4 divide-y border-y">
          {data.questions.map((question, index) => {
            const good = question.chosen === question.correct;
            return (
              <li key={question.n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 py-6">
                <span
                  className={`inline-flex size-9 items-center justify-center rounded-full ${good ? "bg-primary text-primary-foreground" : "bg-cta text-cta-foreground"}`}
                >
                  {good ? (
                    <Check className="size-5" aria-label="Correct" />
                  ) : (
                    <X className="size-5" aria-label="Wrong" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-muted-foreground">
                    Question {index + 1}, {question.topic}
                  </p>
                  <p className="mt-1 break-words text-lg font-medium">{question.prompt}</p>
                  {good ? null : (
                    <p className="mt-3 break-words">
                      <strong>You chose:</strong> {question.chosen ?? "no answer"}
                    </p>
                  )}
                  <p className="mt-1 break-words">
                    <strong>Correct answer:</strong> {question.correct}
                  </p>
                  {question.why ? (
                    <p className="mt-2 text-muted-foreground">{question.why}</p>
                  ) : null}
                  <WrongQuestion quiz={quiz.id} question={question.n} />
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

function WrongQuestion({ quiz, question }: { quiz: string; question: number }) {
  const [state, setState] = useState<"closed" | "open" | "sent">("closed");
  const { run, busy, error } = useAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text"));
    const p = { kind: "question", quiz_id: quiz, question, text };
    if (await run(() => call("report", { p }))) setState("sent");
  };
  if (state === "sent") {
    return (
      <p role="status" className="mt-2 font-semibold">
        Thank you. The host can see this and correct the answer.
      </p>
    );
  }
  if (state === "closed") {
    return (
      <button
        type="button"
        className={`${textLink} mt-1 min-h-11`}
        onClick={() => setState("open")}
      >
        This question looks wrong
      </button>
    );
  }
  return (
    <form className="mt-3 grid max-w-xl gap-3" onSubmit={(event) => void submit(event)}>
      <Field name="text" label="What is wrong with it?" required minLength={5} maxLength={500} />
      <FormError>{error}</FormError>
      <button
        type="submit"
        className={buttonClass("outline", "justify-self-start")}
        disabled={busy}
      >
        Tell the host
      </button>
    </form>
  );
}
