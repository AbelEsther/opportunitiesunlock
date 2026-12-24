import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Loading } from "@/components/study/StudyPage";
import type { AdminData } from "@/lib/account/admin";
import { canHaveStudents, schoolOfMentor } from "@/lib/account/groups";
import { useWaitingFor } from "@/lib/account/links";
import { studentReview } from "@/lib/account/review";
import { notReady, useMentorLimits, useSupport, type SupportRow } from "@/lib/account/support";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { plural } from "./board";
import { StartFollowUp } from "./FollowUpForm";
import { groupName, withNumber } from "./PeopleDesk";
import { matches, SearchBox } from "./SearchBox";

const linkClass = "font-semibold text-primary underline underline-offset-4";
const chip = (on: boolean) =>
  cn(
    "min-h-11 rounded-full border-2 border-foreground px-4 font-semibold",
    on ? "bg-foreground text-background" : "hover:bg-secondary",
  );

const kinds: Record<string, string> = {
  live: "live quiz",
  mock: "mock exam",
  readiness: "readiness test",
  practice: "practice test",
  quiz: "weekly quiz",
  quick: "quick quiz",
};
const reasons = {
  inactive: (row: SupportRow) =>
    row.inactive
      ? row.last_active
        ? `No activity since ${wat(row.last_active)}`
        : "Has not started studying"
      : null,
  missed: (row: SupportRow) =>
    row.missed
      ? `Missed ${row.missed} of ${plural(row.quizzes, "live quiz", "live quizzes")} in the last 30 days`
      : null,
  absent: (row: SupportRow) =>
    row.absent ? `Absent from ${plural(row.absent, "class", "classes")} in the last 30 days` : null,
  dropped: (row: SupportRow) =>
    row.drop_from === null
      ? null
      : `Latest ${kinds[row.drop_kind ?? ""] ?? "test"} was ${row.drop_to}%, down from about ${row.drop_from}%`,
};
type Reason = keyof typeof reasons;
const names: Record<Reason, string> = {
  inactive: "Inactive for 7 days",
  missed: "Missed quizzes",
  absent: "Missed classes",
  dropped: "Dropped in score",
};
const why = (row: SupportRow) =>
  (Object.keys(reasons) as Reason[]).flatMap((key) => reasons[key](row) ?? []);

