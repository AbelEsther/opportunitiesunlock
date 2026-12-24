import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useState } from "react";

import { useMyStudents } from "@/components/account/MentorStudents";
import { matches, SearchBox } from "@/components/admin/SearchBox";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { AdminData } from "@/lib/account/admin";
import { listMenteeTutorUse, listTutorUse } from "@/lib/account/admin.functions";
import { viewing } from "@/lib/account/view-as";
import { numberOf } from "@/lib/account/number";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import { percent, type TopicScore } from "@/lib/study/session";
import { DAILY_LIMIT } from "@/lib/tutor/schema";
import { lastWeek, nigerianDay } from "@/lib/tutor/use";

type Row = { id: string; name: string; email?: string; subjects: string[] };

/** For administrators: every student. */
export function TutorUse({ data }: { data: AdminData }) {
  return (
    <UseList
      everyone
      students={data.students.map((row) => ({
        id: row.user_id,
        name: row.full_name,
        email: row.email,
        subjects: row.subjects,
      }))}
    />
  );
}

/** For a mentor: the students linked with them. */
export function MenteeTutorUse({ id }: { id: string }) {
  const { data, isError } = useMyStudents(id);
  if (isError) return <p className="text-lg">We could not load your students. Try again.</p>;
  if (!data) return <Loading />;
  return (
    <UseList
      students={data.map((row) => ({
        id: row.user_id,
        name: `${row.preferred_name}${numberOf(row) ? ` (${numberOf(row)})` : ""}`,
        subjects: row.subjects,
      }))}
    />
  );
}

/** Which students use the AI study tutor, how much, and how their tutor quizzes went. */
function UseList({ students, everyone = false }: { students: Row[]; everyone?: boolean }) {
  const query = useQuery({
    queryKey: [everyone ? "admin" : "account", "tutor-use"],
    refetchInterval: 60_000,
    // A made-up account has nobody to list.
    queryFn: async () => (viewing() ? [] : everyone ? listTutorUse() : listMenteeTutorUse()),
  });
  const ids = students.map(({ id }) => id);
  const quizzes = useQuery({
    queryKey: [everyone ? "admin" : "account", "tutor-quizzes"],
    enabled: ids.length > 0,
    queryFn: async () => {
      const all = supabase
        .from("study_results")
        .select("id, student_id, topics, right, total, taken_at")
        .eq("kind", "tutor");
      const { data, error } = await (everyone ? all : all.in("student_id", ids))
        .order("taken_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const [search, setSearch] = useState("");
  const now = new Date();
  const today = nigerianDay(now);
  const rows = (query.data ?? [])
    .flatMap((use) => {
      const student = students.find(({ id }) => id === use.id);
      const latest = use.last ?? Object.keys(use.days).sort().at(-1) ?? "";
      return student
        ? { student, use, latest, today: use.days[today] ?? 0, week: lastWeek(use, now) }
        : [];
    })
    .sort((a, b) => b.latest.localeCompare(a.latest));
  const cards = [
    ["Students today", rows.filter((row) => row.today > 0).length],
    ["Students in the last 7 days", rows.filter((row) => row.week > 0).length],
    ["Questions in the last 7 days", rows.reduce((sum, row) => sum + row.week, 0)],
  ] as const;

  const shown = rows.filter(({ student }) =>
    matches(search, [student.name, student.email, ...student.subjects]),
  );

  return (
    <section>
      <h2 className="text-3xl font-bold">
        {everyone ? "Students" : "My students"} using the {site.tutorLabel}
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        You can see who uses it and how often. You cannot see what they ask, because the site does
        not keep conversations with the tutor.
      </p>
      {query.isError ? (
        <div className="mt-6">
          <p className="text-lg">We could not load this. Check your connection.</p>
          <button
            type="button"
            className={buttonClass("cta", "mt-4")}
            onClick={() => void query.refetch()}
          >
            Try again
          </button>
        </div>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-3">
            {cards.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-tint p-5">
                <dt className="font-semibold">{label}</dt>
                <dd className="mt-2 font-display text-3xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {rows.length ? (
            <div className="mt-8">
              <SearchBox
                label="Search students"
                placeholder={everyone ? "Name, email or subject" : "Name or subject"}
                value={search}
                onChange={setSearch}
              />
            </div>
          ) : null}
          {shown.length ? (
            <ul className="mt-6 divide-y border-y">
              {shown.map(({ student, use, latest, today, week }) => {
                const own = (quizzes.data ?? [])
                  .filter(({ student_id }) => student_id === student.id)
                  .slice(0, 5);
                return (
                  <li key={student.id} className="py-5">
                    <p className="text-lg font-semibold">{student.name}</p>
                    <p className="break-words text-muted-foreground">
                      {student.email ? `${student.email}. ` : ""}Last used{" "}
                      {use.last ? wat(use.last) : format(parseISO(latest), "d MMM yyyy")}.
                    </p>
                    <p className="mt-2">
                      Today: <strong>{today}</strong> of {DAILY_LIMIT} questions. Last 7 days:{" "}
                      <strong>{week}</strong>.
                    </p>
                    {own.length ? (
                      <p className="mt-1 break-words">
                        Tutor quizzes:{" "}
                        {own
                          .map(({ topics, right, total }) => {
                            const [first] = topics as TopicScore[];
                            return `${first ? `${first.subject}, ${first.topic}` : "Quiz"} (${percent(right, total)}%)`;
                          })
                          .join("; ")}
                        .
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-6 text-lg">
              {rows.length
                ? "No students found."
                : everyone
                  ? "No student has used the tutor yet."
                  : "None of your students has used the tutor yet."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
