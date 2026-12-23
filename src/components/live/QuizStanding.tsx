import { useLive } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import type { LiveQuiz } from "@/lib/live/types";
import { percent } from "@/lib/study/session";

/** From docs/database/quiz-standing.sql. Averages wait for three students, so that nobody's score is given away. */
type Standing = {
  right: number;
  total: number;
  place: number;
  finished: number;
  average: number | null;
  best: number | null;
};

const useStanding = (quiz: LiveQuiz, who: string, often: boolean) =>
  useLive<Standing>("quiz_standing", { p_id: quiz.id }, { who, often });

export function ScoreArch({ right, total }: { right: number; total: number }) {
  return (
    <div className="arch mx-auto flex h-64 w-48 flex-col items-center justify-center bg-deep pt-6 text-deep-foreground lg:mx-0">
      <h2 className="text-base font-semibold">Your score</h2>
      <p className="font-display text-6xl font-extrabold leading-tight">{percent(right, total)}%</p>
      <p>
        {right} of {total}
      </p>
    </div>
  );
}

/** As soon as a student finishes: the score, and how it compares. The answers wait until the quiz closes. */
export function ScoreNow({ quiz, who }: { quiz: LiveQuiz; who: string }) {
  const { data } = useStanding(quiz, who, true);
  return (
    <>
      {data ? (
        <section
          aria-label="Your result"
          className="grid gap-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center"
        >
          <ScoreArch right={data.right} total={data.total} />
          <Comparison data={data} open />
        </section>
      ) : null}
      <p className="max-w-2xl rounded-2xl bg-tint px-5 py-5 text-lg">
        <strong>You have finished this quiz.</strong> {data ? "The" : "Your score and the"} answers
        appear here when it closes, on {wat(quiz.closes_at)}. Until then, please do not share the
        questions.
      </p>
    </>
  );
}

/** The comparison alone, for the result page. Nothing shows until the database part is there. */
export function Compared({ quiz, who }: { quiz: LiveQuiz; who: string }) {
  const { data } = useStanding(quiz, who, false);
  return data ? <Comparison data={data} /> : null;
}

function Comparison({ data, open = false }: { data: Standing; open?: boolean }) {
  const { right, total, place, finished, average, best } = data;
  const bars: [name: string, score: number, fill: string][] = [["You", right, "bg-cta"]];
  if (average !== null) bars.push(["Average", average, "bg-primary"]);
  if (best !== null) bars.push(["Highest", best, "bg-deep"]);
  return (
    <div className="w-full max-w-xl">
      <h3 className="text-2xl font-bold">
        {finished === 1
          ? open
            ? "You are the first to finish"
            : "You were the only one to take this quiz"
          : `You are in place ${place} of ${finished}${open ? " so far" : ""}`}
      </h3>
      <p className="mt-1">
        {open
          ? "This changes as more students finish."
          : finished > 1
            ? "If two students have the same score, the faster one is ahead."
            : null}
      </p>
      {bars.length > 1 ? (
        <dl className="mt-5 grid gap-4">
          {bars.map(([name, score, fill]) => (
            <div key={name}>
              <div className="flex justify-between gap-4 font-semibold">
                <dt>{name}</dt>
                <dd>{percent(score, total)}%</dd>
              </div>
              <div className="mt-1 h-3 rounded-full bg-secondary" aria-hidden="true">
                <div
                  className={`h-full rounded-full ${fill}`}
                  style={{ width: `${percent(score, total)}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
