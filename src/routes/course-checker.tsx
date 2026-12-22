import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useId, useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";
import { jambSubjects } from "@/lib/account/details";
import { approvedCourses, checkCourse, type CourseResult } from "@/lib/jamb/courses";
import { saveCourse, useStudy } from "@/lib/study/store";
import { ENGLISH } from "@/lib/study/subjects";
import { site } from "@/lib/site";

const title = `Course and subject checker | ${site.name}`;
const description = "Check whether your JAMB subjects fit the course and university you want.";

export const Route = createFileRoute("/course-checker")({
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
  component: CourseChecker,
});

const BROCHURE = "https://ibass.jamb.gov.ng/brochure-by-institution";
const ELIGIBILITY = "https://ibass.jamb.gov.ng/eligibility-checker";

type Checked = CourseResult & { course: string; university: string; subjects: string[] };

const unique = (items: string[]) => [...new Set(items)].sort();

function CourseChecker() {
  const saved = useStudy()?.course;
  const entries = approvedCourses();
  const lists = useId();
  const [course, setCourse] = useState("");
  const [university, setUniversity] = useState("");
  const [subjects, setSubjects] = useState(["", "", ""]);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<Checked | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(null);
    if (!course.trim() || !university.trim()) return setError("Enter a course and a university.");
    if (new Set(subjects).size !== 3 || subjects.includes(""))
      return setError("Choose three different subjects besides Use of English.");
    setError("");
    const all = [ENGLISH, ...subjects];
    return setChecked({
      ...checkCourse(course, university, all),
      course: course.trim(),
      university: university.trim(),
      subjects: all,
    });
  };

  return (
    <TextPage title="Course and subject checker">
      <p>
        The wrong JAMB subjects can cost you a place, even with a high score. Check them before you
        register.
      </p>
      <p className="rounded-2xl border-2 border-foreground px-5 py-4 font-semibold">
        Always confirm in the official JAMB brochure before you register.
      </p>
      {entries.length === 0 ? (
        <p>
          We are still checking our first courses against the brochure. Until then, we will show you
          where to look, and we will not guess.
        </p>
      ) : null}
      <form onSubmit={submit} className="grid gap-5 text-base" noValidate>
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
        <p className="font-semibold">Your JAMB subjects: Use of English, and</p>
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

      <div aria-live="polite">{checked ? <Result checked={checked} /> : null}</div>

      {saved ? (
        <section>
          <h2>Your saved check</h2>
          <p className="mt-2">
            {saved.course}, {saved.university}: <strong>{saved.result}</strong>, saved on{" "}
            {format(parseISO(saved.date), "d MMMM yyyy")}. Subjects: {saved.subjects.join(", ")}.
          </p>
          <button
            type="button"
            className={buttonClass("outline", "mt-3 text-base")}
            onClick={() => saveCourse(null)}
          >
            Delete it
          </button>
        </section>
      ) : null}
    </TextPage>
  );
}

function Result({ checked }: { checked: Checked }) {
  const { entry } = checked;
  return (
    <section className="grid gap-4 rounded-2xl bg-tint px-5 py-6">
      <h2>{checked.result}</h2>
      {entry ? (
        <>
          {checked.problems.length ? (
            <ul>
              {checked.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : (
            <p>Your subjects fit what we have on record for this course.</p>
          )}
          <dl className="grid gap-3 [&_dt]:font-semibold">
            <div>
              <dt>JAMB subjects</dt>
              <dd>
                {[ENGLISH, ...entry.required].join(", ")}
                {entry.choose
                  ? `, and ${entry.choose.count} from ${entry.choose.from.join(", ")}`
                  : ""}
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
          <p>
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
      <ul>
        <li>
          <OfficialLink href={BROCHURE}>JAMB brochure</OfficialLink>
        </li>
        <li>
          <OfficialLink href={ELIGIBILITY}>JAMB eligibility checker</OfficialLink>
        </li>
      </ul>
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
          className={buttonClass("cta", "!text-cta-foreground !no-underline")}
        >
          Use these subjects in my study plan
        </Link>
      </div>
    </section>
  );
}
