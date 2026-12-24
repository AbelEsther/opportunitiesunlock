import { READING_TOPIC } from "@/lib/jamb/reading-text";
import { Link } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import {
  isCorrect,
  markTest,
  PASS_MARK,
  percent,
  subjectScores,
  weakTopics,
  type Session,
} from "@/lib/study/session";
import type { Bank } from "@/lib/study/subjects";

import { ScoreBar } from "./StudyPage";
import { LETTERS } from "./TestRunner";

/** Enough to act on without being a wall of bad news. */
const MOST_TOPICS = 8;

export function TestReview({
  session,
  bank,
  onAgain,
  after,
}: {
  session: Session;
  bank: Bank;
  /** Left out for a game with others, which is played once. */
  onAgain?: () => void;
  after: ReactNode;
}) {
  const [wrongOnly, setWrongOnly] = useState(true);
  const result = markTest(session, bank, "");
  const weak = weakTopics(result);
  const scores = subjectScores(result);
  const more = weak.length - MOST_TOPICS;
  const wrong = result.total - result.right;
  const shown = session.items
    .map((item, index) => ({ item, index, right: isCorrect(item, session.answers[index]) }))
    .filter(({ right }) => !wrongOnly || !right);

  return (
    <div>
      <section aria-labelledby="score" className="grid gap-10 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="arch mx-auto flex h-64 w-48 flex-col items-center justify-center bg-deep pt-6 text-deep-foreground lg:mx-0">
          <h2 id="score" className="text-base font-semibold">
            Your score
          </h2>
          <p className="font-display text-6xl font-extrabold leading-tight">
            {percent(result.right, result.total)}%
          </p>
          <p>
            {result.right} of {result.total}
          </p>
        </div>
        <div>
          {scores.length > 1 ? (
            <div className="mb-8 grid gap-4">
              {scores.map((row) => (
                <ScoreBar
                  key={row.subject}
                  label={row.subject}
                  value={row.percent}
                  detail={`${row.right} of ${row.total}`}
                />
              ))}
            </div>
          ) : null}
          {session.kind === "mock" ? (
            <p className="mb-8 max-w-xl text-lg">
              With 100 marks for each subject, this is{" "}
              <strong>{scores.reduce((sum, row) => sum + row.percent, 0)} out of 400</strong>. It
              shows how you did on our questions. It does not predict your JAMB score.
            </p>
          ) : null}
          <h3 className="text-2xl font-bold">
            {weak.length > 0 ? "Work on these topics next" : "No weak topics this time"}
          </h3>
          {weak.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {weak.slice(0, MOST_TOPICS).map((row) => (
                <li
                  key={`${row.subject}${row.topic}`}
                  className="rounded-lg bg-secondary px-3 py-1.5"
                >
                  {scores.length > 1 ? <strong>{row.subject}: </strong> : null}
                  {row.topic} ({row.right}/{row.total})
                </li>
              ))}
              {more > 0 ? <li className="py-1.5">and {more} more</li> : null}
            </ul>
          ) : (
            <p className="mt-2 text-lg text-muted-foreground">
              You scored {PASS_MARK}% or more in every topic. Keep practising to stay there.
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">{after}</div>
        </div>
      </section>

      <section aria-labelledby="answers" className="mt-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <h2 id="answers" className="text-3xl font-bold">
            Your answers
          </h2>
          {wrong > 0 ? (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-medium">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={wrongOnly}
                onChange={(event) => setWrongOnly(event.target.checked)}
              />
              Show only the {wrong} I got wrong
            </label>
          ) : null}
        </div>
        {shown.some(({ item }) => bank[item.subject]?.find(({ id }) => id === item.id)?.worked) ? (
          <p className="mt-4">
            “Our answer” means the past paper had no answer key, so we worked the answer out
            ourselves. If it looks wrong, check it with your teacher and tell us.
          </p>
        ) : null}
        {shown.length === 0 ? (
          <p className="mt-6 text-lg">You answered every question correctly. Well done.</p>
        ) : (
          <ol className="divide-y">
            {shown.map(({ item, index, right }) => {
              const question = bank[item.subject]?.find(({ id }) => id === item.id);
              const given = session.answers[index] ?? null;
              const correct = item.order.indexOf(0);
              if (!question) return null;
              return (
                <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 py-6">
                  <span
                    className={`inline-flex size-9 items-center justify-center rounded-full ${
                      right ? "bg-primary text-primary-foreground" : "bg-cta text-cta-foreground"
                    }`}
                  >
                    {right ? (
                      <Check className="size-5" aria-label="Correct" />
                    ) : (
                      <X className="size-5" aria-label="Wrong" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Question {index + 1}, {scores.length > 1 ? `${item.subject}: ` : ""}
                      {question.topic}
                      {question.worked
                        ? ". From a past JAMB paper, our answer"
                        : question.past
                          ? ". From a past JAMB paper"
                          : ""}
                      {session.flagged?.includes(index) ? ". You flagged this one." : ""}
                    </p>
                    {question.passage ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer font-semibold text-primary">
                          Read the passage again
                        </summary>
                        <p className="mt-2 rounded-xl bg-tint px-4 py-3">{question.passage}</p>
                      </details>
                    ) : null}
                    <p className="mt-1 text-lg font-medium">{question.prompt}</p>
                    {right ? null : (
                      <p className="mt-3">
                        <strong>You chose:</strong>{" "}
                        {given === null
                          ? "no answer"
                          : `${LETTERS[given]}. ${question.options[item.order[given] ?? 0]}`}
                      </p>
                    )}
                    <p className="mt-1">
                      <strong>Correct answer:</strong> {LETTERS[correct]}. {question.options[0]}
                    </p>
                    {question.why ? (
                      <p className="mt-2 text-muted-foreground">{question.why}</p>
                    ) : null}
                    {/* The tutor has not read the book, and the answer names the chapter. */}
                    {right || question.topic === READING_TOPIC ? null : (
                      <Link
                        to="/study-tutor"
                        search={{ subject: item.subject, topic: question.topic }}
                        className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
                      >
                        Explain this topic
                        <span className="sr-only">: {question.topic}</span>
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {onAgain ? (
          <button type="button" className={buttonClass("outline", "mt-6")} onClick={onAgain}>
            Start again with a new set
          </button>
        ) : null}
      </section>
    </div>
  );
}
