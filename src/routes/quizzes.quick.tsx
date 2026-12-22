import { createFileRoute, Link } from "@tanstack/react-router";

import { AddToPlan } from "@/components/live/AddToPlan";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { useDisplay, withExtraTime } from "@/lib/app/display";
import { site } from "@/lib/site";
import { startQuickQuiz, weakTopics } from "@/lib/study/session";
import { useStudy } from "@/lib/study/store";
import { findBySlug, findSubject } from "@/lib/study/subjects";

type Search = {
  subject?: string | undefined;
  topics?: string[] | undefined;
  count?: number | undefined;
};

const title = `Quick quiz | ${site.name}`;
const description = "A short JAMB quiz on the topics you choose.";

export const Route = createFileRoute("/quizzes/quick")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    subject: typeof search["subject"] === "string" ? search["subject"] : undefined,
    topics: Array.isArray(search["topics"])
      ? search["topics"].filter((topic): topic is string => typeof topic === "string")
      : undefined,
    count: [10, 20, 30].includes(Number(search["count"])) ? Number(search["count"]) : undefined,
  }),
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
  component: QuickQuiz,
});

function QuickQuiz() {
  const study = useStudy();
  const display = useDisplay();
  const search = Route.useSearch();
  const session = study?.sessions["quick"];
  // A quiz already under way keeps its own subject.
  const subject = session
    ? findSubject(session.items[0]?.subject ?? "")
    : findBySlug(search.subject ?? "");
  const topics = subject?.topics.filter((topic) => search.topics?.includes(topic)) ?? [];
  const chosen = topics.length ? topics : (subject?.topics ?? []);
  const count = search.count ?? session?.items.length ?? 10;
  const minutes = withExtraTime(Math.ceil(count * 0.75), display);
  const last = study?.results.filter(({ kind }) => kind === "quick").at(-1);
  const weak = last ? weakTopics(last).map(({ subject, topic }) => ({ subject, topic })) : [];
  return (
    <StudyPage title={subject ? `${subject.name} quiz` : "Quick quiz"}>
      {!study ? (
        <Loading />
      ) : !subject ? (
        <div>
          <p className="text-lg">Choose a subject and topics to start.</p>
          <Link to="/quizzes" className={buttonClass("cta", "mt-6")}>
            Go to quizzes
          </Link>
        </div>
      ) : (
        <TestPage
          key={subject.slug}
          study={study}
          testKey="quick"
          subjects={[subject.name]}
          facts={[
            `There are up to ${count} questions, on ${topics.length ? topics.join(", ") : "all topics"}.`,
            `You have ${minutes} minutes. The clock stops if you leave the page.`,
            "The questions change each time, and new ones come first.",
          ]}
          startLabel="Start the quiz"
          create={(bank) => startQuickQuiz(bank, subject.name, chosen, count, minutes, study.seen)}
          after={
            <>
              {weak.length ? <AddToPlan topics={weak} /> : null}
              <Link to="/quizzes" className={buttonClass("outline")}>
                Choose other topics
              </Link>
            </>
          }
        />
      )}
    </StudyPage>
  );
}
