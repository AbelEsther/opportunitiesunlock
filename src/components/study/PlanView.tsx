import { READING_TOPIC } from "@/lib/jamb/reading-text";
import { Link } from "@tanstack/react-router";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { EventRows } from "@/components/live/EventRows";
import { buttonClass } from "@/components/site/buttons";
import { datesOn } from "@/lib/jamb/dates";
import type { LiveEvent } from "@/lib/live/use-events";
import {
  currentWeek,
  sessionsLeft,
  slotTime,
  toDay,
  weekStart,
  type Plan,
  type Setup,
  type Slot,
} from "@/lib/study/plan";
import { percent } from "@/lib/study/session";
import { changeSlot, type StudyState } from "@/lib/study/store";
import { findSubject } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

/** One colour per subject, in the order the student chose them. */
const COLOURS = ["bg-primary", "bg-deep", "bg-sky", "bg-cta"] as const;
const colourOf = (setup: PlanSetup, subject: string) =>
  COLOURS[setup.subjects.indexOf(subject)] ?? COLOURS[0];

/** What the calendar needs to know about the person's subjects and times. */
export type PlanSetup = Pick<Setup, "subjects" | "startTime">;

/**
 * The study plan by week or by month. With `study` it is the student’s own, and they can change it.
 * Without, someone else is looking, so nothing in it can be changed or opened.
 */
