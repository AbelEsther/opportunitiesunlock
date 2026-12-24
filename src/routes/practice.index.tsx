import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { DeleteWork } from "@/components/study/SavedWhere";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useSessionUser } from "@/lib/account/session";
import { useStaff } from "@/lib/account/staff";
import { site } from "@/lib/site";
import { nameOf } from "@/lib/study/progress";
import { isBookOnly, percent } from "@/lib/study/session";
import { BOOK_QUESTIONS, BOOK_SHORT, BOOK_TEST, readingText } from "@/lib/jamb/reading-text";
import { allResults } from "@/lib/study/archive";
import { latestReadiness, useStudy, type StudyState } from "@/lib/study/store";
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
  const staff = useStaff();
  const visitor = useSessionUser() === null;
  return (
    <StudyPage
      title="Practice"
      intro="Full-length, timed practice in one subject at a time. Some questions come from past JAMB papers, and we wrote the rest."
    >
      {study ? (
        <div className="grid gap-16">
          {staff ? null : <NextStep study={study} visitor={visitor} />}
          <SubjectList study={study} />
          <BookPractice study={study} />
          <MockExam study={study} />
          {staff ? null : <Progress study={study} visitor={visitor} />}
        </div>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}

function NextStep({ study, visitor }: { study: StudyState; visitor: boolean }) {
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
          {visitor ? " You need a free account for this. Practice is open to everyone." : ""}
        </p>
      </div>
      <Link
        to={visitor ? "/join" : study.setup ? "/readiness-test" : "/get-started"}
        className={buttonClass("cta", "shrink-0")}
      >
        {visitor ? site.joinLabel : started ? "Continue the test" : site.readinessLabel}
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
            .filter(
              (result) =>
                result.kind === "practice" &&
                result.subjects[0] === subject.name &&
                !isBookOnly(result),
            )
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

/** 100 questions on the book that every candidate reads. */
function BookPractice({ study }: { study: StudyState }) {
  const session = study.sessions[BOOK_TEST];
  const last = study.results
    .filter((result) => result.kind === "practice" && isBookOnly(result))
    .at(-1);
  return (
    <section
      aria-labelledby="book"
      className="on-colour flex flex-col gap-6 rounded-2xl bg-deep px-6 py-8 text-deep-foreground sm:px-8 md:flex-row md:items-center md:justify-between"
    >
      <div>
        <p className="font-semibold">JAMB {readingText.year} reading text</p>
        <h2 id="book" className="mt-1 text-3xl font-bold">
          {readingText.title}
        </h2>
        <p className="mt-2 max-w-xl text-lg">
          {BOOK_QUESTIONS} questions on the whole book. Take {BOOK_SHORT} at a time, or all of them.
          {last ? ` Last score: ${percent(last.right, last.total)}%.` : ""}
        </p>
      </div>
      <Link to="/practice/wounds-to-wings" className={buttonClass("cta", "shrink-0")}>
        {session ? (session.finished ? "See answers" : "Continue") : "Start"}
        <span className="sr-only">: {readingText.title}</span>
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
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

function Progress({ study, visitor }: { study: StudyState; visitor: boolean }) {
  const last = allResults(study).at(-1);
  if (!last) return null;
  return (
    <section
      aria-labelledby="progress"
      className="flex flex-col gap-6 border-t pt-10 md:flex-row md:items-center md:justify-between"
    >
      <div>
        <h2 id="progress" className="text-3xl font-bold">
          {site.progressLabel}
        </h2>
        <p className="mt-2 text-lg">
          Your latest score: {nameOf(last)}, {percent(last.right, last.total)}%.
        </p>
      </div>
      {visitor ? (
        <DeleteWork />
      ) : (
        <Link to="/my-progress" className={buttonClass("outline", "shrink-0")}>
          See all my scores
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
