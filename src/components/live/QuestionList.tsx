import { LETTERS } from "@/components/study/TestRunner";
import type { QuizQuestion } from "@/lib/live/types";
import { cn } from "@/lib/utils";

/** The questions with their answers, for the host only. */
export function QuestionList({
  questions,
  fix,
  actions,
}: {
  questions: readonly QuizQuestion[];
  /** Given once students have started: choosing another option corrects the answer. */
  fix?: ((question: number, correct: number) => void) | undefined;
  actions?: (question: number) => React.ReactNode;
}) {
  return (
    <ol className="max-w-3xl divide-y border-y empty:hidden">
      {questions.map((question, index) => (
        <li key={index} className="py-5">
          <p className="text-sm font-medium text-muted-foreground">
            Question {index + 1}, {question.topic}
          </p>
          {question.passage ? (
            <details className="mt-1">
              <summary className="cursor-pointer font-semibold text-primary">
                Read the passage
              </summary>
              <p className="mt-2 rounded-xl bg-tint px-4 py-3">{question.passage}</p>
            </details>
          ) : null}
          <p className="mt-1 break-words text-lg font-medium">{question.prompt}</p>
          <ul className="mt-2 grid gap-1">
            {question.options.map((option, place) => {
              const right = place === question.correct;
              return (
                <li key={place} className={cn("flex flex-wrap gap-x-3", right && "font-bold")}>
                  <span className="min-w-0 break-words">
                    {LETTERS[place]}. {option}
                    {right ? " (correct)" : ""}
                  </span>
                  {fix && !right ? (
                    <button
                      type="button"
                      className="font-semibold text-primary underline underline-offset-4"
                      aria-label={`Make ${LETTERS[place]} the correct answer to question ${index + 1}`}
                      onClick={() => fix(index, place)}
                    >
                      Make this correct
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {actions?.(index)}
        </li>
      ))}
    </ol>
  );
}