export function PlanView({
  study,
  plan,
  setup,
  events,
  start = "week",
}: {
  study?: StudyState;
  plan: Plan;
  setup: PlanSetup;
  events: LiveEvent[];
  start?: "week" | "month";
}) {
  const [view, setView] = useState(start);
  const done = plan.slots.filter((slot) => slot.done).length;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="flex rounded-full border-2 border-foreground p-1"
          role="group"
          aria-label="View"
        >
          {(["week", "month"] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className={cn(
                "min-h-11 rounded-full px-6 font-semibold capitalize",
                view === name && "bg-foreground text-background",
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="font-medium">
          {done} of {plan.slots.length} sessions done
        </p>
      </div>
      <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2" aria-label="Subject colours">
        {setup.subjects.map((subject) => (
          <li key={subject} className="inline-flex items-center gap-2">
            <span className={cn("arch h-5 w-3.5", colourOf(setup, subject))} aria-hidden="true" />
            {subject}
          </li>
        ))}
      </ul>
      {view === "week" ? (
        <WeekView {...(study ? { study } : {})} plan={plan} setup={setup} events={events} />
      ) : (
        <MonthView plan={plan} setup={setup} events={events} mine={study !== undefined} />
      )}
      {study ? (
        <Link to="/get-started" className={buttonClass("outline", "mt-12")}>
          Change my subjects or study times
        </Link>
      ) : null}
    </div>
  );
}

function Stepper({
  title,
  detail,
  previous,
  next,
}: {
  title: string;
  detail?: string;
  previous: { label: string; go: (() => void) | null };
  next: { label: string; go: (() => void) | null };
}) {
  const arrow =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground disabled:opacity-30";
  return (
    <div className="mt-10 flex items-center justify-between gap-3">
      <button
        type="button"
        aria-label={previous.label}
        className={arrow}
        disabled={!previous.go}
        onClick={() => previous.go?.()}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <h2 className="text-center text-2xl font-bold" aria-live="polite">
        {title}
        {detail ? (
          <span className="mt-1 block font-sans text-base font-medium tracking-normal text-muted-foreground">
            {detail}
          </span>
        ) : null}
      </h2>
      <button
        type="button"
        aria-label={next.label}
        className={arrow}
        disabled={!next.go}
        onClick={() => next.go?.()}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function WeekView({
  study,
  plan,
  setup,
  events: all,
}: {
  study?: StudyState;
  plan: Plan;
  setup: PlanSetup;
  events: LiveEvent[];
}) {
  const now = currentWeek(plan, new Date());
  const [week, setWeek] = useState(now);
  const start = weekStart(plan, week);
  const dates = Array.from({ length: 7 }, (_, i) => toDay(addDays(start, i)));
  const slots = plan.slots.filter((slot) => slot.week === week);
  const moved = plan.slots.some((slot) => slot.from === week);
  const brought = slots.filter((slot) => slot.from && !slot.done).length;
  const used = dates.filter((date) => slots.some((slot) => slot.date === date));
  const events = all.filter(({ date }) => dates.includes(date));

  return (
    <section>
      <Stepper
        title={`Week ${week} of ${plan.weeks}`}
        detail={`${format(start, "d MMM")} to ${format(addDays(start, 6), "d MMM")}`}
        previous={{ label: "Previous week", go: week > 1 ? () => setWeek(week - 1) : null }}
        next={{ label: "Next week", go: week < plan.weeks ? () => setWeek(week + 1) : null }}
      />
      {brought ? (
        <p className="mt-6 rounded-2xl bg-tint px-5 py-4 text-lg">
          {brought} unfinished {brought === 1 ? "session has" : "sessions have"} moved here from
          earlier weeks.
          {study
            ? " If it is too much, use “Change my subjects or study times” below to make a new plan."
            : ""}
        </p>
      ) : null}
      {events.length ? (
        <div className="mt-6">
          <h3 className="mb-3 text-xl font-bold">Live this week</h3>
          <EventRows events={events} links={study !== undefined} />
        </div>
      ) : null}
      {used.length ? (
        <div className="mt-6 divide-y border-y">
          {used.map((date) => (
            <DayRow
              key={date}
              date={date}
              slots={slots.filter((slot) => slot.date === date)}
              setup={setup}
              dates={dates}
              mine={study !== undefined}
            />
          ))}
        </div>
      ) : (
        <p className="mt-6 text-lg">
          {moved
            ? `The sessions ${study ? "you" : "they"} did not finish have moved on.`
            : "There are no study days left in this week."}
        </p>
      )}
      {study && (slots.length || moved) ? (
        <QuizRow study={study} plan={plan} week={week} open={week <= now} />
      ) : null}
    </section>
  );
}

function DayRow({
  date,
  slots,
  setup,
  dates,
  mine,
}: {
  date: string;
  slots: Slot[];
  setup: PlanSetup;
  dates: string[];
  mine: boolean;
}) {
  const isToday = date === toDay(new Date());
  // A label only where there is a box to tick.
  const Line = mine ? "label" : "div";
  return (
    <div className="grid gap-4 py-6 md:grid-cols-[11rem_minmax(0,1fr)]">
      <h3 className="text-xl font-bold">
        {format(parseISO(date), "EEEE")}
        <span className="block font-sans text-base font-medium tracking-normal text-muted-foreground">
          {format(parseISO(date), "d MMMM")}
          {isToday ? <strong className="text-primary"> (today)</strong> : null}
        </span>
      </h3>
      <ul className="grid gap-3">
        {slots.map((slot, position) => (
          <li key={slot.id} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Line className="flex min-w-0 flex-1 basis-64 items-center gap-3 has-[input]:cursor-pointer">
              {mine ? (
                <input
                  type="checkbox"
                  className="size-6 shrink-0 accent-primary"
                  checked={slot.done}
                  onChange={(event) =>
                    changeSlot(
                      slot.id,
                      event.target.checked
                        ? { done: true, doneOn: new Date().toISOString() }
                        : { done: false },
                    )
                  }
                />
              ) : null}
              <span
                className={cn("arch h-9 w-6 shrink-0", colourOf(setup, slot.subject))}
                aria-hidden="true"
              />
              <span className={cn("min-w-0", slot.done && "text-muted-foreground line-through")}>
                <span className="block font-semibold leading-snug">{slot.topic}</span>
                <span className="block text-sm">
                  {slotTime(setup, position)}, {slot.subject}
                  {slot.from ? `, moved from week ${slot.from}` : ""}
                  {mine ? null : <strong>{slot.done ? ", done" : ", not done yet"}</strong>}
                </span>
              </span>
            </Line>
            {mine ? (
              <div className="flex items-center gap-2 pl-9 sm:pl-0">
                <select
                  aria-label={`Move ${slot.topic} to another day`}
                  className="min-h-11 rounded-full border-2 border-input bg-background px-3 text-sm font-medium"
                  value={slot.date}
                  onChange={(event) => changeSlot(slot.id, { date: event.target.value })}
                >
                  {dates.map((day) => (
                    <option key={day} value={day}>
                      {format(parseISO(day), "EEE d MMM")}
                    </option>
                  ))}
                </select>
                {slot.topic === READING_TOPIC ? (
                  <>
                    <Link
                      to="/practice/wounds-to-wings"
                      aria-label="Practise the reading text"
                      className="inline-flex min-h-11 items-center px-2 font-semibold text-primary underline underline-offset-4"
                    >
                      Practise
                    </Link>
                    <Link
                      to="/reading-text"
                      className="inline-flex min-h-11 items-center px-2 font-semibold text-primary underline underline-offset-4"
                    >
                      About the book
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/practice/$subject"
                      params={{ subject: findSubject(slot.subject)?.slug ?? "" }}
                      aria-label={`Practise ${slot.subject}`}
                      className="inline-flex min-h-11 items-center px-2 font-semibold text-primary underline underline-offset-4"
                    >
                      Practise
                    </Link>
                    <Link
                      to="/study-tutor"
                      search={{ subject: slot.subject, topic: slot.topic }}
                      aria-label={`Explain this topic: ${slot.topic}`}
                      className="inline-flex min-h-11 items-center px-2 font-semibold text-primary underline underline-offset-4"
                    >
                      Explain
                    </Link>
                  </>
                )}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuizRow({
  study,
  plan,
  week,
  open,
}: {
  study: StudyState;
  plan: Plan;
  week: number;
  open: boolean;
}) {
  const left = sessionsLeft(plan, week);
  const movedLeft = plan.slots.filter((slot) => slot.from === week && !slot.done).length;
  const session = study.sessions[`quiz:${week}`];
  const last = study.results
    .filter((result) => result.kind === "quiz" && result.week === week)
    .at(-1);
  return (
    <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-tint px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="text-xl font-bold">Week {week} quiz</h3>
        <p className="mt-1 text-muted-foreground">
          {last
            ? `Your score: ${percent(last.right, last.total)}% (${last.right} of ${last.total}).`
            : open
              ? left
                ? movedLeft
                  ? `Locked. ${movedLeft} ${movedLeft === 1 ? "session" : "sessions"} from this week moved to week ${currentWeek(plan, new Date())}. Tick ${movedLeft === 1 ? "it" : "them"} there to open this quiz.`
                  : `Locked. Finish and tick ${left === 1 ? "your last session" : `the ${left} sessions left`} this week to open it.`
                : "You have finished this week’s study, so the quiz is open."
              : "Opens when this week begins."}
        </p>
      </div>
      {open && (left === 0 || session?.finished) ? (
        <Link
          to="/weekly-quiz/$week"
          params={{ week: String(week) }}
          className={buttonClass(last ? "outline" : "cta", "shrink-0")}
        >
          {session ? (session.finished ? "See answers" : "Continue the quiz") : "Take the quiz"}
        </Link>
      ) : null}
    </div>
  );
}

function MonthView({
  plan,
  setup,
  events,
  mine,
}: {
  plan: Plan;
  setup: PlanSetup;
  events: LiveEvent[];
  mine: boolean;
}) {
  const today = toDay(new Date());
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState(today);
  const first = startOfMonth(parseISO(plan.startDate));
  // Goes on to March so that students can always reach the exam dates.
  const last = startOfMonth(
    parseISO([plan.slots.at(-1)?.date ?? plan.startDate, "2027-03-25"].sort().at(-1)!),
  );
  const monday = { weekStartsOn: 1 } as const;
  const days = eachDayOfInterval({
    start: startOfWeek(month, monday),
    end: endOfWeek(endOfMonth(month), monday),
  });
  const chosen = plan.slots.filter((slot) => slot.date === selected);
  const live = events.filter(({ date }) => date === selected);
  const chosenWeek = chosen[0]?.week;

  return (
    <section>
      <Stepper
        title={format(month, "MMMM yyyy")}
        previous={{
          label: "Previous month",
          go: month > first ? () => setMonth(addMonths(month, -1)) : null,
        }}
        next={{
          label: "Next month",
          go: month < last ? () => setMonth(addMonths(month, 1)) : null,
        }}
      />
      <div className="mt-6 grid grid-cols-7 gap-1 sm:gap-2">
        {days.slice(0, 7).map((day) => (
          <p key={day.toISOString()} className="text-center text-sm font-semibold">
            {format(day, "EEE")}
          </p>
        ))}
        {days.map((day) => {
          const date = toDay(day);
          const slots = plan.slots.filter((slot) => slot.date === date);
          const jamb = datesOn(date);
          const joined = events.filter((event) => event.date === date);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === selected}
              aria-label={`${format(day, "d MMMM")}, ${slots.length} ${slots.length === 1 ? "session" : "sessions"}${jamb.map(({ title }) => `, JAMB: ${title}`).join("")}${joined.map(({ detail, title }) => `, ${detail}: ${title}`).join("")}`}
              onClick={() => setSelected(date)}
              className={cn(
                "flex min-h-14 flex-col items-center gap-1.5 rounded-lg border-2 p-1 sm:min-h-20 sm:p-2",
                date === selected ? "border-primary bg-secondary" : "border-border",
                !isSameMonth(day, month) && "opacity-45",
              )}
            >
              <span
                className={cn(
                  "font-semibold",
                  date === today && "rounded-full bg-deep px-2 text-deep-foreground",
                )}
              >
                {format(day, "d")}
              </span>
              {jamb.length ? (
                <span
                  className="rounded bg-foreground px-1 text-xs font-bold text-background"
                  aria-hidden="true"
                >
                  JAMB
                </span>
              ) : null}
              {joined.length ? (
                <span
                  className="rounded border-2 border-foreground px-0.5 text-xs font-bold"
                  aria-hidden="true"
                >
                  Live
                </span>
              ) : null}
              <span className="flex gap-0.5" aria-hidden="true">
                {slots.map((slot) => (
                  <span
                    key={slot.id}
                    className={cn("arch h-3 w-2 sm:h-5 sm:w-3.5", colourOf(setup, slot.subject))}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {datesOn(selected).map((item) => (
        <p key={item.id} className="mt-8 rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          <strong>JAMB: {item.title}.</strong> {item.note}
        </p>
      ))}
      {live.length ? (
        <div className="mt-8">
          <EventRows events={live} links={mine} />
        </div>
      ) : null}
      {chosen.length && chosenWeek !== undefined ? (
        <div className="mt-8 border-y">
          <DayRow
            date={selected}
            slots={chosen}
            setup={setup}
            mine={mine}
            dates={Array.from({ length: 7 }, (_, i) =>
              toDay(addDays(weekStart(plan, chosenWeek), i)),
            )}
          />
        </div>
      ) : (
        <p className="mt-8 text-lg">
          {live.length ? "No study sessions are" : "Nothing is"} planned for{" "}
          {format(parseISO(selected), "EEEE d MMMM")}.
        </p>
      )}
    </section>
  );
}
