import { Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Choice } from "@/components/study/Choice";
import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import {
  applicationSchema,
  APPROACH_WORDS,
  BIO_WORDS,
  confirmations,
  days,
  LONG_CHARACTERS,
  LONG_WORDS,
  MAX_HOURS,
  MAX_STUDENTS,
  qualifications,
  sendApplication,
  times,
} from "@/lib/account/mentor-application";
import { saveMentorTime, type MentorTime } from "@/lib/account/mentor-time";
import { makeOther, OTHER_LENGTH, readMentorSubjects } from "@/lib/account/other-subject";
import type { MentorRow } from "@/lib/account/spreadsheet";
import { useRefreshAccount } from "@/lib/account/use-account";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";

import { Field, FormError, SelectField } from "./fields";
import { CvField, LongAnswer, Part, PhotoField } from "./MentorFields";
import { savePerson } from "@/lib/account/person";
import { MentorTimeField } from "./MentorTimeField";
import { PersonFields, usePerson } from "./PersonFields";
import { SheetUpload } from "./SheetUpload";
import { SubjectChoices } from "./SubjectChoices";
import { WhereYouLive } from "./WhereYouLive";

const empty = {
  full_name: "",
  country: "Nigeria",
  state: "",
  time_zone: "Africa/Lagos",
  bio: "",
  subjects: [] as string[],
  qualification: "",
  institution: "",
  course: "",
  current_role: "",
  experience: "",
  days: [] as string[],
  times: [] as string[],
  hours_per_week: "",
  max_students: "",
  approach: "",
};
type Answers = typeof empty;

const zones = () => {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["Africa/Lagos", "Europe/London", "America/New_York"];
  }
};

/**
 * Typed answers are kept until this browser tab closes, because the form is long and a phone may reload the page.
 * The photo, CV and ticks are not kept.
 */
const draftKey = (id: string) => `unlockjamb:mentor-draft:${id}`;
function readDraft(id: string): Answers {
  const start = { ...empty };
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(draftKey(id)) ?? "{}");
    for (const key of Object.keys(empty) as (keyof Answers)[]) {
      const value = (saved as Partial<Record<keyof Answers, unknown>> | null)?.[key];
      const list = Array.isArray(empty[key]);
      if (
        list
          ? Array.isArray(value) && value.every((x) => typeof x === "string")
          : typeof value === "string"
      )
        Object.assign(start, { [key]: value });
    }
    // Before version 2 the form chose the time zone from the device, so it was not the person's own choice.
    if ((saved as { version?: unknown } | null)?.version !== 2) start.time_zone = empty.time_zone;
  } catch {
    // Start again with an empty form.
  }
  return start;
}
const saveDraft = (id: string, answers: Answers | null) => {
  try {
    if (answers)
      window.sessionStorage.setItem(draftKey(id), JSON.stringify({ ...answers, version: 2 }));
    else window.sessionStorage.removeItem(draftKey(id));
  } catch {
    // The form still works.
  }
};

const linkClass = "font-semibold text-primary underline underline-offset-4";
const pair = "grid gap-6 sm:grid-cols-2";

