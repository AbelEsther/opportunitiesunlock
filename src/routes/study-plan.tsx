import { createFileRoute, Link } from "@tanstack/react-router";

import { EventRows } from "@/components/live/EventRows";
import { LiveNotices } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { PlanView } from "@/components/study/PlanView";
import { WeekReminder } from "@/components/study/WeekReminder";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useLiveEvents } from "@/lib/live/use-events";
import { site } from "@/lib/site";
import { toDay, type Plan, type Setup } from "@/lib/study/plan";
import { useStudy, type StudyState } from "@/lib/study/store";

const title = `Study plan | ${site.name}`;
const description = "Your weekly JAMB study plan and timetable, built from your readiness test.";

export const Route = createFileRoute("/study-plan")({
  // The Planning box on a student's dashboard opens the calendar.
  validateSearch: (search: Record<string, unknown>): { view?: "month" } =>
    search["view"] === "month" ? { view: "month" } : {},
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
  component: StudyPlan,
});

function StudyPlan() {
  const study = useStudy();
  return (
    <StudyPage
      title="Study plan"
      intro="Your weaker topics come up more often. Tick each session when you finish it."
    >
      <WeekReminder />
      <LiveNotices />
      {!study ? (
        <Loading />
      ) : study.plan && study.setup ? (
        <MyPlan study={study} plan={study.plan} setup={study.setup} />
      ) : (
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">You do not have a plan yet</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            Take the 40-question readiness test and we will build one from your results.
          </p>
          <Link
            to={study.setup ? "/readiness-test" : "/get-started"}
            className={buttonClass("cta", "mt-6")}
          >
            {study.sessions["readiness"] ? "Continue the readiness test" : site.readinessLabel}
          </Link>
          <LiveSoon />
        </div>
      )}
    </StudyPage>
  );
}

/** A student with no plan yet can still see what is coming up. */
function LiveSoon() {
  const today = toDay(new Date());
  const events = useLiveEvents().filter(({ date }) => date >= today);
  if (events.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-2xl font-bold">Your live classes and quizzes</h2>
      <EventRows events={events.slice(0, 10)} />
    </section>
  );
}

function MyPlan({ study, plan, setup }: { study: StudyState; plan: Plan; setup: Setup }) {
  const { view } = Route.useSearch();
  return (
    <PlanView
      study={study}
      plan={plan}
      setup={setup}
      events={useLiveEvents()}
      {...(view ? { start: view } : {})}
    />
  );
}
