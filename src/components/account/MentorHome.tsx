import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { useLive } from "@/lib/live/api";
import { useMySchool } from "@/lib/account/school";
import type { MenteeProgress } from "@/lib/live/types";
import { nameOf } from "@/lib/study/progress";
import { percent, weakTopics, type Result, type TopicScore } from "@/lib/study/session";
import { call } from "@/lib/study/sync";
import type { Tables } from "@/integrations/supabase/types";

export function MentorHome({ mentor }: { mentor: Tables<"mentors"> }) {
  const query = useMySchool(mentor.user_id);
  if (query.isPending) return <Loading />;
  const school = query.data;
  if (school?.teacher_status) {
    const text =
      mentor.status === "declined" || school.teacher_status === "removed"
        ? `You are no longer a teacher for ${school.name} here. Ask the school if you think this is a mistake.`
        : school.school_status !== "active"
          ? `${school.name}’s account is paused, so you cannot see your students right now.`
          : school.teacher_status === "pending"
            ? `${school.name} has not approved you yet. Ask them to log in and approve you. You cannot see any students until then.`
            : null;
    if (text) return <p className="max-w-2xl text-lg">{text}</p>;
    return (
      <>
        <p className="mb-6 text-lg font-semibold">You are a teacher at {school.name}.</p>
        <Students id={mentor.user_id} />
      </>
    );
  }
  if (mentor.status === "pending") {
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">We are reviewing your application</h2>
        <p className="mt-3">
          Thank you for offering to help. An administrator will read it, and the result will appear
          on this page. You cannot see any students until then.
        </p>
      </div>
    );
  }
  if (mentor.status === "declined") {
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">We cannot accept your application this time</h2>
        {mentor.review_note ? <p className="mt-3">{mentor.review_note}</p> : null}
        <p className="mt-3">Thank you for taking the time to apply.</p>
      </div>
    );
  }
  return <Students id={mentor.user_id} />;
}

