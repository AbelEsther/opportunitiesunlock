import { Link } from "@tanstack/react-router";
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  getISODay,
  parseISO,
  startOfMonth,
} from "date-fns";
import { useEffect, useState } from "react";

import { countdown, dateText, keyDates, type KeyDate } from "@/lib/jamb/dates";
import { cn } from "@/lib/utils";

import { linkClass } from "./parts";

const exam = keyDates.find(({ id }) => id === "exam");

/** Every date as a card, with a countdown to the main exam above them. */
export function KeyDates() {
  // The countdown depends on the student's own clock, so it appears once the page has loaded.
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);
  return (
    <>
      {exam?.start ? <ExamCountdown exam={exam} start={exam.start} today={today} /> : null}
      <ol className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {keyDates.map((date) => (
          <DateCard key={date.id} date={date} left={today ? countdown(date, today) : null} />
        ))}
      </ol>
      <p className="mt-6">
        Confirmed dates also appear in the month view of your{" "}
        <Link to="/study-plan" className={linkClass}>
          study plan
        </Link>
        .
      </p>
    </>
  );
}

function ExamCountdown({
  exam,
  start,
  today,
}: {
  exam: KeyDate;
  start: string;
  today: Date | null;
}) {
  const days = today ? differenceInCalendarDays(parseISO(start), today) : null;
  return (
    <div className="on-colour mt-6 grid items-center gap-8 rounded-3xl bg-deep p-6 text-deep-foreground sm:p-10 md:grid-cols-[minmax(0,1fr)_20rem] md:gap-12">
      <div>
        <h3 className="text-2xl font-bold">{exam.title}</h3>
        {/* The space is kept while the page loads, so nothing below it jumps. */}
        <p className="mt-3 min-h-28 font-display font-extrabold leading-none sm:min-h-36">
          {days === null ? null : days > 0 ? (
            <>
              <span className="block text-7xl text-cta sm:text-8xl">{days}</span>
              <span className="mt-2 block text-3xl">{days === 1 ? "day to go" : "days to go"}</span>
            </>
          ) : today ? (
            <span className="block text-4xl text-cta">{countdown(exam, today)}</span>
          ) : null}
        </p>
        <p className="mt-4 text-xl font-semibold">{dateText(exam)}</p>
        <p className="mt-2 max-w-lg">{exam.note}</p>
      </div>
      <Month start={start} end={exam.end ?? start} />
    </div>
  );
}

/** The month of the exam, with the exam days in orange. The dates are in words beside it. */
function Month({ start, end }: { start: string; end: string }) {
  const first = startOfMonth(parseISO(start));
  const days = eachDayOfInterval({ start: first, end: endOfMonth(first) });
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-80 overflow-hidden rounded-2xl bg-white text-[#1c1838] shadow-lift"
    >
      <p className="bg-cta px-4 py-3 text-center font-display text-xl font-bold text-cta-foreground">
        {format(first, "MMMM yyyy")}
      </p>
      <div className="grid grid-cols-7 gap-y-1 p-3 text-center text-sm font-semibold">
        {["M", "T", "W", "T", "F", "S", "S"].map((name, index) => (
          <span key={index} className="py-1 opacity-70">
            {name}
          </span>
        ))}
        {days.map((day, index) => {
          const iso = format(day, "yyyy-MM-dd");
          const on = iso >= start && iso <= end;
          return (
            <span
              key={iso}
              style={index === 0 ? { gridColumnStart: getISODay(day) } : undefined}
              className={cn(
                "grid h-9 place-content-center",
                on && "bg-[#ffd9a8] font-bold",
                (iso === start || (on && getISODay(day) === 1)) && "rounded-l-full",
                (iso === end || (on && getISODay(day) === 7)) && "rounded-r-full",
              )}
            >
              {day.getDate()}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function DateCard({ date, left }: { date: KeyDate; left: string | null }) {
  const over = left === "Finished";
  const now = left === "Today" || left?.startsWith("Open now");
  const first = date.start ? parseISO(date.start) : null;
  return (
    <li
      className={cn(
        "flex gap-4 rounded-2xl border-2 p-5",
        now ? "border-cta" : "border-input",
        over && "bg-muted",
      )}
    >
      {/* A page from a wall calendar. The date is in words beside it. */}
      <span
        aria-hidden="true"
        className="h-fit w-16 shrink-0 overflow-hidden rounded-xl border-2 border-foreground bg-background text-center font-display font-bold"
      >
        <span
          className={cn(
            "block py-0.5 text-sm",
            over || !first ? "bg-tint-strong" : "bg-primary text-primary-foreground",
          )}
        >
          {first ? format(first, "MMM") : "Soon"}
        </span>
        <span className="block py-1 text-3xl">{first ? first.getDate() : "?"}</span>
      </span>
      <div className="min-w-0">
        <h3 className="text-xl font-bold leading-snug">{date.title}</h3>
        <p className="mt-1 font-semibold">{dateText(date)}</p>
        <p className="mt-2 flex flex-wrap gap-2 text-base font-semibold">
          {date.start ? (
            <span className="rounded-full bg-secondary px-3 py-1">Confirmed</span>
          ) : null}
          {left ? (
            <span className={cn("rounded-full px-3 py-1", now && "bg-cta text-cta-foreground")}>
              {left}
            </span>
          ) : null}
        </p>
        <p className="mt-2 text-base text-muted-foreground">{date.note}</p>
      </div>
    </li>
  );
}
