import { Link } from "@tanstack/react-router";

import { ScoreBar } from "@/components/study/StudyPage";
import { useLiveLists } from "@/lib/live/api";
import { classPhase, wat } from "@/lib/live/time";
import { percent } from "@/lib/study/session";

/** Live classes and quizzes in My progress, apart from the student's own practice. */
export function LiveProgress() {
  const { role, classes, quizzes } = useLiveLists();
  if (role !== "student") return null;
  const now = Date.now();
  const past = classes.filter((item) => !item.cancelled && classPhase(item, now) === "over");
  const closed = quizzes.filter(
    (quiz) => quiz.status === "published" && new Date(quiz.closes_at).getTime() <= now,
  );
  if (past.length + closed.length === 0) return null;
  const attended = past.filter((item) => item.attended).length;
  return (
    <section aria-labelledby="live-progress" className="grid gap-8 md:max-w-2xl">
      <h2 id="live-progress" className="text-3xl font-bold">
        My live classes and quizzes
      </h2>
      {past.length ? (
        <div>
          <h3 className="text-2xl font-bold">Live classes</h3>
          <p className="mt-2 text-lg">
            You attended {attended} and missed {past.length - attended}.
          </p>
          <ul className="mt-3 grid gap-1">
            {past
              .slice(-5)
              .reverse()
              .map((item) => (
                <li key={item.id} className="break-words">
                  <Link
                    to="/live-classes/$id"
                    params={{ id: item.id }}
                    className="font-semibold text-primary underline underline-offset-4"
                  >
                    {item.title}
                  </Link>
                  , {wat(item.starts_at)}. {item.attended ? "Attended" : "Missed"}.
                </li>
              ))}
          </ul>
        </div>
      ) : null}
      {closed.length ? (
        <div>
          <h3 className="text-2xl font-bold">Live quizzes</h3>
          <div className="mt-3 grid gap-4">
            {closed
              .slice(0, 8)
              .map((quiz) =>
                quiz.right === null ? (
                  <p key={quiz.id}>{quiz.title}: not taken</p>
                ) : (
                  <ScoreBar
                    key={quiz.id}
                    label={quiz.title}
                    value={percent(quiz.right, quiz.count)}
                    detail={`${quiz.right} of ${quiz.count}`}
                  />
                ),
              )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
