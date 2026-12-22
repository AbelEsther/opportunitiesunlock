import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Session } from "@/lib/study/session";
import { changeSession, finishTest } from "@/lib/study/store";
import type { Bank } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

export const LETTERS = ["A", "B", "C", "D"] as const;
const SAVE_EVERY = 5;

const clock = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
};

/** Counts down only while the page is open and in view, so a power cut does not cost time. */
function useCountdown(testKey: string, session: Session, onEnd: () => void) {
  const [left, setLeft] = useState(session.secondsLeft);
  const latest = useRef(session.secondsLeft);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    const save = () => changeSession(testKey, { secondsLeft: latest.current });
    const timer = window.setInterval(() => {
      if (document.hidden || latest.current <= 0) return;
      latest.current -= 1;
      setLeft(latest.current);
      if (latest.current === 0) end.current();
      else if (latest.current % SAVE_EVERY === 0) save();
    }, 1000);
    const onHide = () => document.hidden && save();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [testKey]);
  return left;
}

export function TestRunner({
  testKey,
  session,
  bank,
}: {
  testKey: string;
  session: Session;
  bank: Bank;
}) {
  const finish = () => {
    finishTest(testKey, bank, new Date());
    window.scrollTo(0, 0);
  };
  const left = useCountdown(testKey, session, finish);
  const heading = useRef<HTMLHeadingElement>(null);

  const total = session.items.length;
  const { current } = session;
  const item = session.items[current];
  const question = item && bank[item.subject]?.find(({ id }) => id === item.id);
  const answered = session.answers.filter((answer) => answer !== null).length;
  const last = current === total - 1;

  const goTo = (index: number) => {
    changeSession(testKey, { current: index });
    window.requestAnimationFrame(() => heading.current?.focus());
  };
  const answer = (place: number) =>
    changeSession(testKey, {
      answers: session.answers.map((old, index) => (index === current ? place : old)),
    });

  if (!item) return null;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div>
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b bg-background px-4 py-3 sm:mx-0 sm:px-0">
          <p className="min-w-0 font-semibold">
            {item.subject}
            <span className="block text-sm font-medium text-muted-foreground">
              {answered} of {total} answered
            </span>
          </p>
          <p
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-bold tabular-nums",
              left <= 300 ? "bg-cta text-cta-foreground" : "bg-secondary",
            )}
          >
            <Clock className="size-5" aria-hidden="true" />
            <span className="sr-only">Time left:</span>
            {clock(left)}
          </p>
        </div>
        <p role="status" className="sr-only">
          {left <= 300 ? "Less than five minutes left." : ""}
        </p>

        <div data-read-aloud>
          <h2 ref={heading} tabIndex={-1} className="mt-6 text-2xl font-bold outline-none">
            Question {current + 1} of {total}
          </h2>
          {question?.passage ? (
            <div className="mt-4 rounded-2xl bg-tint px-5 py-4">
              <p className="font-semibold">Read the passage, then answer the question.</p>
              <p className="mt-2">{question.passage}</p>
            </div>
          ) : null}
          <fieldset className="mt-4">
            <legend className="text-lg font-medium">{question?.prompt}</legend>
            <div className="mt-5 grid gap-3">
              {item.order.map((option, place) => {
                const chosen = session.answers[current] === place;
                return (
                  <label
                    key={option}
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                      chosen ? "border-primary bg-secondary" : "border-border hover:bg-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${testKey}-${current}`}
                      className="sr-only"
                      checked={chosen}
                      onChange={() => answer(place)}
                    />
                    <span
                      className={cn(
                        "inline-flex size-9 shrink-0 items-center justify-center rounded-full font-bold",
                        chosen ? "bg-primary text-primary-foreground" : "bg-muted",
                      )}
                    >
                      {LETTERS[place]}
                    </span>
                    <span className="min-w-0">{question?.options[option]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="mt-8 flex justify-between gap-3">
          <button
            type="button"
            className={buttonClass("outline", "disabled:opacity-40")}
            disabled={current === 0}
            onClick={() => goTo(current - 1)}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back
          </button>
          {last ? (
            <SubmitButton left={total - answered} onSubmit={finish} />
          ) : (
            <button type="button" className={buttonClass("cta")} onClick={() => goTo(current + 1)}>
              Next
              <ArrowRight className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <nav
        aria-label="Questions"
        className="border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
      >
        <h2 className="text-xl font-bold">All questions</h2>
        <p className="mt-1 text-sm text-muted-foreground">Filled in means answered.</p>
        <ol className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
          {session.answers.map((given, index) => (
            <li key={session.items[index]?.id}>
              <button
                type="button"
                aria-current={index === current ? "step" : undefined}
                aria-label={`Question ${index + 1}, ${given === null ? "not answered" : "answered"}`}
                onClick={() => goTo(index)}
                className={cn(
                  "h-11 w-full rounded-lg border-2 font-semibold tabular-nums",
                  given === null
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
        {last ? null : (
          <div className="mt-6">
            <SubmitButton left={total - answered} onSubmit={finish} quiet />
          </div>
        )}
      </nav>
    </div>
  );
}

function SubmitButton({
  left,
  onSubmit,
  quiet = false,
}: {
  left: number;
  onSubmit: () => void;
  quiet?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger className={buttonClass(quiet ? "outline" : "cta", quiet ? "w-full" : "")}>
        Submit
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Submit your answers?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            {left === 0
              ? "You have answered every question. You cannot change your answers after this."
              : `You have ${left} ${left === 1 ? "question" : "questions"} without an answer. ${left === 1 ? "It" : "They"} will be marked wrong.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>
            Keep going
          </AlertDialogCancel>
          <AlertDialogAction className={buttonClass("cta")} onClick={onSubmit}>
            Submit
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
