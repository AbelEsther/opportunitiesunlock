import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Check, CircleHelp, ExternalLink, X } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { OfficialLink } from "@/components/site/OfficialLink";
import { jambSubjects } from "@/lib/account/details";
import { approvedCourses, checkCourse, listed, type CourseResult } from "@/lib/jamb/courses";
import { saveCourse, useStudy } from "@/lib/study/store";
import { ENGLISH } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Badge } from "./parts";
import { RightSubjects } from "./Scenes";

const BROCHURE = "https://ibass.jamb.gov.ng/brochure-by-institution";
const ELIGIBILITY = "https://ibass.jamb.gov.ng/eligibility-checker";

type Checked = CourseResult & { course: string; university: string; subjects: string[] };

const unique = (items: string[]) => [...new Set(items)].sort();

/** The course and subject checker, on the page with the key dates. */
export function CourseChecker() {
  const saved = useStudy()?.course;
  const entries = approvedCourses();
  const lists = useId();
  const [course, setCourse] = useState("");
  const [university, setUniversity] = useState("");
  const [subjects, setSubjects] = useState(["", "", ""]);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<Checked | null>(null);
  const answer = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const universities = [...new Set(entries.map((entry) => entry.university))];
  const pick = (entry: { course: string; university: string }) => {
    setCourse(entry.course);
    setUniversity(entry.university);
    setChecked(null);
    setError("");
    form.current?.scrollIntoView({ block: "start" });
    // They go on with their subjects, by keyboard too.
    form.current?.querySelector("select")?.focus({ preventScroll: true });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(null);
    if (!course.trim() || !university.trim()) return setError("Enter a course and a university.");
    if (new Set(subjects).size !== 3 || subjects.includes(""))
      return setError("Choose three different subjects besides Use of English.");
    setError("");
    // It opens under the form, which may be off the screen on a phone.
    window.requestAnimationFrame(() => answer.current?.scrollIntoView({ block: "nearest" }));
    const all = [ENGLISH, ...subjects];
    return setChecked({
      ...checkCourse(course, university, all),
      course: course.trim(),
      university: university.trim(),
      subjects: all,
    });
  };

  return (
    <div className="grid gap-12 text-lg">
      <div className="grid items-start gap-10 lg:grid-cols-[3fr_2fr] lg:gap-14">
        <div className="grid min-w-0 gap-8">
          <form
            ref={form}
            onSubmit={submit}
            className="grid scroll-mt-28 gap-6 rounded-3xl border-2 border-input p-5 text-base sm:p-8"
            noValidate
          >
            <Step number={1} title="What do you want to study?" />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Course"
                list={`${lists}-courses`}
                placeholder="For example, Nursing"
                maxLength={100}
                value={course}
                onChange={(event) => setCourse(event.target.value)}
              />
              <Field
                label="University"
                list={`${lists}-universities`}
                maxLength={100}
                value={university}
                onChange={(event) => setUniversity(event.target.value)}
              />
            </div>
            <datalist id={`${lists}-courses`}>
              {unique(entries.map((entry) => entry.course)).map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <datalist id={`${lists}-universities`}>
              {unique(entries.map((entry) => entry.university)).map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <Step number={2} title="Which JAMB subjects are you taking?" />
            <p>Everyone takes Use of English. Choose your other three.</p>
            <div className="grid gap-5 sm:grid-cols-3">
              {subjects.map((subject, index) => (
                <SelectField
                  key={index}
                  label={`Subject ${index + 2}`}
                  value={subject}
                  onChange={(event) =>
                    setSubjects(subjects.map((old, i) => (i === index ? event.target.value : old)))
                  }
                >
                  <option value="">Choose</option>
                  {jambSubjects.map((name) => (
                    <option key={name} disabled={name !== subject && subjects.includes(name)}>
                      {name}
                    </option>
                  ))}
                </SelectField>
              ))}
            </div>
            <FormError>{error}</FormError>
            <button type="submit" className={buttonClass("cta", "justify-self-start")}>
              Check my subjects
            </button>
          </form>

          <div ref={answer} aria-live="polite" className="scroll-mt-28 empty:hidden">
            {checked ? <Result checked={checked} /> : null}
          </div>

          {saved ? (
            <section className="rounded-3xl border-2 border-input p-5 sm:p-8">
              <h3 className="text-2xl font-bold">Your saved check</h3>
              <p className="mt-2">
                {saved.course}, {saved.university}: <strong>{saved.result}</strong>, saved on{" "}
                {format(parseISO(saved.date), "d MMMM yyyy")}. Subjects: {saved.subjects.join(", ")}
                .
              </p>
              <button
                type="button"
                className={buttonClass("outline", "mt-4")}
                onClick={() => saveCourse(null)}
              >
                Delete it
              </button>
            </section>
          ) : null}
        </div>

        <aside className="grid gap-6">
          <div className="on-colour rounded-3xl bg-deep p-6 text-deep-foreground sm:p-8">
            <RightSubjects className="mx-auto max-w-md" />
            <h3 className="mt-5 text-2xl font-bold">Check before you register</h3>
            <p className="mt-2">
              The wrong JAMB subjects can cost you a place, even with a high score.
            </p>
          </div>
          <div className="rounded-3xl bg-tint p-6 sm:p-8">
            <h3 className="text-2xl font-bold">Always confirm it officially</h3>
            <p className="mt-2">
              Look in the official JAMB brochure before you register.
              {entries.length === 0
                ? " We are still checking our first courses against it. Until then, we will show you where to look, and we will not guess."
                : " It can change, and JAMB’s own version is the one that counts."}
            </p>
            <Official className="mt-5" />
          </div>
        </aside>
      </div>
      {entries.length ? (
        <section aria-labelledby={`${lists}-ready`}>
          <h3 id={`${lists}-ready`} className="text-2xl font-bold">
            {entries.length} courses ready to check
          </h3>
          <p className="mt-2">
            Choose one to fill in the form. For any other course, we will show you where to look.
          </p>
          <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {universities.map((name) => (
              <li key={name} className="rounded-2xl bg-tint p-5">
                <h4 className="text-xl font-bold">{name}</h4>
                <ul className="mt-3 flex flex-wrap gap-2 text-base">
                  {entries
                    .filter((entry) => entry.university === name)
                    .map((entry) => (
                      <li key={entry.course}>
                        <button
                          type="button"
                          onClick={() => pick(entry)}
                          className="min-h-11 rounded-full border-2 border-input bg-background px-4 text-left font-semibold hover:border-foreground"
                        >
                          {entry.course}
                          <span className="sr-only"> at {name}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const Step = ({ number, title }: { number: number; title: string }) => (
  <h3 className="flex items-center gap-4 text-2xl font-bold">
    <span
      aria-hidden="true"
      className="arch grid h-14 w-11 shrink-0 place-content-center bg-primary pt-1 font-display text-xl text-primary-foreground"
    >
      {number}
    </span>
    {title}
  </h3>
);

const Official = ({ className }: { className?: string }) => (
  <div className={cn("flex flex-wrap gap-3", className)}>
    {(
      [
        ["JAMB brochure", BROCHURE],
        ["JAMB eligibility checker", ELIGIBILITY],
      ] as const
    ).map(([name, href]) => (
      <a
        key={name}
        href={href}
        target="_blank"
        rel="noreferrer"
        className={buttonClass("outline", "bg-background hover:bg-foreground")}
      >
        {name}
        <ExternalLink className="size-5" aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    ))}
  </div>
);

function Result({ checked }: { checked: Checked }) {
  const { entry } = checked;
  return (
    <section className="grid gap-4 rounded-3xl border-2 border-foreground p-5 sm:p-8">
      <h3 className="flex items-center gap-4 text-2xl font-bold">
        <Badge
          icon={checked.problems.length ? X : checked.result === "Matches" ? Check : CircleHelp}
          className={
            entry && checked.problems.length ? "bg-destructive text-destructive-foreground" : ""
          }
        />
        {checked.result}
      </h3>
      {entry ? (
        <>
          {checked.problems.length ? (
            <ul className="grid list-disc gap-2 pl-6">
              {checked.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : (
            <p>
              {checked.unclear ??
                `Your subjects fit what the JAMB brochure asks for in ${entry.course} at ${entry.university}.`}
            </p>
          )}
          <dl className="grid gap-3 [&_dt]:font-semibold">
            <div>
              <dt>JAMB subjects</dt>
              <dd>
                {entry.choose
                  ? `${[ENGLISH, ...entry.required].join(", ")}, and ${entry.choose.count} from ${entry.choose.words ?? listed(entry.choose.from)}`
                  : listed([ENGLISH, ...entry.required], "and")}
              </dd>
            </div>
            <div>
              <dt>O’level</dt>
              <dd>{entry.oLevel}</dd>
            </div>
            {entry.special ? (
              <div>
                <dt>Special conditions</dt>
                <dd>{entry.special}</dd>
              </div>
            ) : null}
          </dl>
          <p className="[&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
            Source: <OfficialLink href={entry.source.url}>{entry.source.name}</OfficialLink>, last
            checked on {format(parseISO(entry.checked), "d MMMM yyyy")}.
          </p>
        </>
      ) : (
        <p>
          We have not checked {checked.course} at {checked.university}. Look it up in the brochure,
          or ask the university’s admissions office.
        </p>
      )}
      <Official />
      <div className="flex flex-wrap gap-3 text-base">
        <button
          type="button"
          className={buttonClass("outline")}
          onClick={() =>
            saveCourse({
              course: checked.course,
              university: checked.university,
              subjects: checked.subjects,
              result: checked.result,
              date: new Date().toISOString(),
            })
          }
        >
          Save this
        </button>
        <Link
          to="/get-started"
          search={{ subjects: checked.subjects.join(",") }}
          className={buttonClass("cta")}
        >
          Use these subjects in my study plan
        </Link>
      </div>
    </section>
  );
}
