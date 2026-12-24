import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { MenteeTutorUse } from "@/components/admin/TutorUse";
import { buttonClass } from "@/components/site/buttons";
import { SetUpGame } from "@/components/games/SetUpGame";
import { CreateQuizHere, ScheduleClassHere } from "@/components/live/HostTools";
import { endsWhen } from "@/components/study/WeekReminder";
import { Loading } from "@/components/study/StudyPage";
import type { DashboardSection } from "@/lib/account/dashboard-sections";
import { useLiveLists } from "@/lib/live/api";
import { classPhase } from "@/lib/live/time";
import { site } from "@/lib/site";
import { isBehind, usePlans } from "@/lib/account/mentor-plans";
import { numberOf } from "@/lib/account/number";
import type { Account } from "@/lib/account/use-account";
import { useMySchool } from "@/lib/account/school";
import type { Tables } from "@/integrations/supabase/types";

import { ApplicationReceived } from "./MentorApplication";
import { Incoming } from "./Incoming";
import { MentorAsks } from "./MentorAsks";
import { MentorStudents, useMyStudents } from "./MentorStudents";
import { MyMessages } from "./MyMessages";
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
      {section === "details" || section === "profile" ? (
        <Settings
          account={account}
          title="My details"
          more={[
            ...(teaches ? [["School", teaches.name] as const] : []),
            ...(mentor.bio ? [["Introduction", mentor.bio] as const] : []),
          ]}
        />
      ) : section === "messages" ? (
        <MyMessages who={mentor.user_id} side="mentor" grouped={teaches !== null} />
      ) : notice ? (
        notice
      ) : section === "schedule" ? (
        <ScheduleClassHere />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "game" ? (
        <SetUpGame />
      ) : section === "ask" ? (
        <MentorAsks id={mentor.user_id} />
      ) : section === "tutor" ? (
        <MenteeTutorUse id={mentor.user_id} />
      ) : section === "plans" ? (
        <MentorStudents id={mentor.user_id} grouped={teaches !== null} view="plan" />
      ) : section === "students" ? (
        <>
          <Incoming id={mentor.user_id} kind="mentor" />
          <MentorStudents id={mentor.user_id} grouped={teaches !== null} />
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
    return <ApplicationReceived />;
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
      <p className="mt-2 text-lg">
        Your group is <strong>{school ?? site.owner}</strong>.
      </p>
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
            Give this to students you want to help. They enter it under My mentor. An administrator
            of your group checks each request, then it comes here for you to accept or decline.
            {school ? " They must join your school first." : ""}
          </p>
        </div>
      ) : null}
    </section>
  );
}
