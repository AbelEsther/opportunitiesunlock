import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ListState, LiveNotices, RoleNote, Section, Tabs } from "@/components/live/parts";
import { QuickQuizForm } from "@/components/live/QuickQuizForm";
import { QuizList } from "@/components/live/QuizList";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { isHost, useLiveLists } from "@/lib/live/api";
import { quizPhase, useNow } from "@/lib/live/time";
import { site } from "@/lib/site";
import { currentWeek } from "@/lib/study/plan";
import { useStudy, type StudyState } from "@/lib/study/store";

const title = `Quizzes | ${site.name}`;
const description =
  "Quick JAMB quizzes on the topics you choose, and live quizzes hosted by mentors.";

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
    <StudyPage
      title={site.quizzesLabel}
      intro="Test yourself on a few topics in a few minutes, or join a live quiz from your mentor."
    >
      <LiveNotices />
      {study ? (
        <div className="grid gap-16">
          <Section id="quick" title="Quick quiz">
            <QuickQuizForm study={study} />
          </Section>
          <Weekly study={study} />
          <Section id="live" title="Live quizzes">
            <Live />
          </Section>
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
            ? "20 questions on the topics in your study plan this week."
            : "Every week of your study plan ends with 20 questions on that week’s topics. Make a plan to start."}
        </p>
      </div>
      {plan ? (
        <Link
          to="/weekly-quiz/$week"
          params={{ week: String(week) }}
          className={buttonClass("cta", "shrink-0")}
        >
          {study.sessions[`quiz:${week}`] ? "Open the quiz" : "Take the quiz"}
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

type Tab = "Open now" | "Upcoming" | "Completed" | "Drafts";

function Live() {
  const lists = useLiveLists();
  const now = useNow();
  const [picked, setPicked] = useState<Tab | null>(null);
  const { role } = lists;
  const host = isHost(role);
  if (lists.status !== "ready") return <ListState lists={lists} what="Live quizzes" />;
  if (role !== "student" && !host) return <RoleNote role={role} what="live quizzes" />;

  const groups: Record<Tab, typeof lists.quizzes> = {
    "Open now": [],
    Upcoming: [],
    Completed: [],
    Drafts: [],
  };
  for (const quiz of lists.quizzes) {
    const phase = quizPhase(quiz, now);
    if (quiz.status === "draft") groups.Drafts.push(quiz);
    else if (phase === "closed" || quiz.status === "cancelled" || (quiz.finished && !quiz.mine))
      groups.Completed.push(quiz);
    else if (phase === "open") groups["Open now"].push(quiz);
    else groups.Upcoming.unshift(quiz);
  }
  const names: Tab[] = [
    "Open now",
    "Upcoming",
    "Completed",
    ...(host ? (["Drafts"] as const) : []),
  ];
  const tab = picked ?? names.find((name) => groups[name].length) ?? "Open now";
  return (
    <div>
      <p className="max-w-2xl text-lg">
        {host
          ? "Your students take the same questions in a different order. Scores appear when the quiz closes."
          : "Your mentor or Opportunities Unlock sets these. You get one try, and your result appears when the quiz closes."}
      </p>
      {host ? (
        <Link to="/quizzes/host" className={buttonClass("cta", "mt-5")}>
          Create a live quiz
        </Link>
      ) : null}
      <div className="mt-6">
        <Tabs
          label="Live quizzes"
          tabs={names.map((name) => [name, groups[name].length] as const)}
          chosen={tab}
          onChoose={setPicked}
        />
      </div>
      <div className="mt-6">
        {groups[tab].length ? (
          <QuizList items={groups[tab]} now={now} />
        ) : (
          <p className="text-lg">
            {
              {
                "Open now": "No live quiz is open right now.",
                Upcoming: "No live quiz is coming up yet.",
                Completed: "Finished live quizzes will appear here.",
                Drafts: "You have no drafts.",
              }[tab]
            }
          </p>
        )}
      </div>
    </div>
  );
}
