import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { LiveProgress } from "@/components/live/LiveProgress";
import { buttonClass } from "@/components/site/buttons";
import { Encouragement } from "@/components/study/Encouragement";
import { ClaimWork, DeleteWork, SavedWhere } from "@/components/study/SavedWhere";
import { WeekReminder } from "@/components/study/WeekReminder";
import { ScoreChart } from "@/components/study/ScoreChart";
import { Loading, ScoreBar, StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { nameOf, startingPoint, weekReports, type WeekReport } from "@/lib/study/progress";
import { percent, subjectScores } from "@/lib/study/session";
import { useStudy, type StudyState } from "@/lib/study/store";

const title = `${site.progressLabel} | ${site.name}`;
const description = "Your readiness score, weekly quiz scores and study sessions in one place.";

export const Route = createFileRoute("/my-progress")({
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
  component: MyProgress,
});

function MyProgress() {
  const study = useStudy();
  return (
    <StudyPage
      title={site.progressLabel}
      intro="Everything here comes from the work you have done on this site."
    >
      {study ? (
        <>
          <WeekReminder />
          <ClaimWork />
          <div className="grid gap-16">
            <Start study={study} />
            <Weeks study={study} />
            <Scores study={study} />
            <LiveProgress />
            <Effort study={study} />
            <div>
              <SavedWhere />
              <DeleteWork />
            </div>
          </div>
        </>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}

function Start({ study }: { study: StudyState }) {
  const first = startingPoint(study);
  const { plan } = study;
  const done = plan?.slots.filter((slot) => slot.done).length ?? 0;
  if (!first)
    return (
      <section className="flex flex-col gap-6 rounded-2xl bg-tint px-6 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold md:text-3xl">Start with the readiness test</h2>
          <p className="mt-2 max-w-xl text-lg">
            Your first score is your starting point. It also makes your study plan.
          </p>
        </div>
        <Link
          to={study.setup ? "/readiness-test" : "/get-started"}
          className={buttonClass("cta", "shrink-0")}
        >
          {study.sessions["readiness"] ? "Continue the test" : site.readinessLabel}
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      </section>
    );
  return (
    <section aria-labelledby="start" className="grid gap-10 md:grid-cols-2">
      <div>
        <h2 id="start" className="text-3xl font-bold">
          Where you started
        </h2>
        <p className="mt-3 text-lg">
          <strong className="mr-2 font-display text-5xl font-extrabold">
            {percent(first.right, first.total)}%
          </strong>
          in your first readiness test, {format(parseISO(first.date), "d MMMM yyyy")}
        </p>
        <div className="mt-6 grid gap-4">
          {subjectScores(first).map((row) => (
            <ScoreBar
              key={row.subject}
              label={row.subject}
              value={row.percent}
              detail={`${row.right} of ${row.total}`}
            />
          ))}
        </div>
      </div>
      {plan ? (
        <div>
          <h2 className="text-3xl font-bold">How much you have done</h2>
          <p className="mt-3 text-lg">
            <strong className="mr-2 font-display text-5xl font-extrabold">
              {percent(done, plan.slots.length)}%
            </strong>
            of your study plan
          </p>
          <div className="mt-6">
            <ScoreBar
              label="Study sessions"
              value={percent(done, plan.slots.length)}
              detail={`${done} of ${plan.slots.length}`}
            />
          </div>
          <Link to="/study-plan" className={buttonClass("cta", "mt-8")}>
            Open my study plan
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </section>
  );
}

function Weeks({ study }: { study: StudyState }) {
  const weeks = weekReports(study, new Date());
  if (!weeks.length) return null;
  const scores = weeks
    .flatMap(({ week, quiz }) => (quiz ? { week, value: percent(quiz.right, quiz.total) } : []))
    .reverse();
  return (
    <section aria-labelledby="weeks">
      <h2 id="weeks" className="text-3xl font-bold">
        Week by week
      </h2>
      {scores.length ? (
        <div className="mt-6">
          <h3 className="text-2xl font-bold">Weekly quiz scores</h3>
          <ScoreChart scores={scores} />
        </div>
      ) : (
        <p className="mt-3 text-lg text-muted-foreground">
          Your quiz scores will show as a chart here after your first end-of-week quiz.
        </p>
      )}
      <ol className="mt-8 grid gap-4 md:grid-cols-2">
        {weeks.map((report) => (
          <Week key={report.week} report={report} />
        ))}
      </ol>
    </section>
  );
}

function Week({ report: { week, done, planned, quiz, improved, weak } }: { report: WeekReport }) {
  return (
    <li className="rounded-2xl border p-5">
      <h3 className="text-xl font-bold">Week {week}</h3>
      <p className="mt-2">
        Sessions done: <strong>{planned ? `${done} of ${planned}` : "none planned"}</strong>
      </p>
      <p className="mt-1">
        Quiz:{" "}
        <strong>
          {quiz
            ? `${percent(quiz.right, quiz.total)}% (${quiz.right} of ${quiz.total})`
            : "not done yet"}
        </strong>
      </p>
      <Topics label="Improved">{improved}</Topics>
      <Topics label="Still weak">{weak}</Topics>
    </li>
  );
}

function Topics({ label, children }: { label: string; children: string[] }) {
  if (!children.length) return null;
  return (
    <div className="mt-3">
      <p className="font-semibold">{label}</p>
      <ul className="mt-1 list-disc pl-5">
        {children.map((topic) => (
          <li key={topic} className="break-words">
            {topic}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Scores({ study }: { study: StudyState }) {
  const recent = [...study.results].reverse().slice(0, 10);
  return (
    <Block id="scores" title="Latest scores">
      {recent.length ? (
        <ul className="mt-6 grid gap-5 md:max-w-2xl">
          {recent.map((result) => (
            <li key={result.date + result.kind}>
              <ScoreBar
                label={`${nameOf(result)}, ${format(parseISO(result.date), "d MMM")}`}
                value={percent(result.right, result.total)}
                detail={`${result.right} of ${result.total}`}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-lg text-muted-foreground">
          Your scores will appear here after your first test.
        </p>
      )}
    </Block>
  );
}

function Effort({ study }: { study: StudyState }) {
  return (
    <Block id="effort" title="Keep it up">
      <Encouragement study={study} />
      {study.studied.length ? (
        <div className="mt-10">
          <h3 className="text-2xl font-bold">Topics studied with the {site.tutorLabel}</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {study.studied.slice(0, 20).map((item) => (
              <li
                key={`${item.subject}${item.topic}`}
                className="break-words rounded-lg bg-secondary px-3 py-1.5"
              >
                <strong>{item.subject}: </strong>
                {item.topic}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Block>
  );
}

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-3xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}
