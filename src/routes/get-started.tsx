import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { addDays } from "date-fns";
import { useState, type FormEvent, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { toDay, type Confidence, type Setup } from "@/lib/study/plan";
import { saveSetup, useStudy, type StudyState } from "@/lib/study/store";
import { ENGLISH, subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

const title = "Get started | Opportunities Unlock JAMB Mentorship";
const description =
  "Choose your JAMB subjects and study times, then take a 40-question readiness test.";

export const Route = createFileRoute("/get-started")({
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
  component: GetStarted,
});

const DAYS = [
  ["Mon", 1],
  ["Tue", 2],
  ["Wed", 3],
  ["Thu", 4],
  ["Fri", 5],
  ["Sat", 6],
  ["Sun", 0],
] as const;

const LEVELS = [
  ["Not confident", 1],
  ["Getting there", 2],
  ["Confident", 3],
] as const;

const fieldClass = "mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4";

function GetStarted() {
  const study = useStudy();
  return (
    <StudyPage
      title={study?.setup ? "Your subjects and study times" : "Get started"}
      intro="Tell us your subjects and when you can study. We use this to choose your questions and build your plan."
    >
      {study ? <SetupForm study={study} /> : <Loading />}
    </StudyPage>
  );
}

function Choice({
  type,
  name,
  checked,
  disabled,
  onChange,
  children,
}: {
  type: "checkbox" | "radio";
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-center font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
        disabled ? (checked ? "" : "opacity-45") : "cursor-pointer",
        !checked && !disabled && "hover:bg-secondary",
      )}
    >
      <input
        type={type}
        name={name}
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {children}
    </label>
  );
}

function SetupForm({ study }: { study: StudyState }) {
  const navigate = useNavigate();
  const { setup } = study;
  const [chosen, setChosen] = useState(setup?.subjects.filter((name) => name !== ENGLISH) ?? []);
  const [confidence, setConfidence] = useState<Record<string, Confidence>>(setup?.confidence ?? {});
  const [days, setDays] = useState(setup?.days ?? [1, 2, 3, 4, 5]);
  const [hours, setHours] = useState(setup?.hours ?? 2);
  const [startTime, setStartTime] = useState(setup?.startTime ?? "16:00");
  const [examDate, setExamDate] = useState(setup?.examDate ?? "");
  const [error, setError] = useState("");

  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (chosen.length !== 3) return setError("Choose three subjects besides Use of English.");
    if (days.length === 0) return setError("Choose at least one day when you can study.");
    if (examDate && examDate <= toDay(new Date()))
      return setError("The exam date must be in the future. Leave it empty if you are not sure.");
    const next: Setup = {
      subjects: [ENGLISH, ...chosen],
      confidence,
      days,
      hours,
      startTime: startTime || "16:00",
      examDate: examDate || null,
    };
    const planned = saveSetup(next, new Date());
    return void navigate({ to: planned ? "/study-plan" : "/readiness-test" });
  };

  return (
    <form
      onSubmit={submit}
      onChange={() => setError("")}
      className="grid max-w-3xl gap-12"
      noValidate
    >
      <fieldset>
        <legend className="font-display text-2xl font-bold">Your four subjects</legend>
        <p className="mt-2 text-muted-foreground">
          Everyone takes Use of English. Choose the other three ({chosen.length} of 3 chosen).
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Choice type="checkbox" name="subject" checked disabled onChange={() => {}}>
            {ENGLISH}
          </Choice>
          {subjects
            .filter(({ name }) => name !== ENGLISH)
            .map(({ name }) => (
              <Choice
                key={name}
                type="checkbox"
                name="subject"
                checked={chosen.includes(name)}
                disabled={chosen.length === 3 && !chosen.includes(name)}
                onChange={() => setChosen(toggle(chosen, name))}
              >
                {name}
              </Choice>
            ))}
        </div>
        <p className="mt-4 text-muted-foreground">
          Is your subject missing? We are still writing questions for the others.
        </p>
      </fieldset>

      <fieldset>
        <legend className="font-display text-2xl font-bold">How do you feel about each one?</legend>
        <div className="mt-5 grid gap-6">
          {[ENGLISH, ...chosen].map((subject) => (
            <fieldset key={subject}>
              <legend className="font-semibold">{subject}</legend>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:max-w-xl">
                {LEVELS.map(([label, level]) => (
                  <Choice
                    key={level}
                    type="radio"
                    name={`confidence-${subject}`}
                    checked={(confidence[subject] ?? 2) === level}
                    onChange={() => setConfidence({ ...confidence, [subject]: level })}
                  >
                    {label}
                  </Choice>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-display text-2xl font-bold">When can you study?</legend>
        <div className="mt-5 grid grid-cols-4 gap-2 sm:flex">
          {DAYS.map(([label, day]) => (
            <Choice
              key={day}
              type="checkbox"
              name="day"
              checked={days.includes(day)}
              onChange={() => setDays(toggle(days, day))}
            >
              {label}
            </Choice>
          ))}
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          <label className="font-semibold">
            Hours each day
            <select
              className={fieldClass}
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "hour" : "hours"}
                </option>
              ))}
            </select>
          </label>
          <label className="font-semibold">
            Start time
            <input
              type="time"
              className={fieldClass}
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
          </label>
          <label className="font-semibold">
            Exam date, if you know it
            <input
              type="date"
              className={fieldClass}
              value={examDate}
              min={toDay(addDays(new Date(), 1))}
              onChange={(event) => setExamDate(event.target.value)}
            />
          </label>
        </div>
      </fieldset>

      <div>
        {study.plan ? (
          <p className="mb-4 text-muted-foreground">
            Saving makes a new study plan and clears your ticks and weekly quiz scores.
          </p>
        ) : null}
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
        <button type="submit" className={buttonClass("cta", "mt-3 min-h-14 px-7 text-lg")}>
          {study.plan ? "Save and update my plan" : "Save and continue"}
        </button>
      </div>
    </form>
  );
}
