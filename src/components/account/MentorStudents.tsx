import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useState, type ReactNode } from "react";

import { matches } from "@/components/admin/SearchBox";
import {
  Composer,
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading, ScoreBar } from "@/components/study/StudyPage";
import { endsWhen } from "@/components/study/WeekReminder";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { chatsKey, sendChat } from "@/lib/account/chats";
import { friendly } from "@/lib/account/details";
import { isBehind, usePlans, type StudentPlan } from "@/lib/account/mentor-plans";
import { numberOf } from "@/lib/account/number";
import { useAccount } from "@/lib/account/use-account";
import { useLive } from "@/lib/live/api";
import type { MenteeProgress } from "@/lib/live/types";
import { nameOf } from "@/lib/study/progress";
import { percent, weakTopics, type Result, type TopicScore } from "@/lib/study/session";

import { site } from "@/lib/site";

import { rules } from "./Chats";
import { PlanPane } from "./PlanPane";

export const useMyStudents = (id: string) =>
  useQuery({
    queryKey: ["account", "mentor-students", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        // Everything, because asking for a number by name fails until member-numbers.sql is applied.
        .select("*")
        .eq("mentor_id", id)
        .order("preferred_name");
      if (error) throw error;
      return data;
    },
  });

type Student = Tables<"students">;
type SavedResult = Pick<
  Tables<"study_results">,
  "id" | "student_id" | "kind" | "week" | "subjects" | "topics" | "right" | "total" | "taken_at"
>;
const withNumber = (student: Student) => {
  const number = numberOf(student);
  return `${student.preferred_name}${number ? ` (${number})` : ""}`;
};
const nameOfResult = (row: SavedResult) =>
  nameOf({ ...row, kind: row.kind as Result["kind"], topics: row.topics as TopicScore[] });

