import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { isHost, isWide, useLive, useLiveLists } from "@/lib/live/api";
import type { HostClass, People } from "@/lib/live/types";

import { ClassForm } from "./ClassForm";
import { ListState } from "./parts";

export type ClassSearch = {
  id?: string | undefined;
  request?: string | undefined;
  subject?: string | undefined;
  topic?: string | undefined;
};

/** The form for a live class, on its own page and inside the dashboards. */
export function ScheduleClass({
  search = {},
  onSaved,
}: {
  search?: ClassSearch | undefined;
  /** Without this, saving opens the class. */
  onSaved?: ((id: string) => void) | undefined;
}) {
  const lists = useLiveLists();
  const host = lists.status === "ready" && isHost(lists.role);
  const school = lists.account.status === "school" ? lists.account.school.name : undefined;
  const people = useLive<People>("people", {}, { who: lists.who, enabled: host });
  const old = useLive<HostClass>(
    "class_for_host",
    { p_id: search.id },
    { who: lists.who, enabled: host && Boolean(search.id) },
  );
  return (
    <>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Live classes" />
      ) : !host || old.isError || people.isError ? (
        <div>
          <p className="text-lg">
            {host
              ? "We could not open this class. Check your connection, then try again."
              : "Only approved mentors, schools and administrators can schedule a class."}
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
          admin={isWide(lists.role)}
          {...(school ? { school } : {})}
          people={people.data}
          quizzes={lists.quizzes.filter((quiz) => quiz.mine && quiz.status !== "cancelled")}
          old={old.data ?? null}
          start={search}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
