import type { ReactNode } from "react";

import { ScoreChart } from "@/components/study/ScoreChart";
import type { WeekReport } from "@/lib/study/progress";
import { percent } from "@/lib/study/session";

/** The weeks of one study plan, this one or an earlier one, with a chart of its quizzes. */
export function WeekList({
  weeks,
  ended = false,
  more,
}: {
  weeks: WeekReport[];
  ended?: boolean;
  /** Anything else to show in a week. */
  more?: (week: number) => ReactNode;
}) {
  const scores = weeks
    .flatMap(({ week, quiz }) => (quiz ? { week, value: percent(quiz.right, quiz.total) } : []))
    .reverse();
  return (
    <>
      {scores.length ? (
        <div className="mt-6">
          <h3 className="text-2xl font-bold">Weekly quiz scores</h3>
          <ScoreChart scores={scores} />
        </div>
      ) : (
        <p className="mt-3 text-lg text-muted-foreground">
          {ended
            ? "You did not take a weekly quiz in this plan."
            : "Your quiz scores will show as a chart here after your first end-of-week quiz."}
        </p>
      )}
      <ol className="mt-8 grid gap-4 md:grid-cols-2">
        {weeks.map((report) => (
          <Week key={report.week} report={report} ended={ended}>
            {more?.(report.week)}
          </Week>
        ))}
      </ol>
    </>
  );
}

function Week({
  report: { week, done, planned, quiz, improved, weak },
  ended,
  children,
}: {
  report: WeekReport;
  ended: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="rounded-2xl border p-5">
      <h3 className="text-xl font-bold">Week {week}</h3>
      <p className="mt-2">
        Sessions done: <strong>{planned ? `${done} of ${planned}` : "none planned"}</strong>
      </p>
      <p className="mt-1">
        Quiz:{" "}
        <strong>
          {quiz
            ? `${percent(quiz.right, quiz.total)}% (${quiz.right} of ${quiz.total})`
            : ended
              ? "not taken"
              : "not done yet"}
        </strong>
      </p>
      <Topics label="Improved">{improved}</Topics>
      <Topics label="Still weak">{weak}</Topics>
      {children}
    </li>
  );
}

function Topics({ label, children }: { label: string; children: string[] }) {
  if (!children.length) return null;
  return (
    <div className="mt-3">
      <p className="font-semibold">{label}</p>
      <ul className="mt-1 list-disc pl-5">
        {children.map((topic) => (
          <li key={topic} className="break-words">
            {topic}
          </li>
        ))}
      </ul>
    </div>
  );
}