/** The mentor’s students on the left, and one student’s work beside them. Laid out like Messages. */
export function MentorStudents({
  id,
  grouped,
  view = "work",
}: {
  id: string;
  grouped: boolean;
  /** Their scores, or their study plan and calendar. */
  view?: "work" | "plan";
}) {
  const plansOnly = view === "plan";
  // An administrator who mentors gives themselves students from their own pages.
  const asks = useAccount().status === "mentor";
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<"all" | "behind">("all");
  const students = useMyStudents(id);
  // Missing until the live quizzes and classes are switched on, so no error is shown for it.
  const live = useLive<MenteeProgress[]>("mentee_progress", {}, { who: id });
  const plans = usePlans(id).data ?? [];
  const results = useQuery({
    queryKey: ["account", "mentor-results", id],
    enabled: (students.data?.length ?? 0) > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_results")
        .select("id, student_id, kind, week, subjects, topics, right, total, taken_at")
        .in("student_id", students.data?.map((student) => student.user_id) ?? [])
        .order("taken_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const planOf = (who: string) => plans.find(({ student_id }) => student_id === who);
  const workOf = (who: string) => results.data?.filter(({ student_id }) => student_id === who);
  const behind = (who: string) => {
    const plan = planOf(who);
    return plan !== undefined && isBehind(plan);
  };
  const all = students.data ?? [];
  const shown = all.filter(
    (row) =>
      (only === "all" || behind(row.user_id)) &&
      matches(search, [withNumber(row), ...row.subjects]),
  );
  const chosen = all.find(({ user_id }) => user_id === open);
  return (
    <section aria-labelledby="my-students">
      <h2 id="my-students" className="text-3xl font-bold">
        {plansOnly ? site.studentPlansLabel : "My students"}
        {students.data ? ` (${all.length})` : ""}
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        {plansOnly
          ? "Open a student to see their study plan and calendar. Only they can change it."
          : "Open a student to see their scores, or to write to them."}{" "}
        {asks ? (
          <Link
            to="/dashboard"
            search={{ section: "ask" }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Ask for more students
          </Link>
        ) : null}
      </p>
      {students.isError ? (
        <p className="text-lg">We could not load your students. Try again.</p>
      ) : !students.data ? (
        <Loading />
      ) : (
        <Mailbox
          label={plansOnly ? site.studentPlansLabel : "My students"}
          items={shown.map((row): MailItem => {
            const plan = planOf(row.user_id);
            const last = workOf(row.user_id)?.[0];
            return {
              id: row.user_id,
              name: withNumber(row),
              about: plan
                ? `Week ${plan.week}: ${plan.week_done} of ${plan.week_total} sessions done`
                : "No study plan yet",
              preview: last
                ? `${nameOfResult(last)}: ${percent(last.right, last.total)}%`
                : results.data
                  ? "No scores yet"
                  : results.isError
                    ? ""
                    : "Loading scores…",
              at: last?.taken_at ?? row.linked_at ?? row.created_at,
              ...(behind(row.user_id) ? { flag: { text: "Behind", tone: "alert" as const } } : {}),
            };
          })}
          open={open}
          onOpen={setOpen}
          search={{ label: "Search name or subject", value: search, onChange: setSearch }}
          empty={
            all.length
              ? "Nobody is behind this week."
              : "You will see your students here once they are linked with you."
          }
          placeholder={
            all.length
              ? plansOnly
                ? "Choose a student to see their plan and calendar."
                : "Choose a student to see how they are doing."
              : "You have no students yet."
          }
          filters={
            <select
              aria-label="Show"
              className="min-h-11 w-full rounded-full border bg-background px-4"
              value={only}
              onChange={(event) => setOnly(event.target.value as typeof only)}
            >
              <option value="all">All my students</option>
              <option value="behind">
                Behind this week ({all.filter(({ user_id }) => behind(user_id)).length})
              </option>
            </select>
          }
        >
          {chosen && plansOnly ? (
            <PlanPane
              key={chosen.user_id}
              student={chosen}
              name={withNumber(chosen)}
              onBack={() => setOpen(null)}
            />
          ) : chosen ? (
            <StudentPane
              key={chosen.user_id}
              student={chosen}
              plan={planOf(chosen.user_id)}
              work={workOf(chosen.user_id)}
              failed={results.isError}
              live={live.data?.find((row) => row.id === chosen.user_id)}
              grouped={grouped}
              onBack={() => setOpen(null)}
            />
          ) : null}
        </Mailbox>
      )}
    </section>
  );
}

const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-2xl border bg-background p-4 @3xl:p-5">
    <h4 className="mb-3 text-lg font-bold">{title}</h4>
    {children}
  </section>
);
function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <li className="rounded-2xl border bg-background p-4">
      <span className="block text-sm font-semibold text-muted-foreground">{label}</span>
      <span className="mt-1 block font-display text-3xl font-bold">{value}</span>
      <span className="block break-words text-sm text-muted-foreground">{note}</span>
    </li>
  );
}
const SHOWN = 6;

function StudentPane({
  student,
  plan,
  work,
  failed,
  live,
  grouped,
  onBack,
}: {
  student: Student;
  plan: StudentPlan | undefined;
  /** Newest first. Undefined until it has loaded. */
  work: SavedResult[] | undefined;
  failed: boolean;
  live: MenteeProgress | undefined;
  grouped: boolean;
  onBack: () => void;
}) {
  const [every, setEvery] = useState(false);
  const rows = work ?? [];
  const first = rows.filter(({ kind }) => kind === "readiness").at(-1);
  const quiz = rows.find(({ kind }) => kind === "quiz");
  const last = rows[0];
  // From everything they have done, but only topics with enough questions to mean something.
  const topics = new Map<string, TopicScore>();
  for (const { topics: list } of rows)
    for (const score of list as TopicScore[]) {
      const key = `${score.subject}/${score.topic}`;
      const old = topics.get(key);
      topics.set(key, {
        ...score,
        right: score.right + (old?.right ?? 0),
        total: score.total + (old?.total ?? 0),
      });
    }
  const weak = weakTopics({ topics: [...topics.values()].filter(({ total }) => total >= 3) }).slice(
    0,
    6,
  );
  const missed = live ? live.classes.total - live.classes.attended : 0;
  return (
    <>
      <PaneHead
        name={withNumber(student)}
        about={`${student.subjects.join(", ")}. Exam year ${student.exam_year}`}
        onBack={onBack}
      />
      <PaneBody label="Student">
        {plan && isBehind(plan) ? (
          <p className="flex flex-wrap items-center gap-2">
            <Flag text="Behind" tone="alert" />
            <strong>
              {plan.week_total - plan.week_done} sessions left, and the week ends{" "}
              {endsWhen(plan.days_left ?? 0)}.
            </strong>
          </p>
        ) : null}
        <ul className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
          <Figure
            label="This week"
            value={plan ? `${plan.week_done}/${plan.week_total}` : "–"}
            note={plan ? `sessions, week ${plan.week} of ${plan.weeks}` : "No study plan yet"}
          />
          <Figure
            label="Whole plan"
            value={plan ? `${percent(plan.done, plan.total)}%` : "–"}
            note={plan ? `${plan.done} of ${plan.total} sessions` : "No study plan yet"}
          />
          <Figure
            label="Readiness test"
            value={first ? `${percent(first.right, first.total)}%` : "–"}
            note={first ? format(parseISO(first.taken_at), "d MMM yyyy") : "Not taken yet"}
          />
          <Figure
            label={quiz ? "Last weekly quiz" : "Last score"}
            value={
              quiz
                ? `${percent(quiz.right, quiz.total)}%`
                : last
                  ? `${percent(last.right, last.total)}%`
                  : "–"
            }
            note={quiz ? `Week ${quiz.week}` : last ? nameOfResult(last) : "No scores yet"}
          />
        </ul>
        <Link
          to="/dashboard"
          search={{ section: "plans", open: student.user_id }}
          resetScroll={false}
          className={smallButton("outline", "justify-self-start")}
        >
          See their plan and calendar
        </Link>
        <div className="grid items-start gap-4 @4xl:grid-cols-2">
          <Box title="Scores">
            {failed ? (
              <p>We could not load their scores.</p>
            ) : !work ? (
              <Loading>Loading scores</Loading>
            ) : rows.length ? (
              <>
                <ul className="grid gap-4">
                  {(every ? rows : rows.slice(0, SHOWN)).map((row) => (
                    <li key={row.id}>
                      <ScoreBar
                        label={nameOfResult(row)}
                        value={percent(row.right, row.total)}
                        detail={`${row.right} of ${row.total}`}
                      />
                      <p className="mt-1 text-sm text-muted-foreground">
                        {format(parseISO(row.taken_at), "d MMM yyyy")}
                      </p>
                    </li>
                  ))}
                </ul>
                {rows.length > SHOWN ? (
                  <button
                    type="button"
                    className="mt-3 min-h-11 font-semibold text-primary underline underline-offset-4"
                    onClick={() => setEvery(!every)}
                  >
                    {every ? "Show fewer" : `Show all ${rows.length}`}
                  </button>
                ) : null}
              </>
            ) : (
              <p>
                No scores yet. They appear here after {student.preferred_name} logs in and studies.
              </p>
            )}
          </Box>
          <div className="grid gap-4">
            <Box title="Topics to work on">
              {weak.length ? (
                <ul className="grid gap-4">
                  {weak.map((score) => (
                    <li key={`${score.subject}/${score.topic}`}>
                      <ScoreBar
                        label={score.topic}
                        value={percent(score.right, score.total)}
                        detail={`${score.right} of ${score.total}`}
                      />
                      <p className="mt-1 text-sm text-muted-foreground">{score.subject}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {rows.length
                    ? "None so far. A topic shows here when they score low in it."
                    : "We need some scores first."}
                </p>
              )}
            </Box>
            {live && live.classes.total + live.quizzes.length > 0 ? (
              <Box title="Live classes and quizzes">
                <ul className="grid gap-2">
                  {live.classes.total ? (
                    <li>
                      Classes: attended {live.classes.attended}, missed {missed}.
                    </li>
                  ) : null}
                  {live.quizzes.slice(0, 5).map((item) => (
                    <li key={item.title + item.closed} className="break-words">
                      {item.title}:{" "}
                      <strong>
                        {item.right === null
                          ? "not completed"
                          : `${percent(item.right, item.of)}% (${item.right} of ${item.of})`}
                      </strong>
                    </li>
                  ))}
                </ul>
              </Box>
            ) : null}
          </div>
        </div>
      </PaneBody>
      <WriteTo student={student} grouped={grouped} />
    </>
  );
}

/** Starts a chat with the student, or goes on with the one they have, and opens it. */
function WriteTo({ student, grouped }: { student: Student; grouped: boolean }) {
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!body.trim()) return setError("Write your message first.");
    setBusy(true);
    setError("");
    try {
      const chat = await sendChat(null, student.user_id, body);
      await queries.invalidateQueries({ queryKey: chatsKey });
      return await navigate({
        to: "/dashboard",
        search: { section: "messages", open: chat },
        resetScroll: false,
      });
    } catch (problem) {
      setError(friendly(problem as Error));
      return setBusy(false);
    }
  };
  return (
    <Composer
      label={`Write to ${student.preferred_name}`}
      note={rules("mentor", grouped)}
      busy={busy}
      error={error}
      maxLength={2000}
      value={body}
      onChange={setBody}
      onSend={() => void send()}
    />
  );
}
