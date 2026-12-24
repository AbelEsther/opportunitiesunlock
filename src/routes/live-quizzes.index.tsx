import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ListState, LiveNotices, RoleNote, Tabs } from "@/components/live/parts";
import { QuizList } from "@/components/live/QuizList";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { isHost, useLiveLists } from "@/lib/live/api";
import { quizPhase, useNow } from "@/lib/live/time";
import { site } from "@/lib/site";

const title = `Live quizzes | ${site.name}`;
const description =
  "JAMB quizzes hosted by your mentor or Opportunities Unlock. You need an account.";

export const Route = createFileRoute("/live-quizzes/")({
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
  component: LiveQuizzes,
});

function LiveQuizzes() {
  return (
    <StudyPage
      title={site.liveQuizzesLabel}
      intro="Quizzes hosted by your mentor or Opportunities Unlock. All times are Nigerian time (WAT)."
    >
      <LiveNotices />
      <Live />
    </StudyPage>
  );
}

type Tab = "Open now" | "Upcoming" | "Completed" | "Drafts";

function Live() {
  const lists = useLiveLists();
  const now = useNow();
  const [picked, setPicked] = useState<Tab | null>(null);
  const { role } = lists;
  const host = isHost(role);
  // An account comes first, whatever else is ready.
  if (role === "visitor") return <RoleNote role={role} what="live quizzes" />;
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
          ? "Your students take the same questions in a different order. They see their score when they finish, and the answers when the quiz closes."
          : "Your mentor, your school or Opportunities Unlock sets these. You get one try. You see your score and how you compare when you finish, and the answers when the quiz closes."}
      </p>
      {host ? (
        <Link to="/live-quizzes/host" className={buttonClass("cta", "mt-5")}>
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
