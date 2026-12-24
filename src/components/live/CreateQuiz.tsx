import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { isHost, isWide, useLive, useLiveLists } from "@/lib/live/api";
import type { HostQuiz, People } from "@/lib/live/types";

import { ListState, RoleNote } from "./parts";
import { QuizForm } from "./QuizForm";

/** `copy` starts a new quiz from an old one. `week` also moves it on a week with fresh questions. */
export type QuizSearch = {
  id?: string | undefined;
  copy?: string | undefined;
  week?: string | undefined;
};

/** The form for a live quiz, on its own page and inside the dashboards. */
export function CreateQuiz({
  search = {},
  onSaved,
}: {
  search?: QuizSearch;
  /** Without this, saving opens the quiz. */
  onSaved?: ((id: string) => void) | undefined;
}) {
  const lists = useLiveLists();
  const host = lists.status === "ready" && isHost(lists.role);
  const school = lists.account.status === "school" ? lists.account.school.name : undefined;
  const people = useLive<People>("people", {}, { who: lists.who, enabled: host });
  const from = search.id ?? search.copy ?? search.week;
  const old = useLive<HostQuiz>(
    "quiz_for_host",
    { p_id: from },
    { who: lists.who, enabled: host && Boolean(from) },
  );
  return (
    <>
      {lists.role === "visitor" ? (
        <RoleNote role={lists.role} what="live quizzes" />
      ) : lists.status !== "ready" ? (
        <ListState lists={lists} what="Live quizzes" />
      ) : !host || old.isError || people.isError ? (
        <div>
          <p className="text-lg">
            {host
              ? "We could not open this quiz. Check your connection, then try again."
              : "Only approved mentors, schools and administrators can create a live quiz."}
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
          admin={isWide(lists.role)}
          {...(school ? { school } : {})}
          people={people.data}
          old={old.data ?? null}
          onSaved={onSaved}
          mode={search.id ? "edit" : search.week ? "week" : search.copy ? "copy" : "new"}
        />
      )}
    </>
  );
}