/** Students who are inactive, missing things or doing worse. The database works it out. */
export function NeedsSupport() {
  const { data, error, isError } = useSupport();
  const [only, setOnly] = useState<Reason | "all">("all");
  const [search, setSearch] = useState("");
  const count = (key: Reason) => data?.filter((row) => reasons[key](row)).length ?? 0;
  // The people with the most reasons come first.
  const shown = (data ?? [])
    .filter(
      (row) =>
        (only === "all" || reasons[only](row)) &&
        matches(search, [row.name, row.group, row.mentor ?? "no mentor"]),
    )
    .sort((a, b) => why(b).length - why(a).length);
  return (
    <section aria-labelledby="support">
      <h2 id="support" className="text-3xl font-bold">
        Students who may need support
      </h2>
      <p className="mb-5 mt-2 max-w-3xl text-lg">
        Approved students who have not studied for 7 days, missed a live quiz or class, or scored at
        least 10% lower than before. This is a prompt to check on someone, not a judgement.
      </p>
      {isError ? (
        <p className="text-lg">{notReady(error)}</p>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Show">
            <button
              type="button"
              aria-pressed={only === "all"}
              className={chip(only === "all")}
              onClick={() => setOnly("all")}
            >
              All ({data.length})
            </button>
            {(Object.keys(names) as Reason[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={only === key}
                className={chip(only === key)}
                onClick={() => setOnly(key)}
              >
                {names[key]} ({count(key)})
              </button>
            ))}
          </div>
          <SearchBox
            label="Search students"
            placeholder="Student, mentor or group"
            value={search}
            onChange={setSearch}
          />
          {shown.length ? (
            <ul className="mt-5 grid max-w-4xl gap-4">
              {shown.slice(0, 200).map((row) => (
                <li key={row.id} className="grid gap-3 rounded-2xl border p-5">
                  <div>
                    <Link
                      to="/admin"
                      search={{ section: "students", open: row.id }}
                      className={cn(linkClass, "break-words text-lg")}
                    >
                      {row.name}
                    </Link>
                    <p className="text-muted-foreground">
                      {row.group}. Mentor: {row.mentor ?? "none"}
                    </p>
                  </div>
                  <ul className="grid list-disc gap-1 pl-5">
                    {why(row).map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                  <StartFollowUp person={row.id} reason={`${why(row).join(". ")}.`.slice(0, 500)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-lg">{data.length ? "Nobody matches." : "Nobody right now."}</p>
          )}
          <p className="mt-6 max-w-3xl text-muted-foreground">
            Activity means studying, tests, games, joining a live class or taking a live quiz. Using
            only the AI study tutor or messages is not counted.
          </p>
        </>
      )}
    </section>
  );
}

/** How many students each mentor has, and who has no mentor. */
export function Workload({ data }: { data: AdminData }) {
  const limits = useMentorLimits().data;
  const waiting = useWaitingFor("admin").data;
  const [search, setSearch] = useState("");
  const rows = data.mentors
    .filter((row) => canHaveStudents(data, row))
    .map((row) => {
      const students = data.students.filter(({ mentor_id }) => mentor_id === row.user_id).length;
      const limit = limits?.[row.user_id] ?? null;
      return {
        row,
        students,
        limit,
        state:
          students === 0
            ? "No students"
            : limit === null
              ? null
              : students > limit
                ? "Over their limit"
                : students === limit
                  ? "Full"
                  : `${limit - students} free`,
        group: groupName(data, schoolOfMentor(data, row.user_id)),
      };
    })
    .sort((a, b) => b.students - a.students || a.row.full_name.localeCompare(b.row.full_name));
  const most = Math.max(1, ...rows.map(({ students, limit }) => Math.max(students, limit ?? 0)));
  const without = data.students.filter(
    (row) =>
      studentReview(row) === "approved" &&
      !row.suspended &&
      !rows.some((mentor) => mentor.row.user_id === row.mentor_id),
  );
  const shown = rows.filter(({ row, group }) => matches(search, [withNumber(row), group]));
  return (
    <>
      <section aria-labelledby="workload">
        <h2 id="workload" className="text-3xl font-bold">
          Mentor workload
        </h2>
        <p className="mb-5 mt-2 max-w-3xl text-lg">
          How many students each approved mentor has, beside how many they said they could support.
        </p>
        <SearchBox
          label="Search mentors"
          placeholder="Name, number or group"
          value={search}
          onChange={setSearch}
        />
        {shown.length ? (
          <ul className="mt-4 max-w-4xl divide-y border-y">
            {shown.map(({ row, students, limit, state, group }) => (
              <li key={row.user_id} className="grid gap-2 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="min-w-0 break-words">
                    <Link
                      to="/admin"
                      search={{ section: "mentors", open: row.user_id }}
                      className={cn(linkClass, "text-lg")}
                    >
                      {withNumber(row)}
                    </Link>
                    <span className="block text-muted-foreground">{group}</span>
                  </span>
                  <span>
                    <strong className="font-display text-xl">{students}</strong>
                    {limit === null
                      ? ` ${students === 1 ? "student" : "students"}`
                      : ` of ${limit}`}
                    {state ? `. ${state}` : ""}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-secondary" aria-hidden="true">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      limit !== null && students > limit ? "bg-destructive" : "bg-primary",
                    )}
                    style={{ width: `${(students / most) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-lg">
            {rows.length ? "Nobody matches." : "No approved mentors yet."}
          </p>
        )}
      </section>
      <section aria-labelledby="without" className="mt-12">
        <h2 id="without" className="text-2xl font-bold">
          Students without a mentor ({without.length})
        </h2>
        {without.length ? (
          <ul className="mt-4 max-w-4xl divide-y border-y">
            {without.map((row) => (
              <li
                key={row.user_id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"
              >
                <Link
                  to="/admin"
                  search={{ section: "students", open: row.user_id }}
                  className={cn(linkClass, "min-w-0 break-words")}
                >
                  {withNumber(row)}
                </Link>
                <span className="text-muted-foreground">
                  {groupName(data, row.school_id)}.{" "}
                  {waiting?.[row.user_id]
                    ? `Waiting for ${waiting[row.user_id]}`
                    : row.consent_status === "pending"
                      ? "Needs consent first"
                      : "Ready for a mentor"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-lg">Every approved student has one.</p>
        )}
      </section>
    </>
  );
}
