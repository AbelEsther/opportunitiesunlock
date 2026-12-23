import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { ClaimWork, SavedWhere } from "@/components/study/SavedWhere";
import { WeekReminder } from "@/components/study/WeekReminder";
import { site } from "@/lib/site";
import { currentWeek, sessionsLeft, toDay } from "@/lib/study/plan";
import { nameOf, nextSession, openTest, startingPoint } from "@/lib/study/progress";
import { percent } from "@/lib/study/session";
import { useStudy, type StudyState } from "@/lib/study/store";

/** The four boxes on a student's dashboard. Each shows their own work and opens its page. */
export function StudentBoxes() {
  const study = useStudy();
  if (!study) return null;
  return (
    <div className="mb-10">
      <WeekReminder />
      <ClaimWork />
      <section aria-label="Your work" className="grid gap-4 sm:grid-cols-2">
        <PlanBox study={study} />
        <PlanningBox study={study} />
        <PracticeBox study={study} />
        <ProgressBox study={study} />
      </section>
      <div className="mt-5">
        <SavedWhere />
      </div>
    </div>
  );
}

function Box({
  title,
  action,
  bar,
  children,
  to,
  month,
}: {
  title: string;
  action: string;
  /** Out of 100. */
  bar?: number;
  children: ReactNode;
  to: "/study-plan" | "/practice" | "/my-progress" | "/readiness-test" | "/get-started";
  /** Opens the study plan on its calendar. */
  month?: boolean;
}) {
  return (
    <Link
      to={to}
      {...(month ? { search: { view: "month" as const } } : {})}
      className="group flex flex-col rounded-2xl border bg-tint p-5 hover:border-foreground"
    >
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-2 grow break-words">{children}</div>
      {bar === undefined ? null : (
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-background" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${bar}%` }} />
        </div>
      )}
      <span className="mt-4 inline-flex items-center gap-2 font-semibold text-primary group-hover:underline group-hover:underline-offset-4">
        {action}
        <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
      </span>
    </Link>
  );
}

function PlanBox({ study }: { study: StudyState }) {
  const { plan, setup, sessions } = study;
  if (!plan)
    return (
      <Box
        title={site.planLabel}
        to={setup ? "/readiness-test" : "/get-started"}
        action={sessions["readiness"] ? "Continue the readiness test" : "Create my study plan"}
      >
        <p>Take the 40-question readiness test. Your plan is made from your results.</p>
      </Box>
    );
  const week = currentWeek(plan, new Date());
  const total = plan.slots.filter((slot) => slot.week === week).length;
  const done = total - sessionsLeft(plan, week);
  return (
    <Box
      title={site.planLabel}
      to="/study-plan"
      action="Open my study plan"
      bar={percent(done, total)}
    >
      <p>
        Week {week} of {plan.weeks}
      </p>
      <p className="mt-1 text-lg font-semibold">
        {total ? `${done} of ${total} sessions done this week` : "No sessions this week"}
      </p>
    </Box>
  );
}

function PlanningBox({ study: { plan } }: { study: StudyState }) {
  const today = new Date();
  const next = plan ? nextSession(plan, today) : undefined;
  const day = toDay(today);
  return (
    <Box
      title="Planning"
      to="/study-plan"
      month
      action={plan ? "Open my calendar" : "See the planner"}
    >
      {next ? (
        <>
          <p>
            {next.date === day
              ? "Today"
              : next.date < day
                ? `Missed on ${format(parseISO(next.date), "EEEE d MMMM")}`
                : `Next: ${format(parseISO(next.date), "EEEE d MMMM")}`}
          </p>
          <p className="mt-1 text-lg font-semibold">
            {next.subject}: {next.topic}
          </p>
        </>
      ) : (
        <p>
          {plan
            ? "You have done every session in your plan. Well done."
            : "Your calendar and timetable appear here once you have a study plan."}
        </p>
      )}
    </Box>
  );
}

function PracticeBox({ study }: { study: StudyState }) {
  const open = openTest(study);
  const last = study.results
    .filter(({ kind }) => kind === "practice" || kind === "mock" || kind === "quick")
    .at(-1);
  const name = open
    ? nameOf({
        ...open.session,
        subjects: [...new Set(open.session.items.map(({ subject }) => subject))],
        topics: [],
      })
    : "";
  return (
    <Box title={site.practiceLabel} to="/practice" action={open ? "Carry on" : "Choose a subject"}>
      {open ? (
        <>
          <p>Not finished yet</p>
          <p className="mt-1 text-lg font-semibold">
            {name}: {open.session.answers.filter((answer) => answer !== null).length} of{" "}
            {open.session.items.length} answered
          </p>
        </>
      ) : last ? (
        <>
          <p>Last score, {format(parseISO(last.date), "d MMMM")}</p>
          <p className="mt-1 text-lg font-semibold">
            {nameOf(last)}: {percent(last.right, last.total)}%
          </p>
        </>
      ) : (
        <p>Timed practice in one subject at a time. You have not done one yet.</p>
      )}
    </Box>
  );
}

function ProgressBox({ study }: { study: StudyState }) {
  const first = startingPoint(study);
  const quizzes = study.results.filter(({ kind }) => kind === "quiz");
  const latest = quizzes.at(-1);
  const slots = study.plan?.slots ?? [];
  const overall = percent(slots.filter(({ done }) => done).length, slots.length);
  return (
    <Box
      title={site.progressLabel}
      to="/my-progress"
      action="See my progress"
      {...(study.plan ? { bar: overall } : {})}
    >
      {first ? (
        <>
          <p>
            You started at {percent(first.right, first.total)}%
            {latest
              ? `. Week ${latest.week} quiz: ${percent(latest.right, latest.total)}%`
              : " in the readiness test"}
          </p>
          <p className="mt-1 text-lg font-semibold">{overall}% of your study plan done</p>
        </>
      ) : (
        <p>Your scores and weekly quizzes appear here once you begin.</p>
      )}
    </Box>
  );
}
