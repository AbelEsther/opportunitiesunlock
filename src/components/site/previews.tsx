import { Check, Clock } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Every product picture on the page is an illustration of the idea, so each one says "Example". */
export function PreviewFrame({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-lift",
        className,
      )}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b bg-muted px-4 py-3 sm:px-5">
        <span className="min-w-0 truncate font-display font-semibold">{title}</span>
        <span className="shrink-0 rounded-full bg-deep px-3 py-1 text-xs font-semibold uppercase tracking-wider text-deep-foreground">
          Example
        </span>
      </figcaption>
      <div className="p-4 sm:p-6">{children}</div>
    </figure>
  );
}

export const weekPlan = [
  { day: "Mon", subject: "Use of English", task: "Comprehension passages" },
  { day: "Tue", subject: "Mathematics", task: "Algebra revision" },
  { day: "Wed", subject: "Physics", task: "Motion and forces" },
  { day: "Thu", subject: "Chemistry", task: "Chemical bonding" },
  { day: "Fri", subject: "Weekly quiz", task: "All four subjects" },
] as const;

const timetable = [
  { day: "Monday", slots: ["Use of English", "Mathematics"] },
  { day: "Tuesday", slots: ["Mathematics", "Physics"] },
  { day: "Wednesday", slots: ["Physics", "Use of English"] },
  { day: "Thursday", slots: ["Chemistry", "Mathematics"] },
  { day: "Friday", slots: ["Weekly quiz"] },
  { day: "Saturday", slots: ["Mentor check-in"] },
] as const;

const slotStyle: Record<string, string> = {
  "Use of English": "bg-primary text-primary-foreground",
  Mathematics: "bg-deep text-deep-foreground",
  Physics: "bg-tint-strong text-foreground",
  Chemistry: "bg-secondary text-foreground border",
  "Weekly quiz": "bg-cta text-cta-foreground",
  "Mentor check-in": "bg-cta text-cta-foreground",
};

export function TimetablePreview() {
  return (
    <PreviewFrame title="My timetable: this week">
      <ul className="grid gap-2.5">
        {timetable.map((row) => (
          <li
            key={row.day}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[7rem_minmax(0,1fr)]"
          >
            <span className="font-semibold">{row.day}</span>
            <span className="flex flex-wrap gap-2">
              {row.slots.map((slot) => (
                <span
                  key={slot}
                  className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", slotStyle[slot])}
                >
                  {slot}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </PreviewFrame>
  );
}

const options = [
  { letter: "A", text: "frank", chosen: true },
  { letter: "B", text: "lengthy", chosen: false },
  { letter: "C", text: "careless", chosen: false },
  { letter: "D", text: "secret", chosen: false },
] as const;

export function PracticePreview() {
  return (
    <PreviewFrame title="Practice: Use of English">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
        <span>Question 12 of 60</span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden="true" />1 hr 24 min left
        </span>
      </div>
      <p className="mt-4 text-lg font-medium">
        Choose the option nearest in meaning to the underlined word.
      </p>
      <p className="mt-2 text-lg">
        The principal gave a <u className="underline-offset-4">candid</u> account of the incident.
      </p>
      <ul className="mt-5 grid gap-2.5">
        {options.map((option) => (
          <li
            key={option.letter}
            className={cn(
              "flex items-center gap-3 rounded-xl border-2 px-4 py-3",
              option.chosen ? "border-primary bg-secondary" : "border-border",
            )}
          >
            <span
              className={cn(
                "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                option.chosen ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              {option.letter}
            </span>
            <span className="min-w-0 flex-1">{option.text}</span>
            {option.chosen ? (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                <Check className="size-4" aria-hidden="true" />
                Your answer
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </PreviewFrame>
  );
}

const progress = [
  { subject: "Use of English", score: 72 },
  { subject: "Mathematics", score: 58 },
  { subject: "Physics", score: 64 },
  { subject: "Chemistry", score: 49 },
] as const;

export function ProgressPreview() {
  return (
    <PreviewFrame title="My Progress">
      <ul className="grid gap-4">
        {progress.map((row) => (
          <li key={row.subject}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 font-medium">{row.subject}</span>
              <span className="shrink-0 font-display text-lg font-bold">{row.score}%</span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${row.score}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-5 rounded-xl bg-secondary px-4 py-3">
        <span className="font-semibold">Focus next:</span> Chemistry, chemical bonding
      </p>
    </PreviewFrame>
  );
}

export function MentorPreview() {
  return (
    <PreviewFrame title="Mentor feedback">
      <div className="grid gap-3">
        <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-3">
          <p className="text-sm font-semibold text-primary">Your mentor</p>
          <p className="mt-1">
            Well done for finishing every quiz this week. Your algebra is improving. Before Friday,
            let us spend more time on comprehension passages.
          </p>
        </div>
        <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-primary-foreground">
          <p className="text-sm font-semibold">You</p>
          <p className="mt-1">Thank you. I will do two passages tomorrow and send my answers.</p>
        </div>
      </div>
    </PreviewFrame>
  );
}