/** `student` is true when someone applies with the student account they already have. */
export function MentorApplication({
  id,
  email,
  name = "",
  student = false,
  independent = false,
  startTime,
}: {
  id: string;
  email: string;
  name?: string;
  student?: boolean;
  /** Not linked to any school or organisation. */
  independent?: boolean;
  startTime?: MentorTime | undefined;
}) {
  const refresh = useRefreshAccount();
  const [answers, setAnswers] = useState(() => {
    const draft = readDraft(id);
    return draft.full_name ? draft : { ...draft, full_name: name };
  });
  const about = usePerson({ from: 18 });
  const [time, setTime] = useState(startTime);
  const [photo, setPhoto] = useState("");
  const [cv, setCv] = useState({ data: "", name: "" });
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [people, setPeople] = useState<MentorRow[]>([]);
  const [filled, setFilled] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    saveDraft(id, answers);
  }, [id, answers]);

  const set = (change: Partial<Answers>) => {
    setError("");
    setAnswers((old) => ({ ...old, ...change }));
  };
  const text = (key: Exclude<keyof Answers, "subjects" | "days" | "times">) => ({
    value: answers[key],
    onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }),
  });
  const toggle = (key: "days" | "times", value: string) =>
    set({
      [key]: answers[key].includes(value)
        ? answers[key].filter((item) => item !== value)
        : [...answers[key], value],
    });

  const fill = (person: MentorRow | undefined) => {
    setFilled("");
    if (!person) return;
    // Anything the file leaves out keeps what was typed.
    const other = person.unknown.join(", ").slice(0, OTHER_LENGTH);
    set({
      ...(person.name ? { full_name: person.name } : {}),
      ...(person.subjects.length || other
        ? { subjects: [...person.subjects, ...(other ? [makeOther(other)] : [])] }
        : {}),
      ...(person.bio ? { bio: person.bio } : {}),
      ...(person.experience ? { experience: person.experience } : {}),
    });
    setFilled(
      person.unknown.length
        ? `We filled in some of the form. This is not a JAMB subject we know, so we put it under Other: ${person.unknown.join(", ")}. Check it below.`
        : "We filled in some of the form. Check it, then answer the rest.",
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const checked = readMentorSubjects(answers.subjects);
    if (checked.problem !== undefined) return setError(checked.problem);
    const me = about.read();
    if (me.problem !== undefined) return setError(me.problem);
    const parsed = applicationSchema.safeParse({
      ...answers,
      subjects: checked.subjects,
      photo,
      cv: cv.data,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your answers.");
    if (!confirmations.every(([key]) => ticks[key]) || (student && !ticks["change"]))
      return setError("Tick every box under “Please confirm”.");
    setBusy(true);
    try {
      await savePerson(me.person);
      await saveMentorTime(time);
      await sendApplication(parsed.data, ticks, independent);
    } catch (problem) {
      setBusy(false);
      return setError(
        isMissing(problem)
          ? "We cannot take applications just now. Try again later. Your answers are kept while this page is open."
          : friendly({ message: problem instanceof Error ? problem.message : "" }),
      );
    }
    saveDraft(id, null);
    await refresh();
    window.scrollTo({ top: 0 });
    return undefined;
  };

  return (
    <form className="grid max-w-2xl gap-10" onSubmit={(event) => void submit(event)}>
      <details className="rounded-2xl bg-tint p-5">
        <summary className="cursor-pointer text-lg font-bold">
          Already have your answers in Excel?
        </summary>
        <p className="mb-4 mt-2">
          Upload the file and we will fill in your name, subjects, bio and experience. You can check
          and change everything before you send it.
        </p>
        <SheetUpload
          label="Fill in from an Excel file"
          template="/mentor-details-template.xlsx"
          onRead={(rows) => {
            setPeople(rows);
            fill(rows.length === 1 ? rows[0] : undefined);
          }}
        />
        {people.length > 1 ? (
          <div className="mt-4 max-w-md">
            <SelectField
              label="This file has several people. Which one are you?"
              defaultValue=""
              onChange={(event) => fill(people[Number(event.target.value)])}
            >
              <option value="" disabled>
                Choose your name
              </option>
              {people.map((person, index) => (
                <option key={person.row} value={index}>
                  {person.name || `Row ${person.row}`}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}
        <p role="status" className="mt-3 font-semibold empty:hidden">
          {filled}
        </p>
      </details>

      <Part title="Personal details" who="Students see only your name. The rest is private.">
        <Field
          label="Full name"
          autoComplete="name"
          required
          maxLength={100}
          {...text("full_name")}
        />
        <div>
          <p className="font-semibold">Email</p>
          <p className="mt-1 break-all">{email}</p>
        </div>
        <PersonFields {...about} />
        <WhereYouLive country={answers.country} state={answers.state} onChange={set} />
        <SelectField label="Time zone" required {...text("time_zone")}>
          {[...new Set([answers.time_zone, "Africa/Lagos", ...zones()])].map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
              {zone === "Africa/Lagos" ? " (Nigerian time)" : ""}
            </option>
          ))}
        </SelectField>
        {answers.country !== "Nigeria" && answers.time_zone === "Africa/Lagos" ? (
          <p className="text-muted-foreground">
            This is Nigerian time. If you use a different time, choose your own time zone.
          </p>
        ) : null}
      </Part>

      <Part
        title="Public mentor profile"
        who="If we approve you, students see this part: your name, photo, subjects and bio."
      >
        <PhotoField
          value={photo}
          onChange={(data) => {
            setError("");
            setPhoto(data);
          }}
        />
        <LongAnswer
          label="Short bio"
          hint="Introduce yourself to students. Leave out your phone number, email and links."
          {...BIO_WORDS}
          rows={5}
          characters={1000}
          value={answers.bio}
          onChange={(bio) => set({ bio })}
        />
        <SubjectChoices chosen={answers.subjects} onChange={(subjects) => set({ subjects })} />
      </Part>

      <Part title="Education and experience" who="Only our administrators see this.">
        <SelectField label="Highest qualification" required {...text("qualification")}>
          <option value="">Choose</option>
          {qualifications.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </SelectField>
        <div className={pair}>
          <Field label="Institution" required maxLength={120} {...text("institution")} />
          <Field label="Course studied" required maxLength={120} {...text("course")} />
        </div>
        <Field
          label="Current role"
          hint="For example, Physics teacher or final-year student"
          required
          maxLength={120}
          {...text("current_role")}
        />
        <LongAnswer
          label="Teaching or mentoring experience"
          hint="Teaching, tutoring, mentoring, or how you got through JAMB yourself."
          min={LONG_WORDS}
          characters={LONG_CHARACTERS}
          value={answers.experience}
          onChange={(experience) => set({ experience })}
        />
      </Part>

      <Part title="Availability" who="Only our administrators see this. Use your own time zone.">
        {(
          [
            ["days", "Available days", days.map((day) => [day, day] as const)],
            [
              "times",
              "Preferred times",
              times.map(([value, when]) => [value, `${value} (${when.toLowerCase()})`] as const),
            ],
          ] as const
        ).map(([key, label, options]) => (
          <fieldset key={key}>
            <legend className="font-semibold">{label}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {options.map(([value, shown]) => (
                <Choice
                  key={value}
                  type="checkbox"
                  name={key}
                  checked={answers[key].includes(value)}
                  onChange={() => toggle(key, value)}
                >
                  {shown}
                </Choice>
              ))}
            </div>
          </fieldset>
        ))}
        <div className={pair}>
          <Field
            label="Hours per week"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={MAX_HOURS}
            {...text("hours_per_week")}
          />
          <Field
            label="Most students you can support"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={MAX_STUDENTS}
            {...text("max_students")}
          />
        </div>
        <MentorTimeField
          chosen={independent ? "none" : "us"}
          value={time}
          onChange={(value) => {
            setError("");
            setTime(value);
          }}
        />
      </Part>

      <Part title="Mentoring approach" who="Only our administrators see this.">
        <LongAnswer
          label="How would you support a student whose scores are falling or who has stopped attending sessions?"
          min={APPROACH_WORDS}
          characters={LONG_CHARACTERS}
          value={answers.approach}
          onChange={(approach) => set({ approach })}
        />
      </Part>

      <Part
        title="Supporting information"
        who="This is optional, and only our administrators see it. We may ask you for a referee later."
      >
        <CvField name={cv.name} onChange={(data, file) => setCv({ data, name: file })} />
      </Part>

      <Part title="Please confirm">
        <p>
          Read the{" "}
          <Link to="/mentor-code" target="_blank" className={linkClass}>
            mentor code of conduct and safeguarding guidelines
          </Link>{" "}
          and the{" "}
          <Link to="/privacy" target="_blank" className={linkClass}>
            privacy notice
          </Link>
          . They open in a new tab.
        </p>
        <div className="grid gap-4">
          {[
            ...confirmations,
            ...(student
              ? [
                  [
                    "change",
                    "I understand that if I am approved, my student account becomes a mentor account, and my study plan, scores and quiz results are deleted.",
                  ] as const,
                ]
              : []),
          ].map(([key, label]) => (
            <Tick
              key={key}
              required
              label={label}
              checked={ticks[key] ?? false}
              onChange={(event) => {
                setError("");
                setTicks((old) => ({ ...old, [key]: event.target.checked }));
              }}
            />
          ))}
        </div>
        <FormError>{error}</FormError>
        <button
          type="submit"
          disabled={busy}
          className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
        >
          {busy ? "Sending…" : "Submit mentor application"}
        </button>
      </Part>
    </form>
  );
}

/** After sending, and every time they come back until there is an answer. */
export function ApplicationReceived({ student = false }: { student?: boolean }) {
  return (
    <div
      role="status"
      className="max-w-2xl rounded-2xl border-2 border-foreground px-6 py-6 text-lg"
    >
      <h2 className="text-2xl font-bold">Application received</h2>
      <p className="mt-3">
        Thank you for applying to be a mentor. Your application is awaiting review. Mentor access
        will become available only after approval.
      </p>
      {student ? (
        <p className="mt-3">You can keep using your student account while you wait.</p>
      ) : null}
    </div>
  );
}