function Students({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["account", "mentor-students", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("user_id, preferred_name, subjects, exam_year")
        .eq("mentor_id", id)
        .order("preferred_name");
      if (error) throw error;
      return data;
    },
  });
  // Missing until the live quizzes and classes are switched on, so no error is shown for it.
  const live = useLive<MenteeProgress[]>("mentee_progress", {}, { who: id });
  const results = useQuery({
    queryKey: ["account", "mentor-results", id],
    enabled: (query.data?.length ?? 0) > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_results")
        .select("id, student_id, kind, week, subjects, topics, right, total, taken_at")
        .in("student_id", query.data?.map((student) => student.user_id) ?? [])
        .order("taken_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  // Missing until docs/database/study-progress.sql is applied, so no error is shown for it.
  const plans = useQuery({
    queryKey: ["account", "mentor-plans", id],
    retry: false,
    queryFn: () => call<StudentPlan[]>("mentor_plans"),
  });
  if (query.isError) return <p className="text-lg">We could not load your students. Try again.</p>;
  if (!query.data) return <Loading />;
  return (
    <section>
      <div className="mb-10 flex flex-wrap gap-3">
        <Link to="/live-classes/host" className={buttonClass("cta")}>
          Schedule a class
        </Link>
        <Link to="/live-quizzes/host" className={buttonClass("cta")}>
          Create a live quiz
        </Link>
        <Link to="/live-classes" className={buttonClass("outline")}>
          Your classes
        </Link>
        <Link to="/live-quizzes" className={buttonClass("outline")}>
          Your quizzes
        </Link>
      </div>
      <h2 className="text-2xl font-bold">Your students</h2>
      {query.data.length === 0 ? (
        <p className="mt-3 text-lg">
          You are approved. You will see your students here once they are linked with you.
        </p>
      ) : (
        <ul className="mt-4 max-w-3xl divide-y border-y">
          {query.data.map((student) => (
            <li key={student.user_id} className="py-4">
              <p className="font-display text-xl font-bold">{student.preferred_name}</p>
              <p className="text-muted-foreground">
                {student.subjects.join(", ")}. Exam year {student.exam_year}.
              </p>
              {results.data ? (
                <OwnWork
                  results={results.data.filter((row) => row.student_id === student.user_id)}
                  plan={plans.data?.find((row) => row.student_id === student.user_id)}
                />
              ) : (
                <p className="mt-2">
                  {results.isError ? "We could not load their scores." : "Loading scores…"}
                </p>
              )}
              <Live row={live.data?.find(({ id }) => id === student.user_id)} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 max-w-2xl text-muted-foreground">
        A student’s own scores appear here after they log in and study. Messages between you and
        your students are not connected yet.
      </p>
    </section>
  );
}

type StudentPlan = {
  student_id: string;
  week: number;
  weeks: number;
  week_done: number;
  week_total: number;
  done: number;
  total: number;
  updated_at: string;
};
type SavedResult = Pick<
  Tables<"study_results">,
  "id" | "student_id" | "kind" | "week" | "subjects" | "topics" | "right" | "total" | "taken_at"
>;

/** What the student has done by themselves, newest first. */
function OwnWork({ results, plan }: { results: SavedResult[]; plan: StudentPlan | undefined }) {
  if (!results.length && !plan) return <p className="mt-2">No scores saved yet.</p>;
  const first = results.filter(({ kind }) => kind === "readiness").at(-1);
  const quizzes = results.filter(({ kind }) => kind === "quiz");
  const others = results.filter((row) => row !== first && row.kind !== "quiz").slice(0, 5);
  const weak = quizzes[0]
    ? weakTopics({ topics: quizzes[0].topics as TopicScore[] }).slice(0, 5)
    : [];
  const line = (row: SavedResult) => (
    <li key={row.id} className="break-words">
      {nameOf({ ...row, kind: row.kind as Result["kind"], topics: row.topics as TopicScore[] })},{" "}
      {format(parseISO(row.taken_at), "d MMM")}: <strong>{percent(row.right, row.total)}%</strong> (
      {row.right} of {row.total})
    </li>
  );
  return (
    <div className="mt-2">
      {plan ? (
        <p>
          Study plan: week {plan.week} of {plan.weeks}. This week,{" "}
          <strong>
            {plan.week_done} of {plan.week_total}
          </strong>{" "}
          sessions done. Overall, {percent(plan.done, plan.total)}%.
        </p>
      ) : null}
      {first ? <ul>{line(first)}</ul> : null}
      {quizzes.length ? <ul>{quizzes.slice(0, 5).map(line)}</ul> : null}
      {weak.length ? (
        <p className="break-words">
          Weak in the last weekly quiz:{" "}
          {weak.map(({ subject, topic }) => `${subject}, ${topic}`).join("; ")}.
        </p>
      ) : null}
      {others.length ? (
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary underline underline-offset-4">
            Other practice
          </summary>
          <ul>{others.map(line)}</ul>
        </details>
      ) : null}
    </div>
  );
}

/** Real activity only: nothing shows until the student has been invited to something. */
function Live({ row }: { row: MenteeProgress | undefined }) {
  if (!row || row.classes.total + row.quizzes.length === 0) return null;
  const missed = row.classes.total - row.classes.attended;
  return (
    <div className="mt-2">
      {row.classes.total ? (
        <p>
          Live classes: attended {row.classes.attended}, missed {missed}.
        </p>
      ) : null}
      {row.quizzes.slice(0, 3).map((quiz) => (
        <p key={quiz.title + quiz.closed} className="break-words">
          {quiz.title}:{" "}
          <strong>
            {quiz.right === null
              ? "quiz not completed"
              : `${percent(quiz.right, quiz.of)}% (${quiz.right} of ${quiz.of})`}
          </strong>
        </p>
      ))}
    </div>
  );
}
