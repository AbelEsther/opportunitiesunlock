import { createFileRoute, Link } from "@tanstack/react-router";

import { ListState, RoleNote } from "@/components/live/parts";
import { QuizForm } from "@/components/live/QuizForm";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { isHost, useLive, useLiveLists } from "@/lib/live/api";
import type { HostQuiz, People } from "@/lib/live/types";
import { site } from "@/lib/site";

/** `copy` starts a new quiz from an old one. `week` also moves it on a week with fresh questions. */
type Search = { id?: string | undefined; copy?: string | undefined; week?: string | undefined };
const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

const title = `Create a live quiz | ${site.name}`;
const description = "For mentors and administrators: create a live quiz.";

export const Route = createFileRoute("/live-quizzes/host")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    id: text(search["id"]),
    copy: text(search["copy"]),
    week: text(search["week"]),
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
  component: HostPage,
});

function HostPage() {
  const search = Route.useSearch();
  const lists = useLiveLists();
  const host = lists.status === "ready" && isHost(lists.role);
  const people = useLive<People>("people", {}, { who: lists.who, enabled: host });
  const from = search.id ?? search.copy ?? search.week;
  const old = useLive<HostQuiz>(
    "quiz_for_host",
    { p_id: from },
    { who: lists.who, enabled: host && Boolean(from) },
  );
  return (
    <StudyPage title={search.id ? "Change this quiz" : "Create a live quiz"}>
      {lists.role === "visitor" ? (
        <RoleNote role={lists.role} what="live quizzes" />
      ) : lists.status !== "ready" ? (
        <ListState lists={lists} what="Live quizzes" />
      ) : !host || old.isError || people.isError ? (
        <div>
          <p className="text-lg">
            {host
              ? "We could not open this quiz. Check your connection, then try again."
              : "Only approved mentors and administrators can create a live quiz."}
          </p>
          <Link to="/live-quizzes" className={buttonClass("cta", "mt-6")}>
            Go to live quizzes
          </Link>
        </div>
      ) : !people.data || (from && !old.data) ? (
        <Loading />
      ) : (
        <QuizForm
          key={JSON.stringify(search)}
          admin={lists.role === "admin"}
          people={people.data}
          old={old.data ?? null}
          mode={search.id ? "edit" : search.week ? "week" : search.copy ? "copy" : "new"}
        />
      )}
    </StudyPage>
  );
}
