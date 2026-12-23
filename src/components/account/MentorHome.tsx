import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Bell } from "lucide-react";

import { buttonClass } from "@/components/site/buttons";
import { SetUpGame } from "@/components/games/SetUpGame";
import { CreateQuizHere, ScheduleClassHere } from "@/components/live/HostTools";
import { ContactForm } from "@/components/site/ContactForm";
import { endsWhen } from "@/components/study/WeekReminder";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { DashboardSection } from "@/lib/account/dashboard-sections";
import { useLive, useLiveLists } from "@/lib/live/api";
import { classPhase } from "@/lib/live/time";
import { site } from "@/lib/site";
import { isBehind, usePlans, type StudentPlan } from "@/lib/account/mentor-plans";
import { numberOf } from "@/lib/account/number";
import type { Account } from "@/lib/account/use-account";
import { useMySchool } from "@/lib/account/school";
import type { MenteeProgress } from "@/lib/live/types";
import { nameOf } from "@/lib/study/progress";
import { percent, weakTopics, type Result, type TopicScore } from "@/lib/study/session";
import type { Tables } from "@/integrations/supabase/types";

import { Details } from "./Details";
import { Incoming } from "./Incoming";
import { Settings } from "./Settings";

export function MentorHome({
  account,
  section,
}: {
  account: Extract<Account, { status: "mentor" }>;
  section: DashboardSection;
}) {
  const { mentor } = account;
  const query = useMySchool(mentor.user_id);
  if (query.isPending) return <Loading />;
  const teaches = query.data?.teacher_status ? query.data : null;
  const notice = teaches ? teacherNotice(mentor, teaches) : applicationNotice(mentor);
  return (
    <>
      {section === "details" ? (
        <Details
          rows={[
            ...(numberOf(mentor) ? [["Mentor number", numberOf(mentor)!] as const] : []),
            ["Name", mentor.full_name],
            ["Subjects", mentor.subjects.join(", ")],
            ...(teaches ? [["School", teaches.name] as const] : []),
            ...(mentor.bio ? [["Introduction", mentor.bio] as const] : []),
          ]}
        />
      ) : section === "profile" ? (
        <>
          <h2 className="mb-8 text-3xl font-bold">{site.settingsLabel}</h2>
          <Settings account={account} />
        </>
      ) : section === "contact" ? (
        <>
          <h2 className="mb-6 text-3xl font-bold">{site.contactLabel}</h2>
          <div className="max-w-2xl text-lg">
            <ContactForm />
          </div>
        </>
      ) : notice ? (
        notice
      ) : section === "schedule" ? (
        <ScheduleClassHere />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "game" ? (
        <SetUpGame />
      ) : section === "students" ? (
        <>
          <Incoming id={mentor.user_id} kind="mentor" />
          <Students id={mentor.user_id} />
        </>
      ) : (
        <Overview mentor={mentor} school={teaches?.name} />
      )}
    </>
  );
}

type School = NonNullable<ReturnType<typeof useMySchool>["data"]>;

/** Why a school's teacher cannot work with students yet, or null if they can. */
function teacherNotice(mentor: Tables<"mentors">, school: School) {
  const text =
    mentor.status === "declined" || school.teacher_status === "removed"
      ? `You are no longer a teacher for ${school.name} here. Ask the school if you think this is a mistake.`
      : school.school_status !== "active"
        ? `${school.name}’s account is paused, so you cannot see your students right now.`
        : school.teacher_status === "pending"
          ? `${school.name} has not approved you yet. Ask them to log in and approve you. You cannot see any students until then.`
          : null;
  return text ? <p className="max-w-2xl text-lg">{text}</p> : null;
}

function applicationNotice(mentor: Tables<"mentors">) {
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
  return null;
}

const cardClass = "block h-full rounded-2xl border bg-tint p-5 hover:border-foreground";

function Card({ label, value }: { label: string; value: number }) {
  return (
    <>
      <span className="block font-semibold">{label}</span>
      <span className="mt-2 block font-display text-3xl font-bold">{value}</span>
    </>
  );
}

/** The numbers first. Each one opens its own page. */
function Overview({ mentor, school }: { mentor: Tables<"mentors">; school: string | undefined }) {
  const id = mentor.user_id;
  // Missing until docs/database/find-school-and-mentor.sql is applied.
  const code = (mentor as { mentor_code?: string }).mentor_code;
  const number = numberOf(mentor);
  const students = useMyStudents(id);
  const { classes, quizzes, status } = useLiveLists();
  const behind = (usePlans(id).data ?? []).filter(isBehind).flatMap((plan) => {
    const student = students.data?.find(({ user_id }) => user_id === plan.student_id);
    return student ? [{ plan, name: student.preferred_name }] : [];
  });
  const now = Date.now();
  const coming = classes.filter((item) => !item.cancelled && classPhase(item, now) !== "over");
  const open = quizzes.filter(
    (quiz) => quiz.status === "published" && new Date(quiz.closes_at).getTime() > now,
  );
  return (
    <section>
      <h2 className="text-3xl font-bold">Overview</h2>
      {number ? (
        <p className="mt-2 text-lg">
          Your mentor number is <strong>{number}</strong>.
        </p>
      ) : null}
      {school ? <p className="mt-2 text-lg font-semibold">You are a teacher at {school}.</p> : null}
      <div className="mt-6">
        <Incoming id={id} kind="mentor" />
      </div>
      {behind.length ? (
        <section
          aria-label="Student reminders"
          className="mt-6 rounded-2xl border-2 border-foreground px-5 py-4"
        >
          <h3 className="flex items-center gap-2 text-xl font-bold">
            <Bell className="size-5 shrink-0" aria-hidden="true" />
            Study weeks about to end
          </h3>
          <ul className="mt-2 divide-y">
            {behind.map(({ name, plan }) => (
              <li key={plan.student_id} className="break-words py-2.5">
                <strong>{name}</strong> has {plan.week_total - plan.week_done} of {plan.week_total}{" "}
                sessions left in week {plan.week}, which ends {endsWhen(plan.days_left ?? 0)}.
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ul className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-3">
        {students.data ? (
          <li>
            <Link
              to="/dashboard"
              search={{ section: "students" }}
              resetScroll={false}
              className={cardClass}
            >
              <Card label="My students" value={students.data.length} />
            </Link>
          </li>
        ) : null}
        {status === "ready" ? (
          <>
            <li>
              <Link to="/live-classes" className={cardClass}>
                <Card label="Upcoming classes" value={coming.length} />
              </Link>
            </li>
            <li>
              <Link to="/live-quizzes" className={cardClass}>
                <Card label="Current quizzes" value={open.length} />
              </Link>
            </li>
          </>
        ) : null}
      </ul>
      {students.isError ? (
        <p className="mt-4 text-lg">We could not load your students. Check your connection.</p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/dashboard" search={{ section: "schedule" }} className={buttonClass("cta")}>
          Schedule a class
        </Link>
        <Link to="/dashboard" search={{ section: "quiz" }} className={buttonClass("outline")}>
          Create a live quiz
        </Link>
      </div>
      {code ? (
        <div className="mt-10 max-w-2xl rounded-2xl bg-tint p-5">
          <h3 className="text-xl font-bold">Your mentor code</h3>
          <p className="mt-2 break-all font-mono text-2xl font-bold tracking-wide">{code}</p>
          <p className="mt-2">
            Give this to students you want to help. They enter it under My mentor, and you accept
            them here.{school ? " They must join your school first." : ""}
          </p>
        </div>
      ) : null}
    </section>
  );
}

const useMyStudents = (id: string) =>
  useQuery({
    queryKey: ["account", "mentor-students", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        // Everything, because asking for a number by name fails until member-numbers.sql is applied.
        .select("*")
        .eq("mentor_id", id)
        .order("preferred_name");
      if (error) throw error;
      return data;
    },
  });

function Students({ id }: { id: string }) {
  const query = useMyStudents(id);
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
  const plans = usePlans(id);
  if (query.isError) return <p className="text-lg">We could not load your students. Try again.</p>;
  if (!query.data) return <Loading />;
  return (
    <section>
      <h2 className="text-3xl font-bold">My students</h2>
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
                {numberOf(student) ? `Student ${numberOf(student)}. ` : ""}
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
          {isBehind(plan) ? (
            <strong> This week ends {endsWhen(plan.days_left ?? 0)}.</strong>
          ) : null}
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
