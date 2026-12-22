import { createFileRoute, Link } from "@tanstack/react-router";

import { forWhom, ListState, ReportConcern, RoleNote } from "@/components/live/parts";
import { QuizHost } from "@/components/live/QuizHost";
import { QuizResultView } from "@/components/live/QuizResultView";
import { TakeQuiz } from "@/components/live/TakeQuiz";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { isHost, useLiveLists } from "@/lib/live/api";
import { quizPhase, useNow, wat } from "@/lib/live/time";
import { site } from "@/lib/site";

const title = `Live quiz | ${site.name}`;
const description = "One live quiz: when it opens, and how to take it.";

export const Route = createFileRoute("/live-quizzes/$id")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizPage,
});

function QuizPage() {
  const { id } = Route.useParams();
  const lists = useLiveLists();
  const now = useNow();
  const quiz = lists.quizzes.find((one) => one.id === id);
  const phase = quiz ? quizPhase(quiz, now) : "later";
  return (
    <StudyPage
      title={quiz?.title ?? "Live quiz"}
      intro={
        quiz
          ? `${quiz.subject}. Hosted by ${quiz.host_name}. For ${forWhom(quiz, quiz.mine)}.`
          : undefined
      }
    >
      {lists.role === "visitor" ? (
        <RoleNote role={lists.role} what="live quizzes" />
      ) : lists.status !== "ready" ? (
        <ListState lists={lists} what="Live quizzes" />
      ) : lists.role !== "student" && !isHost(lists.role) ? (
        <RoleNote role={lists.role} what="live quizzes" />
      ) : !quiz ? (
        <div>
          <p className="text-lg">We could not find this quiz, or you are not invited to it.</p>
          <Link to="/live-quizzes" className={buttonClass("cta", "mt-6")}>
            See your quizzes
          </Link>
        </div>
      ) : quiz.mine ? (
        <QuizHost quiz={quiz} who={lists.who} />
      ) : (
        <div className="grid gap-12">
          {phase === "closed" ? (
            <QuizResultView quiz={quiz} who={lists.who} />
          ) : quiz.finished ? (
            <p className="max-w-2xl rounded-2xl bg-tint px-5 py-5 text-lg">
              <strong>You have finished this quiz.</strong> Your score and the answers appear here
              when it closes, on {wat(quiz.closes_at)}. Until then, please do not share the
              questions.
            </p>
          ) : quiz.status === "paused" && !quiz.started ? (
            <p className="text-lg">The host has paused this quiz. Try again later.</p>
          ) : phase === "later" ? (
            <p className="text-lg">
              This quiz opens on <strong>{wat(quiz.opens_at)}</strong> and closes on{" "}
              <strong>{wat(quiz.closes_at)}</strong> (Nigerian time). It has {quiz.count} questions,
              and you will have {quiz.minutes} minutes.
            </p>
          ) : (
            <TakeQuiz quiz={quiz} />
          )}
          <ReportConcern about={{ quiz_id: quiz.id }} />
        </div>
      )}
    </StudyPage>
  );
}
