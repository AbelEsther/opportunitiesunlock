import { createFileRoute, Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { currentWeek, sessionsLeft, weekTopics } from "@/lib/study/plan";
import { startQuiz } from "@/lib/study/session";
import { useDisplay, withExtraTime } from "@/lib/app/display";
import { useStudy } from "@/lib/study/store";
import { site } from "@/lib/site";

const title = `Weekly quiz | ${site.name}`;
const description = "A short quiz on the topics in your study plan this week.";

export const Route = createFileRoute("/weekly-quiz/$week")({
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
  component: WeeklyQuiz,
});

const QUESTIONS = 20;
const MINUTES = 15;

function WeeklyQuiz() {
  const study = useStudy();
  const minutes = withExtraTime(MINUTES, useDisplay());
  const week = Number(Route.useParams().week);
  const plan = study?.plan;
  const topics = plan ? weekTopics(plan, week) : [];
  const open = plan && topics.length > 0 && week <= currentWeek(plan, new Date());
  const left = plan ? sessionsLeft(plan, week) : 0;
  // A finished quiz stays readable, even if the student later unticks a session.
  const locked = left > 0 && !study?.sessions[`quiz:${week}`]?.finished;
  return (
    <StudyPage title={`Week ${Number.isInteger(week) ? week : ""} quiz`}>
      {!study ? (
        <Loading />
      ) : !open ? (
        <div>
          <p className="text-lg">
            This quiz is not open. Quizzes open when that week of your study plan begins.
          </p>
          <Link to="/study-plan" className={buttonClass("cta", "mt-6")}>
            Go to my study plan
          </Link>
        </div>
      ) : locked ? (
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">Finish this week’s study first</h2>
          <p className="mt-2 text-lg">
            You have {left} {left === 1 ? "session" : "sessions"} left in week {week}. Tick each one
            in your study plan when you finish it, and the quiz will open.
          </p>
          <Link to="/study-plan" className={buttonClass("cta", "mt-6")}>
            Go to my study plan
          </Link>
        </div>
      ) : (
        <TestPage
          key={week}
          study={study}
          testKey={`quiz:${week}`}
          subjects={[...new Set(topics.map((item) => item.subject))]}
          facts={[
            `There are up to ${QUESTIONS} questions, all from topics in week ${week} of your plan.`,
            `You have ${minutes} minutes. The clock stops if you leave the page.`,
            "Topics below 60% come back in next week's plan.",
          ]}
          startLabel="Start the quiz"
          create={(bank) => startQuiz(week, bank, topics, QUESTIONS, minutes, study.seen)}
          after={
            <Link to="/study-plan" className={buttonClass("cta")}>
              Back to my study plan
            </Link>
          }
        />
      )}
    </StudyPage>
  );
}
