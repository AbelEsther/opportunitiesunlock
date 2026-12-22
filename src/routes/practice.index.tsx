import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowRight, Search } from "lucide-react";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { LiveProgress } from "@/components/live/LiveProgress";
import { LiveNotices } from "@/components/live/parts";
import { Encouragement } from "@/components/study/Encouragement";
import { Loading, ScoreBar, StudyPage } from "@/components/study/StudyPage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { site } from "@/lib/site";
import { percent, type Result } from "@/lib/study/session";
import { deleteStudy, latestReadiness, useStudy, type StudyState } from "@/lib/study/store";
import { subjects } from "@/lib/study/subjects";

const title = `Practice | ${site.name}`;
const description =
  "Timed JAMB-style practice: 60 questions in Use of English and 40 in every other subject.";

export const Route = createFileRoute("/practice/")({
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
  component: Practice,
});

function Practice() {
  const study = useStudy();
  return (
    <StudyPage
      title="Practice"
      intro="Full-length, timed practice in one subject at a time. Some questions come from past JAMB papers, and we wrote the rest."
    >
      <LiveNotices />
      {study ? (
        <div className="grid gap-16">
          <NextStep study={study} />
          <SubjectList study={study} />
          <MockExam study={study} />
          <Progress study={study} />
          <LiveProgress />
        </div>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}

function NextStep({ study }: { study: StudyState }) {
  if (latestReadiness(study)) return null;
  const started = study.sessions["readiness"] !== undefined;
  return (
    <section className="on-colour flex flex-col gap-6 rounded-2xl bg-primary px-6 py-8 text-primary-foreground sm:px-8 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="text-2xl font-bold md:text-3xl">
          {started ? "Your readiness test is waiting" : "New here? Find out where you stand"}
        </h2>
        <p className="mt-2 max-w-xl text-lg">
          {started
            ? "Your answers are saved. Finish it to get your study plan."
            : "Take 40 questions in your four subjects and get a study plan made from your results."}
        </p>
      </div>
      <Link
        to={study.setup ? "/readiness-test" : "/get-started"}
        className={buttonClass("cta", "shrink-0")}
      >
        {started ? "Continue the test" : site.readinessLabel}
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
    </section>
  );
}

function SubjectList({ study }: { study: StudyState }) {
  const [search, setSearch] = useState("");
  const own = study.setup?.subjects ?? [];
  const shown = subjects
    .filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(own.includes(b.name)) - Number(own.includes(a.name)));

  return (
    <section aria-labelledby="subjects">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="subjects" className="text-3xl font-bold">
          Choose a subject
        </h2>
        <form
          role="search"
          className="relative sm:w-80"
          onSubmit={(event) => event.preventDefault()}
        >
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search for a subject"
            placeholder="Search for a subject"
            className="min-h-12 w-full rounded-full border-2 border-input bg-background pl-12 pr-4"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </form>
      </div>
      <p role="status" className={shown.length ? "sr-only" : "mt-8 text-lg"}>
        {shown.length
          ? `${shown.length} subjects`
          : `We have no questions for “${search.trim()}” yet. Check the spelling, or try another subject.`}
      </p>
      <ul className="mt-6 divide-y border-y empty:hidden">
        {shown.map((subject) => {
          const session = study.sessions[`practice:${subject.slug}`];
          const last = study.results
            .filter((result) => result.kind === "practice" && result.subjects[0] === subject.name)
            .at(-1);
          const label = session ? (session.finished ? "See answers" : "Continue") : "Start";
          return (
            <li key={subject.slug} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <h3 className="text-xl font-bold">
                  {subject.name}
                  {own.includes(subject.name) ? (
                    <span className="ml-3 inline-block rounded-full bg-secondary px-3 py-1 align-middle font-sans text-sm font-semibold tracking-normal">
                      Your subject
                    </span>
                  ) : null}
                </h3>
                <p className="mt-1 text-muted-foreground">
                  {subject.questions} questions, {subject.minutes} minutes, picked from{" "}
                  {subject.inBank.toLocaleString("en-GB")} each time
                  {last ? `. Last score: ${percent(last.right, last.total)}%` : ""}
                </p>
              </div>
              <Link
                to="/practice/$subject"
                params={{ subject: subject.slug }}
                aria-label={`${label}: ${subject.name}`}
                className={buttonClass(
                  session && !session.finished ? "cta" : "outline",
                  "shrink-0",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MockExam({ study }: { study: StudyState }) {
  const session = study.sessions["mock"];
  const last = study.results.filter(({ kind }) => kind === "mock").at(-1);
  return (
    <section
      aria-labelledby="mock"
      className="flex flex-col gap-6 rounded-2xl bg-tint px-6 py-8 sm:px-8 md:flex-row md:items-center md:justify-between"
    >
      <div>
        <h2 id="mock" className="text-3xl font-bold">
          Full mock exam
        </h2>
        <p className="mt-2 max-w-xl text-lg">
          All four subjects together: 180 questions in 2 hours, like the real exam.
          {last ? ` Last score: ${percent(last.right, last.total)}%.` : ""}
        </p>
      </div>
      <Link to="/mock-exam" className={buttonClass("cta", "shrink-0")}>
        {session ? (session.finished ? "See answers" : "Continue the mock exam") : site.mockLabel}
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
    </section>
  );
}

const nameOf = (result: Result) =>
  result.kind === "readiness"
    ? "Readiness test"
    : result.kind === "quiz"
      ? `Week ${result.week} quiz`
      : result.kind === "tutor"
        ? `Tutor quiz: ${result.topics[0]?.topic}`
        : result.kind === "mock"
          ? "Mock exam"
          : result.kind === "quick"
            ? `${result.subjects[0]} quick quiz`
            : `${result.subjects[0]} practice`;

function Progress({ study }: { study: StudyState }) {
  if (study.results.length === 0 && study.studied.length === 0 && !study.setup) return null;
  const recent = [...study.results].reverse().slice(0, 10);
  return (
    <section aria-labelledby="progress">
      <h2 id="progress" className="text-3xl font-bold">
        My progress
      </h2>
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
      <Encouragement study={study} />
      {study.studied.length ? (
        <div className="mt-10">
          <h3 className="text-2xl font-bold">Topics studied with the tutor</h3>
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
      <p className="mt-10 max-w-2xl text-muted-foreground">
        Your work is saved only in this browser, on this device. Clearing your browser data removes
        it. On a shared phone or computer, delete it when you finish.
      </p>
      <AlertDialog>
        <AlertDialogTrigger className={buttonClass("outline", "mt-4")}>
          Delete my saved work
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your saved work?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              This removes your subjects, study plan, answers, scores, notes and tutor lesson from
              this device. You cannot get them back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={buttonClass("outline", "mt-0")}>
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              className={buttonClass(
                "cta",
                "bg-destructive text-destructive-foreground hover:bg-destructive/90",
              )}
              onClick={deleteStudy}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
