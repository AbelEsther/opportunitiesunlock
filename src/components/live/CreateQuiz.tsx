import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { isHost, isWide, useLive, useLiveLists } from "@/lib/live/api";
import { endOf } from "@/lib/live/time";
import type { HostClass, HostQuiz, People } from "@/lib/live/types";

import { call as callAny } from "@/lib/study/sync";

import { ListState, RoleNote } from "./parts";
import { QuizForm } from "./QuizForm";

/** `copy` starts a new quiz from an old one. `week` also moves it on a week with fresh questions. */
export type QuizSearch = {
  id?: string | undefined;
  copy?: string | undefined;
  week?: string | undefined;
  /** The class this quiz is for. The form starts with its subject, students and time. */
  for?: string | undefined;
};

const DAY = 24 * 60 * 60_000;
/** An empty quiz for a class: open for a day from the end of the class, or from now if that has passed. */
const quizFor = (lesson: HostClass, wide: boolean): HostQuiz => {
  const opens = Math.max(endOf(lesson), Math.ceil(Date.now() / 300_000) * 300_000);
  // A mentor who teaches someone else’s class can only set quizzes for their own students.
  const own = wide || !(lesson.by_ou || lesson.school_id);
  return {
    id: "",
    title: `${lesson.title} quiz`.slice(0, 120),
    subject: lesson.subject,
    minutes: 15,
    opens_at: new Date(opens).toISOString(),
    closes_at: new Date(opens + DAY).toISOString(),
    audience: own ? lesson.audience : "mentees",
    by_ou: lesson.by_ou,
    host_name: lesson.host_name,
    status: "draft",
    right: null,
    leaderboard: false,
    feedback: null,
    questions: [],
    locked: false,
    students: own ? lesson.students : [],
    results: [],
    missed: [],
  };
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
  const lesson = useLive<HostClass>(
    "class_for_host",
    { p_id: search.for },
    { who: lists.who, enabled: host && Boolean(search.for) },
  );
  const queries = useQueryClient();
  const navigate = useNavigate();
  const start = search.for && lesson.data ? quizFor(lesson.data, isWide(lists.role)) : null;
  const saved = async (id: string) => {
    // If only this fails, the quiz is safe, and can be chosen under “Change this class”.
    await callAny("set_class_quiz", { p_id: search.for, p_quiz: id }).catch(() => undefined);
    await queries.invalidateQueries({ queryKey: ["live"] });
    if (onSaved) onSaved(id);
    else await navigate({ to: "/live-quizzes/$id", params: { id } });
  };
  return (
    <>
      {start ? (
        <p className="mb-8 max-w-2xl rounded-2xl bg-tint px-5 py-4 text-lg">
          This quiz is for your class <strong>{lesson.data?.title}</strong>. It opens when the class
          ends. You can change anything below.
        </p>
      ) : null}
      {lists.role === "visitor" ? (
        <RoleNote role={lists.role} what="live quizzes" />
      ) : lists.status !== "ready" ? (
        <ListState lists={lists} what="Live quizzes" />
      ) : !host || old.isError || lesson.isError || people.isError ? (
        <div>
          <p className="text-lg">
            {host
              ? "We could not open this. Check your connection, then try again."
              : "Only approved mentors, schools and administrators can create a live quiz."}
          </p>
          <Link to="/live-quizzes" className={buttonClass("cta", "mt-6")}>
            Go to live quizzes
          </Link>
        </div>
      ) : !people.data || (from && !old.data) || (search.for && !start) ? (
        <Loading />
      ) : (
        <QuizForm
          key={JSON.stringify(search)}
          admin={isWide(lists.role)}
          {...(school ? { school } : {})}
          people={people.data}
          old={old.data ?? start}
          onSaved={start ? (id) => void saved(id) : onSaved}
          mode={search.id ? "edit" : search.week ? "week" : search.copy ? "copy" : "new"}
        />
      )}
    </>
  );
}
