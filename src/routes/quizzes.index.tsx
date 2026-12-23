import { createFileRoute, Link } from "@tanstack/react-router";

import { LiveNotices, Section, textLink } from "@/components/live/parts";
import { QuickQuizForm } from "@/components/live/QuickQuizForm";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { currentWeek, sessionsLeft } from "@/lib/study/plan";
import { useStudy, type StudyState } from "@/lib/study/store";

const title = `Quizzes | ${site.name}`;
const description = "Quick JAMB quizzes on the topics you choose, and end-of-week quizzes.";

export const Route = createFileRoute("/quizzes/")({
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
  component: Quizzes,
});

function Quizzes() {
  const study = useStudy();
  return (
    <StudyPage title={site.quizzesLabel} intro="Test yourself on a few topics in a few minutes.">
      <LiveNotices />
      {study ? (
        <div className="grid gap-16">
          <Section id="quick" title="Quick quiz">
            <QuickQuizForm study={study} />
          </Section>
          <Weekly study={study} />
          <p className="max-w-2xl text-lg">
            Has your mentor set a quiz? Find it in{" "}
            <Link to="/live-quizzes" className={textLink}>
              {site.liveQuizzesLabel}
            </Link>
            , under {site.classesLabel} in the menu. You need to log in.
          </p>
        </div>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}

function Weekly({ study }: { study: StudyState }) {
  const { plan } = study;
  const week = plan ? currentWeek(plan, new Date()) : 0;
  const left = plan ? sessionsLeft(plan, week) : 0;
  const session = study.sessions[`quiz:${week}`];
  const locked = left > 0 && !session?.finished;
  return (
    <section
      aria-labelledby="weekly"
      className="flex flex-col gap-6 rounded-2xl bg-tint px-6 py-8 sm:px-8 md:flex-row md:items-center md:justify-between"
    >
      <div>
        <h2 id="weekly" className="text-3xl font-bold">
          {plan ? `Week ${week} quiz` : "End-of-week quiz"}
        </h2>
        <p className="mt-2 max-w-xl text-lg">
          {plan
            ? locked
              ? `Finish and tick the ${left} ${left === 1 ? "session" : "sessions"} left in this week of your study plan to open it.`
              : "20 questions on the topics in your study plan this week."
            : "Every week of your study plan ends with 20 questions on that week’s topics. Make a plan to start."}
        </p>
      </div>
      {locked ? (
        <Link to="/study-plan" className={buttonClass("cta", "shrink-0")}>
          Go to my study plan
        </Link>
      ) : plan ? (
        <Link
          to="/weekly-quiz/$week"
          params={{ week: String(week) }}
          className={buttonClass("cta", "shrink-0")}
        >
          {session ? "Open the quiz" : "Take the quiz"}
        </Link>
      ) : (
        <Link
          to={study.setup ? "/readiness-test" : "/get-started"}
          className={buttonClass("cta", "shrink-0")}
        >
          {site.readinessLabel}
        </Link>
      )}
    </section>
  );
}
