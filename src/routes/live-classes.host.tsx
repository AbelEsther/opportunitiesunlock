import { createFileRoute, Link } from "@tanstack/react-router";

import { ClassForm } from "@/components/live/ClassForm";
import { ListState } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { isHost, useLive, useLiveLists } from "@/lib/live/api";
import type { HostClass, People } from "@/lib/live/types";
import { site } from "@/lib/site";

type Search = {
  id?: string | undefined;
  request?: string | undefined;
  subject?: string | undefined;
  topic?: string | undefined;
};
const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

const title = `Schedule a class | ${site.name}`;
const description = "For mentors and administrators: schedule a live class.";

export const Route = createFileRoute("/live-classes/host")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    id: text(search["id"]),
    request: text(search["request"]),
    subject: text(search["subject"]),
    topic: text(search["topic"]),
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
  const old = useLive<HostClass>(
    "class_for_host",
    { p_id: search.id },
    { who: lists.who, enabled: host && Boolean(search.id) },
  );
  return (
    <StudyPage title={search.id ? "Change this class" : "Schedule a class"}>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Live classes" />
      ) : !host || old.isError || people.isError ? (
        <div>
          <p className="text-lg">
            {host
              ? "We could not open this class. Check your connection, then try again."
              : "Only approved mentors and administrators can schedule a class."}
          </p>
          <Link to="/live-classes" className={buttonClass("cta", "mt-6")}>
            Go to live classes
          </Link>
        </div>
      ) : !people.data || (search.id && !old.data) ? (
        <Loading />
      ) : (
        <ClassForm
          key={search.id ?? "new"}
          admin={lists.role === "admin"}
          people={people.data}
          quizzes={lists.quizzes.filter((quiz) => quiz.mine && quiz.status !== "cancelled")}
          old={old.data ?? null}
          start={search}
        />
      )}
    </StudyPage>
  );
}
