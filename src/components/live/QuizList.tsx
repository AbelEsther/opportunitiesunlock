import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { quizPhase, wat } from "@/lib/live/time";
import type { LiveQuiz } from "@/lib/live/types";
import { percent } from "@/lib/study/session";

import { forWhom } from "./parts";

function stateOf(quiz: LiveQuiz, phase: ReturnType<typeof quizPhase>) {
  if (quiz.status === "cancelled") return "Cancelled.";
  if (quiz.status === "paused") return "Paused by the host.";
  if (quiz.mine) {
    return quiz.status === "draft"
      ? "Draft. Students cannot see it."
      : `${quiz.taken} ${quiz.taken === 1 ? "student has" : "students have"} started.`;
  }
  if (phase === "closed") {
    return quiz.right === null
      ? "You missed this one."
      : `Your score: ${percent(quiz.right, quiz.count)}% (${quiz.right} of ${quiz.count}).`;
  }
  return quiz.finished
    ? "Finished. Open it to see your score. The answers appear when it closes."
    : "";
}

export function QuizList({ items, now }: { items: readonly LiveQuiz[]; now: number }) {
  return (
    <ul className="divide-y border-y">
      {items.map((quiz) => {
        const phase = quizPhase(quiz, now);
        const take =
          !quiz.mine && phase === "open" && !quiz.finished && quiz.status === "published";
        const label = take ? (quiz.started ? "Continue" : "Take the quiz") : "Open";
        return (
          <li
            key={quiz.id}
            className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <h3 className="break-words text-xl font-bold">{quiz.title}</h3>
              <p className="mt-1 font-semibold">
                {quiz.subject}, {quiz.count} questions, {quiz.minutes} minutes
              </p>
              <p className="mt-1">
                {phase === "later"
                  ? `Opens ${wat(quiz.opens_at)} (WAT)`
                  : `${phase === "closed" ? "Closed" : "Closes"} ${wat(quiz.closes_at)} (WAT)`}
              </p>
              <p className="mt-1 text-muted-foreground">
                Hosted by {quiz.host_name}. For {forWhom(quiz, quiz.mine)}. {stateOf(quiz, phase)}
              </p>
            </div>
            <Link
              to="/live-quizzes/$id"
              params={{ id: quiz.id }}
              aria-label={`${label}: ${quiz.title}`}
              className={buttonClass(take ? "cta" : "outline", "shrink-0 self-start sm:self-auto")}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
